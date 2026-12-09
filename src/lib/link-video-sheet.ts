import { createElement, Film, LockKeyhole, MoreHorizontal, Check, Link, X } from 'lucide';
import { closeDialog, mountDialog } from './dialog';
import { bindHalfSheetHandle } from './half-sheet';
import { createConcealedImage } from './concealed-image';
import { createVideoPoster } from './video-poster';
import { toBase64Url } from './base64';
import { uiLiteral } from './language';
import { mountLinkVideoCapsule, type LinkVideoPhase } from './link-video-capsule';
import { downloadLinkSource, prepareLinkSourceDownload, finishLinkSourceDownload, cancelLinkSourceDownload } from './link-source-transfer';
import { SourceTransferError } from './cipher-transfer';
import { revokeLinkVideoPendingSend, deleteLinkVideo, listLinkVideoSendKeys, isLinkVideoSendConfirmed, listPendingLinkDownloads, listPendingLinkSends, linkVideoSendId } from './vault';
import { withSavedLinkVideoSend } from './link-video-send';
import { videoDurationLabel } from './video-download-policy';
import {
  compareLinkVideoRecoveryOrder,
  readLinkVideoForSend,
  LinkVideoWaitingForUpgrade,
  verifyMp4,
  clipSize,
  directBlob,
  LOCAL_VIDEO_LIMIT,
  resolveClips,
  postId,
  type LinkClip,
} from './link-video';
import {
  listLinkVideos,
  readLinkVideo,
  storeLinkVideo,
  type VaultSession,
  type SavedLinkVideo,
} from './vault';

import type { DecryptedMessage } from './types';

type Options = {
  startMode?: 'actions' | 'view';
  onLibraryChanged?: () => void;
  canSendToChat?: () => boolean;
  originSurface?: 'chat' | 'gallery';
  navigateToChat?: () => void;
  navigateToGallery?: () => void;
  dropQueued?: (sendId: string) => void;
  clearRevokedSend?: (sendId: string) => Promise<void>;
  revokePendingSend?: (id: string) => Promise<void>;
  captureReplyTarget?: () => DecryptedMessage | null;
  root: HTMLElement;
  session: VaultSession;
  signal: AbortSignal;
  active: () => boolean;
  send: (file: File, id: string, signal: AbortSignal, progress?: (ratio:number)=>void, replyTarget?: DecryptedMessage | null, expectedSendId?: string) => Promise<boolean>;
  largeVideoReady: () => boolean;
  queue?: (items: { linkId: string; previousLinkId?: string; sendId: string; name: string; duration: number }[]) => void;
  cancelQueued?: (sendId: string, linkId: string) => Promise<void>;
  queuedState?: (id: string, text: string, phase?: LinkVideoPhase, ratio?: number) => void;
  start?: SavedLinkVideo;
  resume?: boolean;
  onDispose: () => void;
};
type BatchPosition = import('./vault').LinkVideoBatch;
type TaskEntry = {
  id: string;
  name: string;
  duration: number;
  share: boolean;
  clip?: LinkClip;
  original?: SavedLinkVideo;
  taskId?: string;
  prepared?: boolean;
  position?: BatchPosition;
  reply: DecryptedMessage | null;
  sendId?: string;
  result?: SavedLinkVideo;
};

const el = <K extends keyof HTMLElementTagNameMap>(name: K, text?: string) => {
  const n = document.createElement(name);
  if (text) n.textContent = text;
  return n;
};
function button(text: string, click: () => void, cls = 'secondary-button') {
  const b = el('button', text);
  b.type = 'button';
  b.className = cls;
  b.onclick = click;
  return b;
}
const tileCovers = new WeakMap<HTMLElement, { raw: HTMLImageElement; blurred?: HTMLImageElement; placeholder: Element }>();
export function setLocalVideoTileRevealed(tile: HTMLElement, revealed: boolean) {
  tile.classList.toggle('concealed', !revealed);
  const cover = tileCovers.get(tile);
  if (cover) tile.firstElementChild?.replaceWith(revealed ? cover.raw : cover.blurred ?? cover.placeholder);
}
export function localVideoTile(item: SavedLinkVideo, open: () => void, menu?: () => void, owner?: AbortSignal) {
  const b = button('', () => {}, 'gallery-tile link-video-tile concealed');
  const placeholder = createElement(Film);
  b.append(placeholder);
  if (item.poster) {
    const raw = el('img'); raw.alt = ''; raw.src = 'data:image/jpeg;base64,' + item.poster;
    const cover = { raw, placeholder, blurred: undefined as HTMLImageElement | undefined };
    tileCovers.set(b, cover);
    // A minimized task can finish before its result tile is attached.
    const needed = () => owner ? !owner.aborted : b.isConnected;
    void raw.decode().then(async () => {
      if (!needed()) return;
      const blob = await createConcealedImage(raw, owner);
      if (!needed()) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (!needed() || typeof reader.result !== 'string') return;
        cover.blurred = el('img');
        cover.blurred.alt = '';
        cover.blurred.src = reader.result;
        if (b.classList.contains('concealed')) setLocalVideoTileRevealed(b, false);
      };
      reader.readAsDataURL(blob);
    }).catch(() => { /* Retain the neutral cover when this device cannot decode it. */ });
  }
  const duration = el('span', videoDurationLabel(item.duration * 1000));
  duration.className = 'video-duration';
  b.append(duration);
  const privateLabel = uiLiteral('仅自己可见 · 本设备');
  b.setAttribute('aria-label', item.name + (!item.shared ? ' · ' + privateLabel : ''));
  if (!item.shared) {
    const badge = el('span');
    badge.className = 'local-video-lock';
    badge.title = privateLabel;
    badge.append(createElement(LockKeyhole));
    b.append(badge);
  }
  let timer = 0,
    held = false,
    x = 0,
    y = 0;
  const clear = () => window.clearTimeout(timer);
  const hold = () => {
    clear();
    if (!b.isConnected) return;
    held = true;
    menu?.();
  };
  if (menu) {
    b.onpointerdown = (e) => {
      clear();
      if (!e.isPrimary || e.button !== 0) return;
      held = false;
      x = e.clientX;
      y = e.clientY;
      timer = window.setTimeout(hold, 500);
    };
    b.onpointermove = (e) => {
      if (Math.hypot(e.clientX - x, e.clientY - y) > 8) clear();
    };
    b.onpointerup = b.onpointercancel = b.onpointerleave = clear;
    b.oncontextmenu = (e) => {
      e.preventDefault();
      hold();
    };
  }
  b.onclick = () => {
    if (held) {
      held = false;
      return;
    }
    if (b.classList.contains('concealed')) {
      setLocalVideoTileRevealed(b, true);
      return;
    }
    open();
  };
  return b;
}
export function openLinkVideoSheet(opts: Options) {
  const { root, session } = opts;
  const life = new AbortController();
  const work = new AbortController();
  const sheetSignal = AbortSignal.any([life.signal, opts.signal]);
  const signal = AbortSignal.any([sheetSignal, work.signal]);
  const sheet = el('div');
  sheet.className = 'link-video-sheet confirm-backdrop';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', uiLiteral('链接视频'));
  const panel = el('section');
  panel.className = 'confirm-dialog link-video-panel';
  const head = el('header'),
    title = el('h2'),
    body = el('div'),
    actions = el('footer'),
    status = el('p');
  body.className = 'link-video-body';
  status.setAttribute('role', 'status');
  status.className = 'field-hint';
  head.append(title);
  panel.append(head, body, status, actions);
  sheet.append(panel);

  const urls = new Set<string>();
  let minimizeOnStart = Boolean(opts.resume);
  const unfinished = new Set<TaskEntry>();
  let cancelling = false;
  let blankForm = false;
  let cancelLabel: () => string = () => uiLiteral('取消');
  let settleEntry: ((id: string, outcome: 'sent' | 'removed') => void) | undefined;
  let cancelActive: Promise<unknown> | undefined;
  let afterCurrent: (() => Promise<unknown>) | undefined;
  let busy = false,
    screen = 0;
  const canSend = () => opts.canSendToChat?.() ?? true;
  const active = () => !signal.aborted && opts.active();
  const badge = button('', show, 'link-video-resume');
  const capsule = mountLinkVideoCapsule(badge);
  let phase: LinkVideoPhase = 'download';
  let batch: HTMLElement | undefined;
  let currentRow: HTMLElement | undefined;
  let currentTaskId: string | undefined;
  const banner = el('aside');
  banner.className = 'link-video-banner';
  banner.dataset.noticePriority = '55';
  banner.append(badge);
  let resumable = false;
  let mounted = false;
  let presentation: AbortController | undefined;
  let contentEvents = new AbortController();
  let lookup: AbortController | undefined;
  let lookupTimer = 0;
  let retry: (() => Promise<unknown>) | undefined;
  function refresh() {
    if (!active() || mounted || !resumable) { banner.remove(); return; }
    const notices = root.querySelector('.chat-shell .system-notices');
    if (notices && banner.parentNode !== notices) notices.append(banner);
  }
  function report(text: string, next = phase, ratio?: number) {
    phase = next;
    if (currentTaskId) opts.queuedState?.(currentTaskId, text, next, ratio);
    status.textContent = text;
    if (currentRow) {
      currentRow.querySelector('small')!.textContent = text;
      const meter = currentRow.querySelector('progress')!;
      if (ratio !== undefined || next === 'done') meter.value = next === 'done' ? 1 : ratio!;
      else if (next === 'failed' || next === 'waiting') { if (!meter.hasAttribute('value')) meter.value = 0; }
      else meter.removeAttribute('value');
      currentRow.dataset.phase = next;
    }
    capsule.update({ text, phase, ratio });
    if (phase === 'failed') banner.dataset.tone = 'error';
    else delete banner.dataset.tone;
  }
  function stopLookup() {
    clearTimeout(lookupTimer);
    lookup?.abort();
    lookup = undefined;
  }
  const clearUrls = () => {
    for (const u of urls) URL.revokeObjectURL(u);
    urls.clear();
  };
  const object = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    urls.add(url);
    return url;
  };
  function reset(label: string) {
    contentEvents.abort();
    contentEvents = new AbortController();
    blankForm = false;
    screen++;
    stopLookup();
    if (!batch) clearUrls();
    title.textContent = label;
    head.replaceChildren(title);
    body.replaceChildren();
    actions.replaceChildren();
    status.className = 'field-hint';
    panel.insertBefore(status, actions);
    status.textContent = '';
  }
  const close = () => closeDialog(sheet);
  function dispose() {
    if (life.signal.aborted) return;
    life.abort();
    contentEvents.abort();
    capsule.dispose();
    opts.signal.removeEventListener('abort', dispose);
    presentation?.abort();
    closeDialog(sheet, { animate: false, restoreFocus: false });
    banner.remove();
    clearUrls();
    stopLookup();
    panel.querySelector('video')?.pause();
    body.replaceChildren();
    opts.onDispose();
  }
  async function cancelEntry(entry: TaskEntry, externallyRemoved = false) {
    if (entry.share && entry.sendId && !externallyRemoved) await opts.cancelQueued?.(entry.sendId, entry.result?.id ?? entry.original?.id ?? entry.id);
    if (entry.taskId) await cancelLinkSourceDownload(session, entry.id, sheetSignal, entry.taskId);
  }
  const cancel = async () => {
    if (cancelling || sheetSignal.aborted) return;
    cancelling = true;
    work.abort(new DOMException('Task cancelled','AbortError'));
    actions.replaceChildren();
    try {
      await cancelActive?.catch(() => {});
      for (const entry of unfinished) {
        sheetSignal.throwIfAborted();
        await cancelEntry(entry);
        unfinished.delete(entry);
      }
      dispose();
    } catch {
      if (!sheetSignal.aborted) {
        report(uiLiteral('取消失败，请重试'), 'failed');
        actions.replaceChildren(button(uiLiteral('重试'), () => void cancel(), 'primary-button'));
      }
    } finally {
      cancelling = false;
    }
  };
  function show() {
    if (!active() || mounted) return;
    closeDialog(sheet, { animate: false, restoreFocus: false });
    sheet.classList.remove('is-closing');
    sheet.inert = false;
    panel.style.removeProperty('--sheet-drag');
    banner.remove();
    root.append(sheet);
    mounted = true;
    presentation = new AbortController();
    mountDialog(sheet, {
      presentation: 'sheet', draggableHandle: true, signal: sheetSignal, isActive: () => !sheetSignal.aborted && opts.active(),
      beforeClose: () => !cancelling,
      onClose: () => {
        mounted = false;
        presentation?.abort();
        if (active() && cleanupReturn) cleanupReturn();
        if (resumable && active()) refresh();
        else dispose();
      },
    });
    const handle = panel.querySelector<HTMLButtonElement>('.half-sheet-handle')!;
    bindHalfSheetHandle(handle, panel, presentation.signal, close);
  }
  sheet.addEventListener('click', event => { if (event.target === sheet) close(); });
  opts.signal.addEventListener('abort', dispose, { once: true });
  function taskScreen(name: string, message: string) {
    reset(uiLiteral('链接视频'));
    resumable = true;
    body.append(batch ?? el('strong', name));
    report(message);
    taskActions();

    if (minimizeOnStart) {
      minimizeOnStart = false;
      queueMicrotask(close);
    }
  }
  const manage = async (fn: () => Promise<unknown>) => {
    if (busy || !active()) return;
    busy = true;

    try {
      await fn();
    } catch (err) {
      if (active()) {
        const storageError =
          err instanceof DOMException && ['NotReadableError', 'QuotaExceededError'].includes(err.name);
        const quota = err instanceof SourceTransferError && err.code === 'quota' || err instanceof DOMException && err.name === 'QuotaExceededError';
        const sourceMessages = {
          quota: uiLiteral('本机空间不足，请清理后重试'), too_large: uiLiteral('超过本机下载大小限制'),
          http_status: uiLiteral('视频来源暂时无法提供文件'), network: uiLiteral('网络连接中断，请检查网络后重试'),
          truncated: uiLiteral('下载不完整，请重试'),
        };
        const message = err instanceof SourceTransferError ? sourceMessages[err.code]
          : err instanceof DOMException && err.name === 'AbortError' ? uiLiteral('已取消')
          : storageError
          ? uiLiteral('浏览器无法处理此视频。请在普通窗口重试，并检查设备可用空间。')
          : err instanceof Error
            ? err.message
            : uiLiteral('操作失败，请重试');
        report(message, err instanceof LinkVideoWaitingForUpgrade ? 'waiting' : 'failed');
        if (retry && resumable) {
          taskActions(retry);
          if (quota) actions.append(button(uiLiteral('去清理空间'), () => void manage(() => library(true))));
        }
      }
    } finally {
      busy = false;
      const next = afterCurrent;
      afterCurrent = undefined;
      if (next && active()) void manage(next);
    }
  };
  function goToChat() {
    close();
    opts.navigateToChat?.();
  }
  function taskActions(again?: () => Promise<unknown>) {
    const cancelButton = button(cancelLabel(), () => void cancel());
    cancelButton.dataset.cancelTasks = '';
    actions.replaceChildren(cancelButton);
    if (again) actions.append(button(uiLiteral('重试'), () => void manage(again), 'primary-button'));
    if (opts.originSurface === 'gallery') {
      actions.append(button(uiLiteral('后台继续'), close), button(uiLiteral('前往聊天'), goToChat));
    } else actions.append(button(uiLiteral('收起'), close, 'primary-button'));
  }
  async function sendSaved(item: SavedLinkVideo, op: AbortSignal, reply: DecryptedMessage | null): Promise<boolean> {
    currentTaskId = item.id;
    if (!canSend()) throw Error(uiLiteral('当前设备尚未建立安全会话'));
    report(uiLiteral('正在本地无损整理'), 'prepare');
    const current = (await listLinkVideos(session, op)).find(row => row.id === item.id);
    if (current && isLinkVideoSendConfirmed(current, item.sendId ?? item.id)) return true;
    return withSavedLinkVideoSend(session, item.id, op, async () => {
      const packed = await readLinkVideoForSend(item.size, opts.largeVideoReady, op, () => readLinkVideo(session, item.id, op));
      report(uiLiteral('正在加密发送'), 'upload');
      return opts.send(packed, item.id, op, ratio => report(uiLiteral('加密上传中') + ` · ${Math.floor(ratio * 100)}%`, 'upload', ratio), reply, item.sendId ?? item.id);
    }, item.sendId ?? item.id);
  }
  function sent(message: string) {
    reset(uiLiteral('链接视频'));
    report(message, 'done');
    if (batch) body.append(batch);
    resumable = !mounted;
    if (opts.originSurface === 'gallery') {
      actions.append(button(uiLiteral('留在保险箱'), () => { dispose(); opts.navigateToGallery?.(); }), button(uiLiteral('前往聊天'), () => { dispose(); opts.navigateToChat?.(); }, 'primary-button'));
    } else actions.append(button(uiLiteral('返回聊天'), dispose, 'primary-button'));
  }
  function saved(item: SavedLinkVideo, message: string) {
    reset(uiLiteral('我的下载'));
    head.append(button(uiLiteral('链接视频'), form, 'link-video-text'));
    const result = el('article'); result.className = 'link-video-result';
    result.append(localVideoTile(item, () => void manage(() => view(item)), undefined, contentEvents.signal),
      el('strong', item.name), el('p', item.shared ? uiLiteral('已发送至聊天') : uiLiteral('仅自己可见 · 本设备')));
    body.append(result);
    report(message, 'done');
    actions.append(button(uiLiteral('我的下载'), () => void manage(library)), button(uiLiteral('查看视频'), () => void manage(() => view(item)), 'primary-button'));
  }
  async function sendFromLibrary(item: SavedLinkVideo) {
    if (!canSend()) return;
    const source = (await listPendingLinkDownloads(session, signal)).find(plan => plan.clip.key === item.key);
    return runBatch([{id: source?.id ?? item.id, taskId: source?.taskId, clip: source?.clip,
      name: item.name, duration: item.duration, share: true, original: item,
      reply: opts.originSurface === 'chat' ? (opts.captureReplyTarget?.() ?? null) : null}]);
  }
  function sendButton(item: SavedLinkVideo, primary = false) {
    const send = button(uiLiteral('发送至聊天'), () => void manage(() => sendFromLibrary(item)), primary ? 'primary-button' : 'secondary-button');
    send.disabled = !canSend();
    return send;
  }
  function confirmDelete(item: SavedLinkVideo, back: () => void) {
    reset(uiLiteral('删除本机副本'));
    body.append(el('strong', item.name), el('p', uiLiteral('仅删除本设备的视频副本，不影响已发送的聊天消息。')));
    actions.append(button(uiLiteral('取消'), back), button(uiLiteral('删除本机副本'), () => void manage(async () => {
      await opts.revokePendingSend?.(item.id);
      await deleteLinkVideo(session, item.id, signal);
      if (!active()) return;
      if (opts.originSurface === 'gallery') dispose();
      else {
        settleEntry?.(item.id, 'removed');
        await library(Boolean(cleanupReturn));
      }
      opts.onLibraryChanged?.();
    }), 'danger-button'));
  }
  const formatSize = (bytes: number) => bytes < 1024 ? bytes + ' B'
    : bytes < 1048576 ? (bytes / 1024).toFixed(1) + ' KiB' : (bytes / 1048576).toFixed(1) + ' MiB';
  function itemActions(item: SavedLinkVideo) {
    if (!active()) return;
    resumable = false;
    reset(uiLiteral('视频操作'));
    body.append(
      el('p', item.name),
      el('p', item.shared ? uiLiteral('已发送至聊天') : uiLiteral('仅自己可见 · 本设备')),
    );
    actions.append(button(uiLiteral('返回'), () => opts.originSurface === 'gallery' ? dispose() : void manage(library)),
      button(uiLiteral('删除本机副本'), () => confirmDelete(item, () => itemActions(item)), 'danger-button'), sendButton(item, true));
  }
  async function view(item: SavedLinkVideo) {
    resumable = false;
    retry = undefined;
    reset(uiLiteral('我的下载'));
    const file = await readLinkVideo(session, item.id, signal);
    if (!active()) return;
    const video = el('video');
    video.controls = true;
    video.playsInline = true;
    video.src = object(file);
    video.preload = 'metadata';
    body.append(video, el('p', item.name));
    actions.append(
      button(uiLiteral('返回'), () => opts.originSurface === 'gallery' ? dispose() : void manage(library)),
      button(uiLiteral('更多操作'), () => itemActions(item)),
    );
  }
  let cleanupReturn: (() => void) | undefined;
  async function library(cleaning = false) {
    if (cleaning && !cleanupReturn) {
      const taskBatch = batch, taskRow = currentRow, message = status.textContent ?? '', again = retry;
      cleanupReturn = () => {
        cleanupReturn = undefined; batch = taskBatch; currentRow = taskRow; retry = again;
        taskScreen('', message);
        report(message, 'failed');
        if (again) taskActions(again);
      };
    }
    batch = currentRow = undefined;
    resumable = false;
    retry = undefined;
    reset(uiLiteral('我的下载'));
    const seq = screen;
    head.append(cleanupReturn ? button(uiLiteral('返回'), cleanupReturn) : button(uiLiteral('链接视频'), form, 'link-video-text'));
    const items = await listLinkVideos(session, signal);
    if (!active() || seq !== screen) return;
    const count = items.length, size = formatSize(items.reduce((total, item) => total + item.size, 0));
    body.append(el('p', uiLiteral('视频') + ` · ${count} · ${size}`));
    if (!items.length) {
      body.append(el('p', uiLiteral('暂无本机视频')));
      return;
    }
    const grid = el('div');
    grid.className = 'link-video-grid';
    const dismissMenu = () => grid.querySelector('.link-video-menu')?.remove();
    panel.addEventListener('click', event => {
      if (event.target instanceof Element && !event.target.closest('.link-video-menu, .link-video-more')) dismissMenu();
    }, { signal: contentEvents.signal });
    panel.addEventListener('keydown', event => {
      const menu = grid.querySelector('.link-video-menu');
      if (event.key !== 'Escape' || !menu) return;
      event.preventDefault(); event.stopPropagation();
      const trigger = menu.parentElement?.querySelector<HTMLButtonElement>('.link-video-more');
      dismissMenu(); trigger?.focus();
    }, { signal: contentEvents.signal });
    body.append(grid);
    for (const item of items) {
      const cell = el('div');
      const menu = () => {
        if (busy || !active()) return;
        grid.querySelector('.link-video-menu')?.remove();
        const tip = el('div');
        tip.className = 'link-video-menu';
        const action = sendButton(item);
        if (cleaning) action.disabled = true;
        tip.append(
          action,
          button(uiLiteral('删除本机副本'), () => confirmDelete(item, () => void manage(() => library(cleaning))), 'danger-button'),
          button(uiLiteral('取消'), () => {
            tip.remove();
            more.focus();
          }),
        );
        cell.append(tip);
        action.focus();
      };
      const more = button('', menu, 'link-video-more');
      more.setAttribute('aria-label', uiLiteral('更多操作'));
      more.append(createElement(MoreHorizontal));
      const footer = el('div'), details = el('span');
      footer.className = 'link-video-card-footer';
      details.append(el('small', item.name), el('small', formatSize(item.size)));
      footer.append(details, more);
      cell.append(localVideoTile(item, () => void manage(() => view(item)), menu), footer);
      grid.append(cell);
    }
    status.textContent = uiLiteral('长按视频封面可发送至聊天');
  }
  async function download(entry: TaskEntry, signal: AbortSignal): Promise<SavedLinkVideo> {
    const c = entry.clip!, requestedId = entry.id;
    report(uiLiteral('正在直下本机'), 'download');

    let lastPaint = -Infinity;
    let item = (await listLinkVideos(session, signal)).find((i) => i.key === c.key);
    if (!item) {
      const track = (bytes:number,total:number) => {
        if (signal.aborted || !active() || (performance.now() - lastPaint < 160 && bytes !== total)) return;
        lastPaint = performance.now();
        const received = (bytes / 1048576).toFixed(1);
        report(uiLiteral('正在直下本机') + ' · ' + (total ? Math.min(100, Math.floor(bytes / total * 100)) + '%' : received + ' MiB'), 'download', total ? bytes / total : undefined);
      };
      const transfer = await downloadLinkSource(session, c, requestedId, entry.share, signal, track, () => {
        const notice = el('p', uiLiteral('源站不支持安全断点续传，已从 0% 重新下载'));
        (currentRow ?? body).append(notice);
        report(notice.textContent!, 'download', 0);
      }, entry.taskId, taskId => { entry.taskId = taskId; });
      if (transfer) entry.taskId = transfer.taskId;
      const blob = transfer?.blob ?? await directBlob(c.url, signal, LOCAL_VIDEO_LIMIT, track);
      await verifyMp4(blob, signal);
      let poster: string | undefined;
      let duration=c.duration;
      const url = URL.createObjectURL(blob);
      try {
        const p = await createVideoPoster(url, signal);
        if(p.durationMs)duration=p.durationMs/1000;
        poster = toBase64Url(await p.blob.arrayBuffer())
          .replace(/-/g, '+')
          .replace(/_/g, '/');
      } catch {
        signal.throwIfAborted();
      } finally {
        URL.revokeObjectURL(url);
      }
      report(uiLiteral('正在保存到本机'));
      item = await storeLinkVideo(
        session,
        {
          id: requestedId,
          key: c.key,
          name: c.name,
          size: blob.size,
          created: Date.now(),
          duration,
          poster,
        },
        blob,
        signal, entry.taskId,
      );
    }
    signal.throwIfAborted();
    return item;
  }
  async function runSelected(clips: LinkClip[], share: boolean, reply: DecryptedMessage | null) {
    const [stored, pending] = await Promise.all([listLinkVideos(session, signal), listPendingLinkDownloads(session, signal)]);
    const batchId = crypto.randomUUID(), batchCreatedAt = Date.now();
    await runBatch(clips.map((clip, orderIndex) => {
      const original = stored.find(item => item.key === clip.key);
      const source = pending.find(item => item.clip.key === clip.key);
      return { clip, original, taskId: source?.taskId, id: source?.id ?? original?.id ?? crypto.randomUUID(),
        name: clip.name, duration: clip.duration, share, reply: orderIndex === 0 ? reply : null,
        position: { batchId, batchCreatedAt, orderIndex } };
    }));
  }
  async function runBatch(entries: TaskEntry[]) {
    if (!entries.length) return;
    cleanupReturn = undefined;
    const rows = entries.map(entry => {
      const element = el('div');
      element.className = 'link-video-batch-row';
      const art = el('span');
      art.className = 'link-video-batch-cover';
      const image = [...body.querySelectorAll<HTMLImageElement>('.link-video-choice img')].find(img => img.closest('button')?.dataset.clipKey === entry.clip?.key);
      art.append(image ? image.cloneNode() : createElement(Film));
      const info = el('div'), meter = el('progress');
      meter.max = 1; meter.value = 0;
      meter.setAttribute('aria-label', entry.name);
      info.append(el('strong', entry.name), el('small', uiLiteral('等待处理')), meter);
      element.append(art, info);
      const controller = new AbortController();
      return { entry, element, controller, op: AbortSignal.any([signal, controller.signal]), done: false, removing: false };
    });
    batch = el('div');
    batch.className = 'link-video-batch';
    batch.append(el('strong', uiLiteral('视频') + ` · ${entries.length}`), ...rows.map(row => row.element));
    const individuallyCancellable = rows.length > 1 || entries.some(entry => entry.prepared);
    cancelLabel = () => individuallyCancellable ? uiLiteral('取消全部') + ` (${rows.filter(row => !row.done).length})` : opts.originSurface === 'gallery' ? uiLiteral('取消发送') : uiLiteral('取消');
    for (const entry of entries) unfinished.add(entry);
    taskScreen(entries[0]!.name, uiLiteral('等待处理'));
    function focusRow(row: typeof rows[number]) {
      currentTaskId = row.entry.original?.id ?? row.entry.id;
      currentRow = row.element;
    }
    function queue(entry: TaskEntry, previousLinkId?: string) {
      if (entry.share) opts.queue?.([{linkId: entry.original?.id ?? entry.id, previousLinkId, sendId: entry.sendId ?? entry.id, name: entry.name, duration: entry.duration}]);
    }
    async function prepare(entry: TaskEntry, op: AbortSignal) {
      if (entry.clip && (!entry.original || !entry.share && entry.taskId)) {
        const plan = await prepareLinkSourceDownload(session, entry.clip, entry.id, entry.share, op, entry.position);
        if (plan) {
          entry.id = plan.id;
          entry.taskId = plan.taskId;
          if (entry.share) entry.sendId = plan.sendId ?? plan.id;
          if (plan.revokedSendId) await opts.clearRevokedSend?.(plan.revokedSendId);
        }
      }
      if (entry.share && entry.original) {
        entry.sendId = await linkVideoSendId(session, entry.original.id, entry.position);
      } else if (!entry.share && entry.original && !entry.taskId) {
        if (opts.revokePendingSend) await opts.revokePendingSend(entry.original.id);
        else await revokeLinkVideoPendingSend(session, entry.original.id);
      }
      entry.prepared = true;
      op.throwIfAborted();
      queue(entry);
    }
    async function execute(entry: TaskEntry, op: AbortSignal) {
      let item = entry.result ?? entry.original ?? await download(entry, op);
      op.throwIfAborted();
      if (entry.taskId) {
        const claimed = await finishLinkSourceDownload(session, entry.id, op, entry.taskId, item.id);
        if (!claimed) throw new DOMException('Source superseded', 'AbortError');
        item = claimed;
        const previouslyQueued = entry.share;
        if (previouslyQueued && !item.pendingSend && entry.sendId) opts.dropQueued?.(entry.sendId);
        entry.share = Boolean(item.pendingSend);
        const previous = entry.original?.id ?? entry.id;
        const sendId = item.sendId ?? item.id;
        if (entry.share && (!previouslyQueued || previous !== item.id || sendId !== (entry.sendId ?? entry.id))) {
          entry.original = item;
          entry.sendId = sendId;
          queue(entry, previous);
        }
        entry.result = item;
        entry.taskId = undefined;
      } else if (entry.share && !entry.result) {
        // Re-read the generation allocated by the explicit selection.
        const prepared = (await listLinkVideos(session, op)).find(saved => saved.id === item.id);
        if (!prepared || !prepared.pendingSend || (prepared.sendId ?? prepared.id) !== entry.sendId) {
          if (prepared && isLinkVideoSendConfirmed(prepared, entry.sendId)) {
            entry.result = prepared; report(uiLiteral('已发送至聊天'), 'done'); return;
          }
          throw new DOMException('Send superseded', 'AbortError');
        }
        item = prepared;
      }
      entry.result = item;
      if (entry.share && !await sendSaved(item, op, entry.reply)) throw Error(uiLiteral('发送失败，可从本机重试'));
      report(entry.share ? uiLiteral('已交给聊天发送') : uiLiteral('已保存到我的下载'), 'done');
    }
    function retire(row: typeof rows[number]) {
      row.done = true;
      unfinished.delete(row.entry);
      row.element.querySelector('button')?.remove();
      const cancelButton = actions.querySelector('[data-cancel-tasks]');
      if (cancelButton) cancelButton.textContent = cancelLabel();
    }
    async function run() {
      retry = run;
      for (const preparing of [true, false]) {
        for (const row of rows) {
          if (row.done || row.removing || (preparing && row.entry.prepared)) continue;
          focusRow(row);
          try {
            if (preparing) report(uiLiteral('等待处理'), 'prepare');
            cancelActive = preparing ? prepare(row.entry, row.op) : execute(row.entry, row.op);
            await cancelActive;
            if (!preparing && !row.removing) retire(row);
          } catch (error) {
            if (row.op.aborted || row.removing || row.done) {
              signal.throwIfAborted();
            } else if (!preparing && error instanceof DOMException && error.name === 'AbortError'
              && ['Source superseded', 'Download superseded', 'Send superseded', 'Send cancelled', 'Download cancelled'].includes(error.message)) {
              if (row.entry.sendId) opts.dropQueued?.(row.entry.sendId);
              retire(row);
              row.element.dataset.phase = 'cancelled';
              row.element.querySelector('small')!.textContent = uiLiteral('已取消');
            } else throw error;
          } finally { cancelActive = undefined; }
          signal.throwIfAborted();
        }
      }
      if (rows.some(row => row.removing || !row.done)) return;
      afterCurrent = undefined;
      currentRow = undefined; currentTaskId = undefined; retry = undefined;
      const completed = rows.filter(row => row.element.dataset.phase === 'done').map(row => row.entry);
      if (rows.every(row => row.element.dataset.phase === 'cancelled')) { dispose(); return; }
      const last = completed.at(-1);
      if (entries.length === 1 && last?.result && !last.share) {
        resumable = !mounted;
        batch = undefined; saved(last.result!, uiLiteral('已保存到我的下载'));
      } else {
        sent(completed.some(entry => entry.share) ? uiLiteral('已交给聊天发送') : uiLiteral('已保存到我的下载'));
        if (completed.some(entry => !entry.share)) actions.prepend(button(uiLiteral('我的下载'), () => void manage(library)));
      }
    }
    async function remove(row: typeof rows[number], externallyRemoved = false) {
      if (row.done || row.removing || cancelling) return;
      row.removing = true;
      const wasCurrent = row.element === currentRow;
      row.controller.abort();
      try {
        if (currentRow === row.element) await cancelActive?.catch(() => {});
        await cancelEntry(row.entry, externallyRemoved);
        retire(row);
        row.element.querySelector('small')!.textContent = uiLiteral('已取消');
        row.element.dataset.phase = 'cancelled';
      } catch {
        if (!sheetSignal.aborted) report(uiLiteral('取消失败，请重试'), 'failed');
        return;
      } finally { row.removing = false; }
      if (!wasCurrent && rows.some(other => !other.done)) return;
      if (busy) afterCurrent = run;
      else if (active()) await manage(run);
    }
    settleEntry = (id, outcome) => {
      const row = rows.find(row => !row.done && [row.entry.original?.id, row.entry.id, row.entry.sendId].includes(id));
      if (!row) return;
      if (outcome === 'removed') { void remove(row, true); return; }
      retire(row);
      row.element.dataset.phase = 'done';
      row.element.querySelector('small')!.textContent = uiLiteral('已交给聊天发送');
      if (busy) afterCurrent = run;
      else if (active()) void manage(run);
    };
    for (const row of rows) {
      if (individuallyCancellable) row.element.append(button(uiLiteral('取消'), () => void remove(row), 'link-video-text'));
      if (row.entry.prepared) queue(row.entry);
    }
    await run();
  }
  function form() {
    batch = currentRow = undefined;
    resumable = false;
    retry = undefined;
    reset(uiLiteral('链接视频'));
    blankForm = true;
    head.append(button(uiLiteral('我的下载'), () => void manage(library), 'link-video-text'));
    const field = el('div');
    field.className = 'link-video-field';
    const input = el('input');
    input.type = 'url';
    input.autocomplete = 'off';
    input.placeholder = uiLiteral('粘贴 X 帖子链接');
    input.setAttribute('aria-label', input.placeholder);
    const clear = button('', () => {
      input.value = '';
      input.dispatchEvent(new Event('input'));
      input.focus();
    }, 'link-video-clear');
    clear.setAttribute('aria-label', uiLiteral('清空链接'));
    clear.append(createElement(X));
    const choices = el('div');
    choices.className = 'link-video-choices';
    const summary = el('div');
    summary.className = 'link-video-section';
    const empty = el('div');
    empty.className = 'link-video-empty';
    empty.append(createElement(Film), el('strong',uiLiteral('粘贴链接，选择想分享的视频')));
    const selected = new Map<string, LinkClip>();
    const hint = uiLiteral('使用 FxTwitter 识别帖子，视频从 X 直下本机。');
    const conflictBar = el('aside');
    conflictBar.className = 'link-video-conflict';
    let lastInput = '', parsed: string | undefined;
    const parse = async (retry = false) => {
      const value = input.value.trim();
      if (!value || (!retry && parsed === value)) return;
      parsed = value;
      stopLookup();
      const owner = new AbortController();
      lookup = owner;
      const querySignal = AbortSignal.any([signal, owner.signal]);
      selected.clear();
      conflictBar.replaceChildren();
      choices.replaceChildren();
      summary.replaceChildren();
      empty.hidden = true;
      actions.replaceChildren();
      clearUrls();
      status.classList.remove('is-error');
      status.textContent = uiLiteral('正在识别');
      for (let i = 0; i < 2; i++) {
        const placeholder = el('div'); placeholder.className = 'link-video-skeleton';
        placeholder.setAttribute('aria-hidden', 'true'); choices.append(placeholder);
      }
      actions.prepend(status);
      let clips: LinkClip[];
      let conflicts: Set<string>;
      try {
        clips = await resolveClips(value, querySignal);
        conflicts = await listLinkVideoSendKeys(session, querySignal);
      } catch (error) {
        if (active() && !querySignal.aborted) {
          status.textContent = error instanceof Error ? error.message : uiLiteral('操作失败，请重试');
          choices.replaceChildren();
          status.classList.add('is-error');
          if (postId(value)) actions.append(button(uiLiteral('重试'), () => void parse(true)));
        }
        return;
      }
      if (!active() || querySignal.aborted) return;
      choices.replaceChildren();
      if (clips.some(clip => conflicts.has(clip.key))) conflictBar.textContent = uiLiteral('部分视频原待发中，选择仅下载可撤回待发。');
      const buttonList: HTMLButtonElement[] = [];
      const all = button(uiLiteral('全选'), () => {
        const deselect = selected.size === clips.length;
        selected.clear();
        if (!deselect) clips.forEach(c => selected.set(c.key, c));
        paintSelection();
      }, 'link-video-text');
      summary.append(el('strong', uiLiteral('视频') + ` · ${clips.length}`), all);
      const paintSelection = () => {
        const picked = clips.filter(c => selected.has(c.key));
        buttonList.forEach((b, i) => {
          const index = picked.indexOf(clips[i]!);
          b.setAttribute('aria-pressed', String(index >= 0));
          b.querySelector('.link-video-check')!.textContent = index >= 0 ? String(index + 1) : '';
        });
        all.textContent = uiLiteral(selected.size === clips.length ? '取消全选' : '全选');
        status.textContent = uiLiteral('已选') + ` ${selected.size} / ${clips.length}`;
        actions.querySelectorAll('button').forEach(b => b.disabled = selected.size === 0 || b.classList.contains('primary-button') && !canSend());
      };
      const select = (c: LinkClip) => {
        if (selected.has(c.key)) selected.delete(c.key); else selected.set(c.key, c);
        paintSelection();
      };
      const seq = screen;
      for (const [i, c] of clips.entries()) {
        const b = button('', () => select(c), 'link-video-choice');
        b.dataset.clipKey = c.key;
        const info = el('span');
        const duration = videoDurationLabel(c.duration * 1000);
        const meta = el('small', duration);
        info.className = 'link-video-choice-info';
        info.append(el('strong', c.name), meta);
        if (conflicts.has(c.key)) info.append(el('small', uiLiteral('原待发中')));
        const art = el('span');
        art.className = 'link-video-choice-cover';
        art.append(createElement(Film));
        const check = el('span');
        check.className = 'link-video-check';
        check.setAttribute('aria-hidden', 'true');
        b.append(art, check, info);
        buttonList.push(b);
        choices.append(b);
        void clipSize(c, querySignal)
          .then((size) => {
            if (size && active() && b.isConnected)
              meta.append(' · ' + (size < 1048576 ? Math.ceil(size / 1024) + ' KiB' : (size / 1048576).toFixed(1) + ' MiB'));
          })
          .catch(() => {});
        if (c.cover)
          void directBlob(c.cover, querySignal, 3 * 1024 ** 2)
            .then((blob) => {
              if (active() && seq === screen && b.isConnected && blob.type.startsWith('image/')) {
                const img = el('img');
                img.alt = '';
                img.src = object(blob);
                art.replaceChildren(img);
              }
            })
            .catch(() => {});
      }
      select(clips[0]!);
      actions.append(
        button(uiLiteral('仅下载'), () => {
          const picked = clips.filter(c => selected.has(c.key));
          if (!picked.length) return;
          void manage(async () => {
            const latest = await listLinkVideoSendKeys(session, querySignal);
            if (querySignal.aborted) return;
            if (!picked.some(clip => latest.has(clip.key))) return runSelected(picked, false, null);
            const previous = [...actions.childNodes];
            actions.replaceChildren(
              el('p', uiLiteral('仅下载会撤回所选视频的原待发任务。')),
              button(uiLiteral('保留原待发'), () => {
                for (const b of [...buttonList, all]) b.disabled = false;
                actions.replaceChildren(...previous);
                paintSelection();
              }),
              button(uiLiteral('仅下载并撤回待发'), () => void manage(() => runSelected(picked, false, null)), 'primary-button'),
            );
            for (const b of [...buttonList, all]) b.disabled = true;
            const keep = actions.querySelector('button')!;
            keep.focus();
          });
        }),
        button(
          uiLiteral('下载并发送'),
          () => {
            if (selected.size) void manage(() => runSelected(clips.filter(c => selected.has(c.key)), true, opts.captureReplyTarget?.() ?? null));
          },
          'primary-button',
        ),
      );
      paintSelection();
      const privacy = el('p', uiLiteral('仅下载保存在本机，不会发送给对方。'));
      privacy.className = 'link-video-footer-note';
      actions.append(privacy);
    };
    clear.hidden = true;
    input.oninput = () => {
      const value = input.value.trim();
      clear.hidden = !input.value;
      blankForm = !value;
      if (lastInput === value) return;
      lastInput = value; parsed = undefined;
      status.classList.remove('is-error');
      stopLookup();
      clearUrls();
      if (input.value.trim()) lookupTimer = window.setTimeout(() => void parse(), 350);
      selected.clear();
      conflictBar.replaceChildren();
      choices.replaceChildren();
      summary.replaceChildren();
      actions.replaceChildren();
      status.textContent = '';
      empty.hidden = Boolean(input.value.trim());
    };
    input.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        void parse();
      }
    };
    field.append(createElement(Link), input, clear);
    const note = el('p', hint);
    note.className = 'link-video-note';
    status.className = 'link-video-selection';
    if (!canSend()) {
      const warning = el('aside', uiLiteral('当前无法向聊天发送视频，仍可仅下载。'));
      warning.className = 'link-video-warning'; body.append(warning);
    }
    body.append(conflictBar, field, note, summary, choices, empty);
    actions.prepend(status);
    status.textContent = '';
  }
  async function resume() {
    if (busy || !blankForm || !active()) return;
    await manage(async () => {
      const [pending, sends, stored] = await Promise.all([
        listPendingLinkDownloads(session, signal), listPendingLinkSends(session, signal), listLinkVideos(session, signal),
      ]);
      if (!blankForm || !active()) return;
      const sources = pending.map(source => {
        const original = stored.find(item => item.key === source.clip.key);
        return { id: source.id, taskId: source.taskId, clip: source.clip, name: source.clip.name, duration: source.clip.duration,
          original, share: source.share, sendId: source.sendId ?? original?.sendId ?? original?.id ?? source.id, reply: null, prepared: true,
          order: source };
      });
      const saved = sends.filter(item => !sources.some(source => source.original?.id === item.id)).map(item => ({
        id: item.id, original: item, name: item.name, duration: item.duration, share: true, sendId: item.sendId ?? item.id,
        reply: null, prepared: true, order: item,
      }));
      const entries = [...sources, ...saved].sort((a,b) => compareLinkVideoRecoveryOrder(a.order, b.order));
      if (entries.length) await runBatch(entries);
      else if (opts.resume) dispose();
    });
  }
  function openSaved(item: SavedLinkVideo, mode: 'view' | 'actions') {
    show();
    if (!busy && !unfinished.size) void manage(async () => mode === 'actions' ? itemActions(item) : view(item));
  }
  show();
  if (opts.start) openSaved(opts.start, opts.startMode ?? 'view');
  else {
    form();
    if (opts.resume) void resume();
  }
  return { show, refresh, dispose, resume, openSaved, originSurface: opts.originSurface ?? 'chat',
    isBlankForm: () => blankForm && !busy,
    settleSend: (id: string, outcome: 'sent' | 'removed') => settleEntry?.(id, outcome),
    retrySend(id: string) {
      if (busy || !['waiting', 'failed'].includes(phase) || id !== currentTaskId || !retry || !active()) return false;
      void manage(retry);
      return true;
    },
    abortOperations: () => work.abort(new DOMException('Room exited','AbortError')),
  };
}
