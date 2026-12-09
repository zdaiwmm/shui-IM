import assert from 'node:assert/strict';
import { expect } from 'playwright/test';

const sheet = page => page.locator('.link-video-sheet');
const action = (page, name) => sheet(page).getByRole('button', { name, exact: true });

async function selectPair(page) {
  await page.locator('#open-chat-tools').click();
  await page.locator('#open-link-video').click();
  await sheet(page).getByRole('textbox').fill('https://x.com/demo/status/123');
  await action(page, '全选').click();
  await expect(sheet(page).locator('[aria-pressed="true"]')).toHaveCount(2);
}

async function durableState(page) {
  return page.evaluate(async () => {
    const { vault, session, signal, requests } = window.f;
    const [sources, sends, saved, outbox] = await Promise.all([
      vault.listPendingLinkDownloads(session, signal),
      vault.listPendingLinkSends(session, signal),
      vault.listLinkVideos(session, signal),
      vault.loadOutbox(session),
    ]);
    return {
      sources: sources.filter(item => item.share).map(item => item.id),
      sends: sends.map(item => item.sendId ?? item.id),
      saved: saved.map(item => item.key).sort(),
      outbox: outbox.map(item => item.clientMsgId),
      uploaded: requests.includes('chamber-upload'),
    };
  });
}

export async function verifyDownloadConflict(page) {
  // The first clip has an interrupted source transfer and the second an encrypted
  // original. Both previously authorized sending and are selected in this tab.
  const ids = await page.evaluate(async () => {
    const { vault, session, signal, source } = window.f;
    const { createSourceCipherTransfer } = await import('/src/lib/cipher-transfer.ts');
    const sourceId = crypto.randomUUID(), savedId = crypto.randomUUID();
    const task = await createSourceCipherTransfer(session.vault.roomId, session.vault.identity.publicBundle.deviceId, sourceId);
    const key = '/test/video.mp4';
    await vault.savePendingLinkDownload(session, {
      kind: 'link-source-v1', id: sourceId, taskId: task.id, share: true, created: Date.now(),
      clip: { key, name: 'X-123-1.mp4', url: 'https://video.twimg.com' + key, duration: 2 },
      key: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', ivPrefix: 'AAAAAAAAAAA',
    });
    await vault.storeLinkVideo(session, {
      id: savedId, key: '/test/second.mp4', name: 'X-123-2.mp4', size: source.size, created: Date.now(), duration: 3,
    }, source, signal);
    const sendId = await vault.linkVideoSendId(session, savedId);
    window.f.gateDownload = true;
    return { sourceId, sendId };
  });
  await selectPair(page);
  const before = await durableState(page);
  assert.deepEqual(before.sources, [ids.sourceId]);
  assert.deepEqual(before.sends, [ids.sendId]);
  await action(page, '仅下载').click();
  await expect(action(page, '仅下载并撤回待发')).toBeVisible();
  assert.deepEqual(await durableState(page), before);
  await action(page, '保留原待发').click();
  await expect(action(page, '仅下载')).toBeVisible();
  assert.deepEqual(await durableState(page), before);
  await action(page, '仅下载').click();
  await action(page, '仅下载并撤回待发').click();
  await page.waitForFunction(() => Boolean(window.f.resumeDownload));
  assert.deepEqual(await durableState(page), { ...before, sources: [], sends: [] },
    'Both old send authorizations are revoked before the source transfer finishes');
  await page.evaluate(() => { window.f.gateDownload = false; window.f.resumeDownload(); });
  await expect.poll(() => durableState(page)).toEqual({
    ...before, sources: [], sends: [], saved: ['/test/second.mp4', '/test/video.mp4'],
  });
  await page.evaluate(() => window.f.recreate());
  assert.deepEqual((await durableState(page)).outbox, []);
  await expect(page.locator('.message.outgoing')).toHaveCount(0);
}

export async function verifyPreparationCancellation(page) {
  const [first, confirmed] = await page.evaluate(async () => {
    const { vault, session, signal, source } = window.f;
    const ids = [];
    for (const [index, key] of ['/test/video.mp4', '/test/second.mp4'].entries()) {
      const id = crypto.randomUUID();
      await vault.storeLinkVideo(session, {
        id, key, name: 'X-123-' + (index + 1) + '.mp4', size: source.size, duration: 2, created: Date.now(),
        ...(index === 1 ? {shared: true, confirmedSendId: id, sendId: id} : {}),
      }, source, signal);
      ids.push(id);
    }
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (record, ...args) {
      const request = put.call(this, record, ...args);
      if (this.name === 'linkVideos' && record.id.endsWith(':' + ids[1])) {
        IDBObjectStore.prototype.put = put;
        this.transaction.abort();
        window.f.failedSecondPreparation = true;
      }
      return request;
    };
    return ids;
  });
  await selectPair(page);
  await action(page, '下载并发送').click();
  await page.waitForFunction(() => window.f.failedSecondPreparation);
  await expect(action(page, '重试')).toBeVisible();
  const partial = await durableState(page);
  assert.deepEqual(partial.sends, [first]);
  await sheet(page).getByRole('button', { name: /取消全部/ }).click();
  await expect(sheet(page)).toHaveCount(0);
  assert.deepEqual(await durableState(page), { ...partial, sends: [], outbox: [], uploaded: false });
  const hidden = await page.evaluate(async () =>
    (await window.f.vault.loadUiPreferences(window.f.session)).hiddenChatMessageIds ?? []);
  assert.equal(hidden.includes(confirmed), false, 'Failed allocation of a resend cannot hide its confirmed original');
  await expect(page.locator('.message.outgoing')).toHaveCount(0);
}

async function saveFixtureClip(page, shared = false) {
  return page.evaluate(async shared => {
    const { vault, session, signal, source } = window.f;
    const id = crypto.randomUUID();
    await vault.storeLinkVideo(session, {
      id, key: '/test/video.mp4', name: 'clip.mp4', size: source.size, created: Date.now(), duration: 2,
      ...(shared ? { shared: true, confirmedSendId: id, sendId: id } : {}),
    }, source, signal);
    if (shared) {
      const { app } = window.f;
      const { encryptFileAttachment } = await import('/src/lib/file-crypto.ts');
      const file = await encryptFileAttachment(new File([source], 'clip.mp4', {type:'video/mp4'}), {
        reserve: async () => {}, status: async () => ({uploadedIndexes: [], completed: false}),
        upload: async () => {}, complete: async () => {}, savePlan: async () => {},
      });
      const sentAt = new Date().toISOString();
      const row = {seq:1, clientMsgId:id, acceptedAt:sentAt, senderId:session.vault.identity.publicBundle.deviceId,
        status:'stored', payload:{v:1, kind:'file', file, sentAt}};
      await vault.saveHistoryMessage(session, row);
      app.messages.set(row.seq, row);
      app.cacheLocalImage(file, source);
      app.renderMessages({scroll:'position'});
    }
    return id;
  }, shared);
}

export async function verifyGalleryContinuation(page) {
  const originalId = await saveFixtureClip(page);
  await page.evaluate(() => {
    const { app, session } = window.f;
    const peer = session.vault.members.find(member => member.deviceId !== session.vault.identity.publicBundle.deviceId);
    peer.capabilities = peer.capabilities.filter(cap => cap !== 'file-message-v1');
    const process = app.processImageBatch.bind(app);
    app.processImageBatch = async (...args) => {
      const signal = args[2];
      await new Promise((resolve, reject) => {
        window.f.releasePreparation = resolve;
        signal.addEventListener('abort', () => reject(signal.reason), {once:true});
      });
      return process(...args);
    };
    app.renderGallery();
  });
  const gallery = page.locator('.gallery-shell');
  const tile = gallery.locator('#gallery-grid .link-video-tile');
  const more = gallery.locator('.gallery-local-video-cell').getByRole('button', {name:/^更多操作/});
  await expect(tile).toBeVisible();
  const box = await tile.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(sheet(page).getByRole('heading', {name:'视频操作'})).toBeVisible();
  await page.mouse.up();
  assert.equal(await tile.evaluate(node => node.classList.contains('concealed')), true);
  await expect(action(page, '发送至聊天')).toBeDisabled();
  await action(page, '返回').click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(gallery).toBeVisible();
  await page.evaluate(() => {
    const {session} = window.f;
    session.vault.members.find(member => member.deviceId !== session.vault.identity.publicBundle.deviceId).capabilities.push('file-message-v1');
  });
  await tile.click();
  await tile.click();
  await expect(sheet(page).locator('video[controls]')).toBeVisible();
  await action(page, '返回').click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(gallery).toBeVisible();

  await more.click();
  await action(page, '发送至聊天').click();
  await page.waitForFunction(() => Boolean(window.f.releasePreparation));
  await action(page, '取消发送').click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(gallery).toBeVisible();
  assert.deepEqual((await durableState(page)).sends, []);
  assert.deepEqual((await durableState(page)).outbox, []);
  await page.evaluate(() => { delete window.f.releasePreparation; });
  await more.click();
  await action(page, '发送至聊天').click();
  await page.waitForFunction(() => Boolean(window.f.releasePreparation));
  const [sendId] = (await durableState(page)).sends;
  assert.ok(sendId && sendId !== originalId, 'Explicit send after cancellation owns a fresh message ID');
  await action(page, '后台继续').click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(gallery).toBeVisible();
  await more.click();
  await action(page, '前往聊天').click();
  await expect(page.locator('.chat-shell')).toBeVisible();
  const bubble = page.locator(`.message[data-client-msg-id="${sendId}"]`);
  await expect(bubble).toHaveCount(1);
  await page.evaluate(() => window.f.releasePreparation());
  await expect.poll(() => durableState(page)).toEqual({
    sources: [], sends: [], saved: ['/test/video.mp4'], outbox: [sendId], uploaded: true,
  });
  await page.locator('.link-video-resume').filter({hasText:'已交给聊天发送'}).click();
  await expect(action(page, '前往聊天')).toBeVisible();
  await action(page, '留在保险箱').click();
  await expect(gallery).toBeVisible();
  await expect(sheet(page)).toHaveCount(0);
  // Before the peer ACK arrives, reopening and sending the same original
  // resolves to its already accepted outbox message.
  await more.click();
  await action(page, '发送至聊天').click();
  await expect(action(page, '留在保险箱')).toBeVisible();
  await action(page, '前往聊天').click();
  await expect(page.locator('.chat-shell')).toBeVisible();
  await expect(bubble).toHaveCount(1);
  assert.deepEqual((await durableState(page)).outbox, [sendId]);
}

export async function verifyMixedRecovery(page) {
  const expected = await page.evaluate(async () => {
    const { vault, session, signal, source } = window.f;
    const batchId = crypto.randomUUID(), batchCreatedAt = Date.now(), ids = [];
    const { createSourceCipherTransfer } = await import('/src/lib/cipher-transfer.ts');
    // The saved item sorts last by original creation time, but it was
    // selected between two source downloads in this batch.
    for (const [orderIndex, name] of ['first', 'second', 'third'].entries()) {
      const id = crypto.randomUUID(), key = '/test/' + name + '.mp4';
      const position = { batchId, batchCreatedAt, orderIndex };
      ids.push(id);
      if (orderIndex === 1) {
        await vault.storeLinkVideo(session, {
          id, key, name: name + '.mp4', size: source.size, created: batchCreatedAt + 100, duration: 2,
        }, source, signal);
        await vault.linkVideoSendId(session, id, position);
      } else {
        const task = await createSourceCipherTransfer(session.vault.roomId, session.vault.identity.publicBundle.deviceId, id);
        await vault.savePendingLinkDownload(session, {
          kind: 'link-source-v1', id, taskId: task.id, share: true, created: batchCreatedAt - orderIndex,
          ...position, clip: { key, name: name + '.mp4', url: 'https://video.twimg.com' + key, duration: 2 },
          key: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', ivPrefix: 'AAAAAAAAAAA',
        });
      }
    }
    window.f.gateDownload = true;
    window.f.acceptedIds = [];
    const enqueue = window.f.app.enqueuePayload.bind(window.f.app);
    window.f.app.enqueuePayload = async (...args) => {
      const result = await enqueue(...args);
      window.f.acceptedIds.push(args[1]);
      return result;
    };
    localStorage.setItem('quiet-room:lock-on-hidden', '0');
    document.dispatchEvent(new Event('visibilitychange'));
    document.dispatchEvent(new Event('visibilitychange'));
    return ids;
  });
  await page.waitForFunction(() => Boolean(window.f.resumeDownload));
  await expect(sheet(page)).toHaveCount(0);
  const queued = page.locator('.message.outgoing.video-upload');
  assert.deepEqual(await queued.evaluateAll(nodes => nodes.map(node => node.dataset.clientMsgId)), expected);
  await page.locator('.link-video-resume').click();
  await expect(sheet(page).locator('.link-video-batch-row strong')).toHaveText(['first.mp4', 'second.mp4', 'third.mp4']);
  await page.evaluate(() => { window.f.gateDownload = false; window.f.resumeDownload(); });
  await expect.poll(() => page.evaluate(() => window.f.acceptedIds), { timeout: 18000 }).toEqual(expected);
  const state = await durableState(page);
  assert.deepEqual([...state.outbox].sort(), [...expected].sort());
  await expect.poll(() => durableState(page)).toMatchObject({ sends: [], sources: [] });
}

export async function verifyResendBubble(page) {
  const original = await saveFixtureClip(page, true);
  await page.locator('#open-chat-tools').click();
  await page.locator('#open-link-video').click();
  await action(page, '我的下载').click();
  await page.evaluate(() => {
    const { app } = window.f;
    const process = app.processImageBatch.bind(app);
    app.processImageBatch = async (...args) => {
      if (window.f.holdResend) {
        window.f.holdResend = false;
        await new Promise(resolve => { window.f.releaseResend = resolve; });
      }
      return process(...args);
    };
    const originalFetch = window.fetch;
    window.f.blockUpload = true;
    window.fetch = async (input, init) => {
      const url = new URL(typeof input === 'string' ? input : input.url, location.href);
      if (window.f.blockUpload && url.pathname.includes('/blobs')) {
        return Response.json({ error: 'fixture_failure' }, { status: 503 });
      }
      return originalFetch(input, init);
    };
  });
  const send = async () => {
    await page.evaluate(() => { window.f.holdResend = true; delete window.f.releaseResend; });
    await action(page, '更多操作').click();
    await action(page, '发送至聊天').click();
    await page.waitForFunction(() => Boolean(window.f.releaseResend));
    const { sends } = await durableState(page);
    assert.equal(sends.length, 1);
    assert.notEqual(sends[0], original);
    await expect(page.locator(`.message[data-client-msg-id="${original}"]`)).toHaveCount(1);
    const placeholder = page.locator(`.message[data-client-msg-id="${sends[0]}"]`);
    await expect(placeholder).toHaveCount(1);
    await placeholder.evaluate(node => { window.f.resendNode = node; window.f.releaseResend(); });
    await expect(action(page, '重试')).toBeVisible();
    assert.equal(await placeholder.evaluate(node => node === window.f.resendNode), true);
    await action(page, '收起').click();
    await expect(sheet(page)).toHaveCount(0);
    return sends[0];
  };
  const cancelled = await send();
  const bubble = page.locator(`.message[data-client-msg-id="${cancelled}"]`);
  await expect(bubble).toHaveCount(1);
  await bubble.dispatchEvent('contextmenu');
  await bubble.getByRole('menuitem', { name: /移除未发送/ }).click();
  await expect(bubble).toHaveCount(0);
  await expect(page.locator('.link-video-banner[data-tone="error"]')).toHaveCount(0);
  assert.deepEqual((await durableState(page)).sends, []);
  assert.deepEqual((await durableState(page)).outbox, []);
  await page.locator('#open-chat-tools').click();
  await page.locator('#open-link-video').click();
  await action(page, '我的下载').click();
  const accepted = await send();
  assert.notEqual(accepted, cancelled);
  await page.evaluate(() => { window.f.blockUpload = false; });
  const retried = page.locator(`.message[data-client-msg-id="${accepted}"]`);
  await retried.getByRole('button', { name: '重试', exact: true }).click();
  await expect.poll(() => durableState(page), { timeout: 18000 }).toMatchObject({ sends: [], outbox: [accepted] });
  await expect(page.locator('.link-video-resume')).toContainText('已交给聊天发送');
  await expect(retried).toHaveCount(1);
  await expect(bubble).toHaveCount(0);
}

export async function verifyUnlockRecovery(page) {
  const id = await saveFixtureClip(page);
  await page.evaluate(async id => {
    const { vault, app, session } = window.f;
    await vault.linkVideoSendId(session, id);
    app.runtimeAbort.abort();
    const unlocked = await vault.unlockVault('link-video-fixture-password', undefined, session.stored);
    app.session = window.f.session = unlocked;
    app.connectSocket = async () => {};
    app.unreadCounter.ensureConfigured = async () => false;
    app.showPairingWelcome = () => {};
    // An unrelated authorized inbound transfer may wait indefinitely. It must
    // not prevent restoration of a previously authorized outgoing local video.
    app.resumeAuthorizedVideoDownloads = async () => {
      window.f.inboundWaiting = true;
      await new Promise(resolve => { window.f.releaseInbound = resolve; });
    };
    await app.openSession();
    window.f.signal = app.runtimeAbort.signal;
  }, id);
  await page.waitForFunction(() => window.f.inboundWaiting);
  await expect.poll(() => durableState(page), { timeout: 18000 }).toMatchObject({ sends: [], outbox: [id] });
  await expect(page.locator(`.message[data-client-msg-id="${id}"]`)).toHaveCount(1);
  await page.evaluate(() => window.f.releaseInbound());
}

// Use the shipping transfer worker. Only its source fetch receives synthetic responses.
export const sourceFailureWorker = `
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
  let failure = 'quota', fixture;
  self.addEventListener('message', event => {
    if (event.data?.type !== 'fixture-mode') return;
    failure = event.data.mode; fixture = event.data.blob;
    event.ports[0].postMessage(true);
  });
  const originalFetch = self.fetch.bind(self);
  self.fetch = async (input, init) => {
    if (!String(input).startsWith('https://video.twimg.com/')) return originalFetch(input, init);
    if (failure === 'quota') throw new DOMException('private fixture detail', 'QuotaExceededError');
    if (failure === 'network') throw new TypeError('private fixture detail');
    if (failure === 'http_status') return new Response('private fixture detail', {status: 403});
    if (failure === 'too_large') return new Response('x', {headers: {'Content-Length': '2147483649'}});
    if (failure === 'truncated') return new Response('x', {headers: {'Content-Length': '10'}});
    // A full response to a Range request forces a fresh ciphertext generation.
    return new Response(fixture, {headers: {'Content-Length': String(fixture.size), etag: '"fixture-new"'}});
  };
  importScripts('/cipher-transfers.js');
`;

export async function verifySourceErrors(page) {
  const history = await page.evaluate(async () => {
    const { vault, app, session, signal, source } = window.f;
    const id = crypto.randomUUID(), sentAt = new Date().toISOString();
    await vault.storeLinkVideo(session, { id, name: 'cleanup.mp4', key: '/cleanup.mp4', duration: 2,
      size: source.size, created: Date.now(), shared: true, confirmedSendId: id }, source, signal);
    const { encryptFileAttachment } = await import('/src/lib/file-crypto.ts');
    const file = await encryptFileAttachment(new File([source], 'cleanup.mp4', {type: 'video/mp4'}), {
      reserve: async () => {}, status: async () => ({ uploadedIndexes: [], completed: false }),
      upload: async () => {}, complete: async () => {}, savePlan: async () => {},
    });
    const row = { seq: 1, clientMsgId: id, senderId: session.vault.identity.publicBundle.deviceId,
      acceptedAt: sentAt, status: 'stored', payload: { v: 1, kind: 'file', file, sentAt } };
    await vault.saveHistoryMessage(session, row);
    app.messages.set(row.seq, row);
    app.cacheLocalImage(file, source);
    app.renderMessages({scroll: 'position'});
    await navigator.serviceWorker.register('/__link_worker.js');
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(resolve =>
      navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
    return row;
  });
  const setFailure = mode => page.evaluate(mode => new Promise(resolve => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => { channel.port1.close(); resolve(); };
    navigator.serviceWorker.controller.postMessage({ type: 'fixture-mode', mode, blob: window.f.source }, [channel.port2]);
  }), mode);
  const copies = () => page.evaluate(async id => {
    const { session, signal, vault } = window.f;
    const scope = session.vault.localDataScope ?? session.vault.roomId;
    const parts = await new Promise((resolve, reject) => {
      const open = indexedDB.open('quiet-room');
      open.onsuccess = () => {
        const db = open.result, tx = db.transaction('linkVideoParts');
        const count = tx.objectStore('linkVideoParts').count(IDBKeyRange.bound(scope + ':' + id + ':', scope + ':' + id + ':\uffff'));
        tx.oncomplete = () => { db.close(); resolve(count.result); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      };
      open.onerror = () => reject(open.error);
    });
    const original = (await vault.listLinkVideos(session, signal)).find(item => item.id === id);
    return { parts, saved: Boolean(original), history: (await vault.loadHistoryPage(session)).find(item => item.clientMsgId === id) };
  }, history.clientMsgId);
  await setFailure('quota');
  await page.locator('#open-chat-tools').click();
  await page.locator('#open-link-video').click();
  await sheet(page).getByRole('textbox').fill('https://x.com/demo/status/123');
  await action(page, '仅下载').click();
  await expect(sheet(page).getByRole('status')).toHaveText('本机空间不足，请清理后重试');
  await action(page, '去清理空间').click();
  await expect(sheet(page)).toContainText(/视频\s*·\s*1\s*·/);
  await action(page, '更多操作').click();
  await action(page, '删除本机副本').click();
  await expect(sheet(page)).toContainText('不影响已发送的聊天消息');
  assert.deepEqual(await copies(), { parts: 1, saved: true, history });
  await action(page, '删除本机副本').click();
  await expect(sheet(page)).toContainText('暂无本机视频');
  assert.deepEqual(await copies(), { parts: 0, saved: false, history });
  await action(page, '返回').click();
  for (const [code, message] of [
    ['http_status', '视频来源暂时无法提供文件'], ['too_large', '超过本机下载大小限制'],
    ['network', '网络连接中断，请检查网络后重试'], ['truncated', '下载不完整，请重试'],
  ]) {
    await setFailure(code);
    await action(page, '重试').click();
    await expect(sheet(page).getByRole('status')).toHaveText(message);
    await expect(sheet(page)).not.toContainText('private fixture detail');
  }
  const old = await page.evaluate(async () => {
    const { session, signal, vault } = window.f;
    const [plan] = await vault.listPendingLinkDownloads(session, signal);
    const open = indexedDB.open('quiet-room-cipher-transfers-v1');
    await new Promise((resolve, reject) => {
      open.onsuccess = () => {
        const db = open.result, tx = db.transaction('tasks', 'readwrite'), store = tx.objectStore('tasks'), read = store.get(plan.taskId);
        read.onsuccess = () => store.put({ ...read.result, receivedBytes: 1024**2, originalSize: 2*1024**2, etag: '"fixture-old"' });
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = () => { db.close(); reject(tx.error); };
      };
      open.onerror = () => reject(open.error);
    });
    window.f.sawRestart = false;
    const observeRestart = records => {
      if (records.some(record => [...record.addedNodes].some(node => node.textContent?.includes('从 0% 重新下载'))))
        window.f.sawRestart = true;
    };
    const observer = new MutationObserver(observeRestart);
    observer.observe(document.querySelector('.link-video-sheet'), {childList:true, subtree:true});
    return plan.taskId;
  });
  await setFailure('success');
  await action(page, '重试').click();
  await expect(sheet(page).getByRole('status')).toHaveText('已保存到我的下载');
  const result = await page.evaluate(async old => {
    const { session, signal, vault } = window.f;
    const transfers = await import('/src/lib/cipher-transfer.ts');
    return {
      restarted: window.f.sawRestart, oldGone: !(await transfers.readCipherTransfer(old)),
      sources: (await vault.listPendingLinkDownloads(session, signal)).length,
      leftoverTasks: (await transfers.listCipherTransfers(session.vault.roomId, session.vault.identity.publicBundle.deviceId)).length,
      outbox: (await vault.loadOutbox(session)).length,
    };
  }, old);
  assert.deepEqual(result, { restarted: true, oldGone: true, sources: 0, leftoverTasks: 0, outbox: 0 });
}

export async function verifyUnavailableSend(page, protocol) {
  await page.evaluate(protocol => {
    const {session, app} = window.f;
    if (protocol === 'pending-mls') {
      session.vault.protocol = 'mls-rfc9420';
      session.vault.mls = { protocol: 'mls-rfc9420', phase: 'awaiting-welcome', lastEventSeq: 0 };
    } else {
      const peer = session.vault.members.find(member => member.deviceId !== session.vault.identity.publicBundle.deviceId);
      peer.capabilities = [];
      peer.lastSeenAt = new Date().toISOString();
    }
    app.renderChat();
  }, protocol);
  await page.locator('#open-chat-tools').click();
  await page.locator('#open-link-video').click();
  await expect(sheet(page)).toContainText('仍可仅下载');
  await sheet(page).getByRole('textbox').fill('https://x.com/demo/status/123');
  await expect(action(page, '下载并发送')).toBeDisabled();
  await action(page, '仅下载').click();
  await expect(sheet(page).getByRole('status')).toHaveText('已保存到我的下载');
  await action(page, '我的下载').click();
  await action(page, '更多操作').click();
  await expect(action(page, '发送至聊天')).toBeDisabled();
  assert.deepEqual(await durableState(page), {
    sources: [], sends: [], saved: ['/test/video.mp4'], outbox: [], uploaded: false,
  });
}

export async function verifySheetInteraction(page) {
  await page.evaluate(async () => {
    const { app, vault, session, signal, source } = window.f;
    const sentAt = new Date().toISOString();
    const original = { seq: 1, clientMsgId: crypto.randomUUID(), senderId: session.vault.identity.publicBundle.deviceId,
      acceptedAt: sentAt, status: 'stored', payload: {v: 1, kind: 'text', text: 'reply draft', sentAt} };
    app.messages.set(original.seq, original);
    app.beginReply(original);
    const canvas = document.createElement('canvas');
    canvas.width = 96; canvas.height = 64;
    const context = canvas.getContext('2d');
    context.fillStyle = '#c42'; context.fillRect(0, 0, 48, 64);
    context.fillStyle = '#367'; context.fillRect(48, 0, 48, 64);
    window.f.rawPoster = canvas.toDataURL('image/jpeg');
    await vault.storeLinkVideo(session, {
      id: crypto.randomUUID(), key: '/test/video.mp4', name: 'cover.mp4', size: source.size, duration: 2,
      created: Date.now(), poster: window.f.rawPoster.split(',')[1],
    }, source, signal);
  });
  const openForm = async () => {
    await page.locator('#open-chat-tools').click();
    await page.locator('#open-link-video').click();
  };
  await openForm();
  const current = sheet(page), field = current.getByRole('textbox');
  await expect(action(page, '清空链接')).toBeHidden();
  await field.fill('https://example.invalid/video');
  await expect(current.getByRole('status')).toHaveText('请输入有效的 X 帖子链接');
  await expect(action(page, '重试')).toHaveCount(0);
  await field.fill('https://x.com/demo/status/999');
  await field.press('Enter');
  await page.waitForFunction(() => Boolean(window.f.releaseOldLookup));
  await expect(current.locator('.link-video-skeleton').first()).toBeVisible();
  await field.press('Enter');
  await field.fill('https://x.com/demo/status/123');
  await expect(current.locator('.link-video-choice')).toHaveCount(2);
  await page.evaluate(() => window.f.releaseOldLookup());
  assert.equal(await page.evaluate(() => window.f.requests.filter(host => host === 'api.fxtwitter.com').length), 2);
  const surfaces = [];
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({colorScheme: scheme});
    await expect(page.locator('html')).toHaveAttribute('data-color-scheme', scheme);
    const metric = await current.evaluate(node => {
      const panel = node.querySelector('.link-video-panel');
      const actions = [...panel.querySelectorAll('footer > button')];
      const style = getComputedStyle(panel);
      return { ink: style.color, background: style.backgroundColor, overflow: panel.scrollWidth > panel.clientWidth,
        minTarget: Math.min(...actions.map(action => action.getBoundingClientRect().height)),
        buttonsFit: actions.every(action => { const rect = action.getBoundingClientRect(); return rect.left >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight + 1; }),
        selectionInFooter: Boolean(panel.querySelector('footer [role=status]')),
      };
    });
    assert.notEqual(metric.ink, metric.background);
    assert.equal(metric.overflow, false);
    assert.ok(metric.minTarget >= 44 && metric.buttonsFit && metric.selectionInFooter, JSON.stringify(metric));
    surfaces.push(metric.background);
  }
  assert.notEqual(surfaces[0], surfaces[1]);
  await action(page, '清空链接').click();
  await expect(field).toHaveValue('');
  await expect(action(page, '清空链接')).toBeHidden();
  await action(page, '我的下载').click();
  const tile = current.locator('.link-video-tile');
  await expect.poll(() => tile.evaluate(node => {
    const image = node.querySelector('img');
    return node.classList.contains('concealed') && Boolean(image?.src && image.src !== window.f.rawPoster);
  })).toBe(true);
  await tile.click();
  await expect.poll(() => tile.evaluate(node => node.querySelector('img')?.src === window.f.rawPoster)).toBe(true);
  const more = action(page, '更多操作');
  await more.click();
  await page.keyboard.press('Escape');
  await expect(current.locator('.link-video-menu')).toHaveCount(0);
  await expect(more).toBeFocused();
  assert.equal(await page.evaluate(() => window.f.app.replyTarget?.clientMsgId === window.f.app.messages.get(1).clientMsgId), true);
  await more.click();
  await current.getByRole('heading', {name: '我的下载'}).click();
  await expect(current.locator('.link-video-menu')).toHaveCount(0);

  const handle = current.locator('.half-sheet-handle');
  const drag = async distance => {
    await expect(handle).toBeVisible();
    const box = await handle.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + distance, {steps: 5});
    const shift = await current.locator('.link-video-panel').evaluate(node => ({
      painted: new DOMMatrixReadOnly(getComputedStyle(node).transform).m42,
      requested: parseFloat(node.style.getPropertyValue('--sheet-drag')),
    }));
    assert.ok(shift.requested > 0 && Math.abs(shift.painted - shift.requested) < 1, JSON.stringify(shift));
    await page.mouse.up();
  };
  await drag(10);
  await expect(current).toBeVisible();
  await expect.poll(() => current.locator('.link-video-panel').evaluate(node => node.classList.contains('is-dragging'))).toBe(false);
  await drag(170);
  await expect(current).toHaveCount(0);
  await openForm();
  // The top edge is outside the bottom sheet in both mobile orientations used by this fixture.
  await current.click({ position: {x: 5, y: 5} });
  await expect(current).toHaveCount(0);
  assert.deepEqual((await durableState(page)).outbox, []);
}
