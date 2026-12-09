import { spawn } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

// Each CI group has its own runner. Keep scripts within a group sequential:
// they share the checkout's Vite dependency cache and may use fixed ports.
// browser.e2e.mjs also executes the voice-flow and call-flow integration tests.
export const browserGroups = Object.freeze({
  '1': Object.freeze(['tests/browser.e2e.mjs']),
  '2': Object.freeze([
    'tests/youtube-card.e2e.mjs',
    'tests/mobile-debug.e2e.mjs',
    'tests/mobile-safari-feedback.e2e.mjs',
    'tests/mobile-space-voice.e2e.mjs',
    'tests/frontend-lifecycle.e2e.mjs',
    'tests/chat-window.e2e.mjs',
    'tests/draft-refresh.e2e.mjs',
    'tests/motion-system.e2e.mjs',
    'tests/motion-completion.e2e.mjs',
    'tests/release-update.e2e.mjs',
    'tests/settings-appearance.e2e.mjs',
    'tests/language-feedback.e2e.mjs',
    'tests/fault-feedback.e2e.mjs',
    'tests/settings-v14.e2e.mjs',
    'tests/p1-controls.e2e.mjs',
    'tests/chat-bottom-control.e2e.mjs',
    'tests/chat-list-viewport.e2e.mjs',
    'tests/chat-continuity.e2e.mjs',
    'tests/chat-scroll-stability.e2e.mjs',
    'tests/message-timeline.e2e.mjs',
    'tests/message-read.e2e.mjs',
    'tests/desktop-layout.e2e.mjs',
    'tests/pc-ui.e2e.mjs',
    'tests/desktop-privacy.e2e.mjs',
    'tests/desktop-session-flow.e2e.mjs',
    'tests/vault-resume.e2e.mjs',
    'tests/system-surfaces.e2e.mjs',
    'tests/privacy-surface.e2e.mjs',
    'tests/blank-double-lock.e2e.mjs',
    'tests/file-flow.e2e.mjs',
    'tests/file-outbox.e2e.mjs',
    'tests/file-interactions.e2e.mjs',
    'tests/video-download.e2e.mjs',
    'tests/cipher-transfer-upgrade.e2e.mjs',
    'tests/document-reader.e2e.mjs',
    'tests/meme-picker.e2e.mjs',
    'tests/unread-counter.e2e.mjs',
    'tests/reaction-history.e2e.mjs',
    'tests/message-deletion.e2e.mjs',
    'tests/vault-lifecycle.e2e.mjs',
    'tests/receive-commit.e2e.mjs',
    'tests/media-cache.e2e.mjs',
    'tests/media-transfer-cleanup.e2e.mjs',
    'tests/message-window.e2e.mjs',
    'tests/old-device-catchup.e2e.mjs',
    'tests/offline-outbox.e2e.mjs',
    'tests/cancelled-send.e2e.mjs',
    'tests/outbox-epoch-review.e2e.mjs',
    'tests/spaces.e2e.mjs',
    'tests/passkey-management.e2e.mjs',
    'tests/browser-access.e2e.mjs',
    'tests/space-drawer-ui.e2e.mjs',
    'tests/space-profile.e2e.mjs',
    'tests/notifications.e2e.mjs',
    'tests/voice-lifecycle.e2e.mjs',
    'tests/voice-message-ui.e2e.mjs',
    'tests/voice-submission.e2e.mjs',
    'tests/cloud-backup-lifecycle.e2e.mjs',
    'tests/local-history-backup.e2e.mjs',
    'tests/backup-access.e2e.mjs',
    'tests/joint-recovery.e2e.mjs',
    'tests/chamber-polish.e2e.mjs',
    'tests/new-room-passkey.e2e.mjs',
    'tests/inapp-lock-first-chat.e2e.mjs',
    'tests/new-room-flows.e2e.mjs',
    'tests/new-room-creation-limit.e2e.mjs',
    'tests/new-room-mobile.e2e.mjs',
    'tests/new-room-invite-privacy.e2e.mjs',
    'tests/room-archive-lifecycle.e2e.mjs',
    'tests/room-runtime-isolation.e2e.mjs',
    'tests/private-archive-pagination.e2e.mjs',
    'tests/archive-backup-state.e2e.mjs',
    'tests/chamber-chat-ui.e2e.mjs',
    'tests/mobile-settings-chat-fixes.e2e.mjs',
    'tests/legacy-chamber-retirement.e2e.mjs',
    'tests/audit-interactions.e2e.mjs',
    'tests/device-access-page.e2e.mjs',
    'tests/password-fallback.e2e.mjs',
    'tests/numeric-password.e2e.mjs',
    'tests/recovery-card-entry.e2e.mjs',
    'tests/entry-feedback.e2e.mjs',
    'tests/entry-switch-repair.e2e.mjs',
    'tests/webview-password.e2e.mjs',
    'tests/prototype-fidelity.e2e.mjs',
    'tests/history-restore.e2e.mjs',
    'tests/backup-admin-ui.e2e.mjs',
    'tests/admin-workspace.e2e.mjs',
    'tests/admin-collection-ui.e2e.mjs',
    'tests/chat-image-privacy.e2e.mjs',
    'tests/gallery-loading.e2e.mjs',
    'tests/gallery-glass.e2e.mjs',
    'tests/photo-details.e2e.mjs',
    'tests/video-flow.e2e.mjs',
    'tests/video-upload.e2e.mjs',
    'tests/link-video.e2e.mjs',
    'tests/video-resend-quota.e2e.mjs',
    'tests/media-upload.e2e.mjs',
    'tests/voice-gestures.e2e.mjs',
    'tests/chat-tools.e2e.mjs',
    'tests/presence-circuit.e2e.mjs',
  ]),
});

// Scheduling hints only: every selected script must still execute. Missing or
// invalid measurements use a conservative default, never an exclusion list.
const timings = JSON.parse(readFileSync(new URL('./browser-timings.json', import.meta.url), 'utf8'));
export const browserDurations = Object.freeze(timings.version === 1 ? timings.durationsMs : {});
export function balanceBrowserScripts(scripts, total, durations = browserDurations) {
  if (!Number.isSafeInteger(total) || total < 1 || total > scripts.length
      || new Set(scripts).size !== scripts.length) throw new Error('Invalid browser partition.');
  const cost = script => Number.isSafeInteger(durations?.[script]) && durations[script] > 0 ? durations[script] : 60_000;
  const bins = Array.from({ length: total }, () => ({ duration: 0, scripts: new Set() }));
  const ranked = scripts.map((script, order) => ({ script, order, cost: cost(script) }))
    .sort((a, b) => b.cost - a.cost || a.order - b.order);
  for (const item of ranked) {
    const bin = bins.reduce((best, next) => next.duration < best.duration ? next : best);
    bin.scripts.add(item.script);
    bin.duration += item.cost;
  }
  // Preserve the existing execution order within each independent checkout.
  return bins.map(bin => scripts.filter(script => bin.scripts.has(script)));
}

export function selectBrowserScripts(group, shard) {
  if (group !== undefined && !Object.hasOwn(browserGroups, group)) throw new Error('Browser group must be 1 or 2.');
  const scripts = group === undefined ? Object.values(browserGroups).flat() : [...browserGroups[group]];
  if (shard === undefined) return scripts;
  if (!/^[1-9]\d*\/[1-9]\d*$/.test(shard)) throw new Error('Shard must be index/total.');
  const [index, total] = shard.split('/').map(Number);
  if (index > total || total > scripts.length) throw new Error('Shard exceeds selected script count.');
  return balanceBrowserScripts(scripts, total)[index - 1];
}

export function parseBrowserArguments(args) {
  const options = { group: undefined, list: false };
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === '--list' && !options.list) options.list = true;
    else if (arg === '--shard' && options.shard === undefined) {
      options.shard = args[++index];
      if (!options.shard) throw new Error('Shard must be index/total.');
    }
    else if (arg === '--group' && options.group === undefined) {
      options.group = args[++index];
      if (!['1', '2'].includes(options.group)) throw new Error('Browser group must be 1 or 2.');
    } else throw new Error(`Unknown or duplicate browser argument: ${arg}`);
  }
  selectBrowserScripts(options.group, options.shard);
  return options;
}

function interrupted(signal) {
  return Object.assign(new Error(`Browser tests interrupted (${signal?.reason ?? 'aborted'}).`), {
    exitCode: signal?.reason === 'SIGINT' ? 130 : 143,
  });
}

export function runBrowserScript(script, { signal, cwd = root } = {}) {
  if (signal?.aborted) return Promise.reject(interrupted(signal));
  return new Promise((resolve, reject) => {
    const grouped = process.platform !== 'win32';
    const child = spawn(process.execPath, [script], { cwd, stdio: 'inherit', detached: grouped });
    let forceTimer;
    let spawnError;
    function stop(killSignal) {
      if (!child.pid) return;
      try {
        if (grouped) process.kill(-child.pid, killSignal);
        else child.kill(killSignal);
      } catch (error) {
        if (error.code !== 'ESRCH') spawnError ??= error;
      }
    }
    function abort() {
      stop('SIGTERM');
      forceTimer = setTimeout(() => stop('SIGKILL'), 5000);
    }
    signal?.addEventListener('abort', abort, { once: true });
    child.once('error', error => { spawnError = error; });
    child.once('close', (code, childSignal) => {
      signal?.removeEventListener('abort', abort);
      clearTimeout(forceTimer);
      // Successful scripts already await browser/server close. Killing their retiring
      // macOS Chrome process group can return EPERM after all assertions passed.
      // Keep forced cleanup for crashes and interruption, where it is necessary.
      if (grouped && (code !== 0 || childSignal || signal?.aborted)) stop('SIGKILL');
      if (signal?.aborted) reject(interrupted(signal));
      else if (spawnError && !child.pid) reject(spawnError);
      else if (code !== 0 || childSignal) reject(Object.assign(
        new Error(`${script} exited with ${childSignal ?? `code ${code}`}.`),
        { exitCode: Number.isInteger(code) && code > 0 ? code : 1 },
      ));
      else if (spawnError) reject(spawnError);
      else resolve();
    });
  });
}

export async function runBrowserTests({ group, shard, signal, run = runBrowserScript, log = console.log, now = () => performance.now() } = {}) {
  const scripts = selectBrowserScripts(group, shard);
  const started = now();
  let completed = 0;
  let passed = 0;
  log(`[browser] ${group ? `Group ${group}` : 'All groups'}: ${scripts.length} scripts, running sequentially.`);
  try {
    for (const script of scripts) {
      if (signal?.aborted) throw interrupted(signal);
      const stepStarted = now();
      log(`[browser] START ${completed + 1}/${scripts.length} ${script}`);
      try {
        await run(script, { signal });
        passed++;
        log(`[browser] PASS ${script} ${((now() - stepStarted) / 1000).toFixed(2)}s`);
      } catch (error) {
        log(`[browser] FAIL ${script} ${((now() - stepStarted) / 1000).toFixed(2)}s`);
        throw error;
      } finally {
        completed++;
      }
    }
  } finally {
    log(`[browser] TOTAL ${((now() - started) / 1000).toFixed(2)}s; ${passed} passed, ${completed - passed} failed, ${scripts.length - completed} not run.`);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const controller = new AbortController();
  const onInterrupt = () => controller.abort('SIGINT');
  const onTerminate = () => controller.abort('SIGTERM');
  process.on('SIGINT', onInterrupt);
  process.on('SIGTERM', onTerminate);
  try {
    const options = parseBrowserArguments(process.argv.slice(2));
    if (options.list) console.log(selectBrowserScripts(options.group, options.shard).join('\n'));
    else await runBrowserTests({ group: options.group, shard: options.shard, signal: controller.signal });
  } catch (error) {
    console.error(`BROWSER_TESTS_FAILED: ${error.message}`);
    process.exitCode = error.exitCode ?? 1;
  } finally {
    process.off('SIGINT', onInterrupt);
    process.off('SIGTERM', onTerminate);
  }
}
