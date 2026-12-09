import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { expect } from 'playwright/test';
import { createServer } from 'vite';
import {
  verifyDownloadConflict, verifyPreparationCancellation, verifyGalleryContinuation,
  verifyMixedRecovery, verifyResendBubble, verifyUnlockRecovery,
  verifySourceErrors, verifyUnavailableSend, sourceFailureWorker, verifySheetInteraction,
} from './fixtures/link-video-task-cases.mjs';

const server = await createServer({
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
});
server.middlewares.use('/__link_worker.js', (_req, res) => {
  res.setHeader('Content-Type', 'text/javascript');
  res.end(sourceFailureWorker);
});
server.middlewares.use('/__link_video', (_req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.end(
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main id="app"></main>',
  );
});
let browser;
try {
  await server.listen();
  const large = process.env.CHAMBER_TEST_LARGE_LINK_VIDEO === '1';
  const launch = process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : process.env.CI
      ? {}
      : { channel: 'chrome' };
  // Large-file evidence requires a regular, isolated profile with disk-backed Blobs.
  // An empty profile path asks Playwright to own and clean its temporary directory.
  browser = large
    ? await chromium.launchPersistentContext('', launch)
    : process.env.QUIET_ROOM_TEST_BROWSER === 'webkit'
      ? await webkit.launch()
      : await chromium.launch(launch);
  const roomId = crypto.randomUUID();
  const taskCases = {
    'download-conflict': verifyDownloadConflict,
    'preparation-cancellation': verifyPreparationCancellation,
    'gallery-continuation': verifyGalleryContinuation,
    'ordered-recovery': verifyMixedRecovery,
    'unlock-recovery': verifyUnlockRecovery,
    'resend-bubble': verifyResendBubble,
    'worker-errors': verifySourceErrors,
    'legacy-device': page => verifyUnavailableSend(page, 'legacy-device'),
    'pending-mls': page => verifyUnavailableSend(page, 'pending-mls'),
    'sheet-interaction': verifySheetInteraction,
  };
  const cases = large ? ['joiner'] : [...Object.keys(taskCases), 'creator', 'joiner'];
  for (const scenario of cases) {
    const role = ['creator', 'gallery-continuation'].includes(scenario) ? 'creator' : 'joiner';
    const page = await browser.newPage({
      locale: 'zh-CN',
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('http://localhost:' + server.httpServer.address().port + '/__link_video');
    await page.evaluate(
      async ({ role, roomId, large }) => {
        const vault = await import('/src/lib/vault.ts');
        const { QuietRoomApp } = await import('/src/app.ts');
        await (await import('/tests/fixtures/product-styles.ts')).loadProductStyles();
        const own = {
          deviceId: crypto.randomUUID(),
          role,
          status: 'active',
          capabilities: ['file-message-v1', 'media-dimensions-v1'],
        };
        const peer = {
          ...own,
          role: role === 'creator' ? 'joiner' : 'creator',
          deviceId: crypto.randomUUID(),
        };
        const session = await vault.createVault(
          {
            v: 1,
            roomId,
            accessToken: 'fixture',
            role,
            protocol: 'legacy-v1',
            lastSeq: 0,
            members: [own, peer],
            identity: { publicBundle: own },
          },
          'link-video-fixture-password',
          'password',
        );
        const createApp = () => {
        const app = new QuietRoomApp(document.querySelector('#app'));
        app.session = session;
        app.privacyCovered = false;
        app.runtimeAbort = new AbortController();
        app.uiPreferencesHydrated = true;
        app.uiPreferences = { recoveryReminderDismissed: true, entranceCardDismissed: true };
        app.updateSafetyCode = async () => {};
        app.unreadCounter.markRead = async () => {};
        app.connectionState = 'disconnected';
        app.retryOperation = (operation) => operation();
        return app;
        };
        const app = createApp();
        // Synthetic ISO boxes isolate byte preservation and do not require a device codec.
        const atom = (tag, data) => {
          const b = new Uint8Array(8 + data.length);
          new DataView(b.buffer).setUint32(0, b.length);
          b.set(new TextEncoder().encode(tag), 4);
          b.set(data, 8);
          return b;
        };
        const payload = new Uint8Array(large ? 2 ** 20 : 1024).fill(123);
        const block = new Blob([payload]);
        const count = large ? 589 : 1;
        const dataHeader = atom('mdat', []);
        new DataView(dataHeader.buffer).setUint32(0, block.size * count + 8);
        const essence = new Blob([
          atom('ftyp', new TextEncoder().encode('isom0000')),
          atom('moov', [0]),
          dataHeader,
          ...Array(count).fill(block),
        ]);
        const source = new Blob([essence, atom('free', new Uint8Array(80))], { type: 'video/mp4' });
        const requests = [],
          uploads = new Map(),
          realFetch = window.fetch.bind(window);
        window.fetch = async (input, init = {}) => {
          const url = new URL(typeof input === 'string' ? input : input.url, location.href);
          if (url.hostname === 'api.fxtwitter.com') {
            requests.push(url.hostname);
            if (url.pathname.endsWith('/999')) {
              await new Promise(resolve => { window.f.releaseOldLookup = resolve; });
              throw Error('stale lookup fixture');
            }
            return Response.json({
              code: 200,
              tweet: {
                id: '123',
                media: { videos: [
                  { url: 'https://video.twimg.com/test/video.mp4', duration: 2 },
                  ...(!large && role === 'joiner' ? [{ url: 'https://video.twimg.com/test/second.mp4', duration: 3 }] : []),
                ] },
              },
            });
          }
          if (url.hostname === 'video.twimg.com') {
            requests.push(url.hostname);
            if (init.method !== 'HEAD' && window.f?.failDownload) {
              if (window.f.failDownload !== 'repeat') window.f.failDownload = false;
              return new Response('', {status:503});
            }
            if (init.method !== 'HEAD' && window.f?.gateDownload) {
              await new Promise((resolve, reject) => {
                window.f.resumeDownload = resolve;
                init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true });
              });
              init.signal.throwIfAborted();
            }
            return new Response(init.method === 'HEAD' ? null : source, {
              headers: { 'content-type': 'video/mp4', 'content-length': String(source.size) },
            });
          }
          if (url.pathname.includes('/blobs')) {
            requests.push('chamber-upload');
            if (init.method === 'PUT') {
              const match=url.pathname.match(/\/blobs\/([^/]+)\/chunks\/(\d+)$/);
              if(!match)throw Error('Unexpected fixture upload path');
              const chunks=uploads.get(match[1])??[];
              chunks[Number(match[2])]=new Blob([init.body]);
              uploads.set(match[1],chunks);
            }
            return Response.json({ ok: true, uploadedIndexes: [], completed: false });
          }
          return realFetch(input, init);
        };
        app.renderChat();
        window.f = {
          app,
          vault,
          session,
          requests,
          uploads,
          source,
          essence,
          large,
          signal: app.runtimeAbort.signal,
          recreate: () => {
            window.f.app.runtimeAbort.abort();
            const next = createApp();
            window.f.app = next; window.f.signal = next.runtimeAbort.signal;
            next.renderChat();
          },
        };
      },
      { role, roomId, large },
    );
    const sheet = page.locator('.link-video-sheet');
    const click = (text) => sheet.getByRole('button', { name: text, exact: true }).click();
    if (taskCases[scenario]) {
      await page.waitForFunction(() => !window.f.app.linkVideoRecovery);
      await taskCases[scenario](page);
      await page.evaluate(() => window.f.app.runtimeAbort.abort());
      assert.deepEqual(errors, []);
      await page.close();
      continue;
    }
    await page.locator('#open-chat-tools').click();
    await page.locator('#open-link-video').click();
    await click('我的下载');
    await sheet.getByText('暂无本机视频').waitFor();
    await click('链接视频');
    if (role === 'creator') {
      await sheet.getByRole('textbox').fill('https://x.com/demo/status/999');
      await page.waitForFunction(() => Boolean(window.f.releaseOldLookup));
    }
    await sheet.getByRole('textbox').fill('https://x.com/demo/status/123?s=46');
    if (role === 'creator') {
      await sheet.locator('.link-video-choice').waitFor();
      await page.evaluate(() => { window.f.releaseOldLookup(); window.f.gateDownload = true; window.f.failDownload = true; });
      await click('仅下载');
      await click('重试');
      // Explicit cancellation must stop the stream, including after minimizing and reopening.
      await page.waitForFunction(() => Boolean(window.f.resumeDownload));
      await click('收起');
      await sheet.waitFor({ state: 'detached' });
      await page.locator('.link-video-resume').click();
      await click('取消');
      await sheet.waitFor({ state: 'detached' });
      assert.equal(await page.locator('.link-video-resume').count(), 0);
      assert.equal(await page.evaluate(async () => (await window.f.vault.listLinkVideos(window.f.session, window.f.signal)).length), 0);
      await page.evaluate(() => { delete window.f.resumeDownload; });
      // An existing failed source must remain cancellable after automatic recovery.
      await page.evaluate(async () => {
        const { app, vault, session } = window.f;
        const { createSourceCipherTransfer } = await import('/src/lib/cipher-transfer.ts');
        for (const name of ['first','second']) {
          const id = crypto.randomUUID();
          const task = await createSourceCipherTransfer(session.vault.roomId, session.vault.identity.publicBundle.deviceId, id);
          await vault.savePendingLinkDownload(session, {
            kind:'link-source-v1', id, taskId:task.id, share:true, created:Date.now(),
            clip:{ key:name, name:name+'.mp4', url:'https://video.twimg.com/test/'+name+'.mp4', duration:2 },
            key:'fixture', ivPrefix:'fixture',
          });
        }
        window.f.failDownload = 'repeat';
        app.renderChat();
      });
      await page.locator('.link-video-banner[data-tone="error"] button').click();
      const recovered = sheet.locator('.link-video-batch-row');
      await expect(recovered).toHaveCount(2);
      const firstName = await recovered.first().locator('strong').innerText();
      const plans = await page.evaluate(async () =>
        (await window.f.vault.listPendingLinkDownloads(window.f.session,window.f.signal)).map(row => ({name:row.clip.name,taskId:row.taskId})));
      await recovered.first().getByRole('button', {name:'取消', exact:true}).click();
      await expect(recovered.first()).toContainText('已取消');
      await expect.poll(() => page.evaluate(async id => {
        const { session, signal, vault } = window.f;
        const { readCipherTransfer } = await import('/src/lib/cipher-transfer.ts');
        return [(await vault.listPendingLinkDownloads(session,signal)).length, (await readCipherTransfer(id)).state];
      }, plans.find(row => row.name===firstName).taskId)).toEqual([1, 'cancelled']);
      await sheet.getByRole('button',{name:/取消全部.*1/}).click();
      await expect.poll(() => page.evaluate(async ids => {
        const { readCipherTransfer } = await import('/src/lib/cipher-transfer.ts');
        return [ (await window.f.vault.listPendingLinkDownloads(window.f.session,window.f.signal)).length,
          ...await Promise.all(ids.map(async id => (await readCipherTransfer(id)).state)) ];
      }, plans.map(row=>row.taskId))).toEqual([0,'cancelled','cancelled']);
      await sheet.waitFor({state:'detached'});
      await page.evaluate(() => {window.f.failDownload = false;});
      await page.evaluate(() => window.f.recreate());
      assert.equal(await page.locator('.link-video-banner,.queued-link-video-state').count(),0);
      await page.locator('#open-chat-tools').click();
      await page.locator('#open-link-video').click();
      await sheet.getByRole('textbox').fill('https://x.com/demo/status/123');
    }
    if(role==='joiner'&&!large){
      await sheet.locator('.link-video-choice').nth(1).click();
      assert.equal(await sheet.locator('.link-video-choice[aria-pressed="true"]').count(),2);
      assert.equal(await sheet.locator('video,.link-video-preview').count(),0,'Selection has no expanded preview');
      await page.evaluate(() => {
        const { app, session } = window.f;
        for (const member of session.vault.members) {
          member.capabilities = [...member.capabilities, 'reply-v2'];
        }
        const now = new Date().toISOString();
        for (const [index, text] of ['original reply', 'new composer reply'].entries()) {
          const seq = index + 1;
          app.messages.set(seq, { seq, clientMsgId: crypto.randomUUID(), senderId: session.vault.identity.publicBundle.deviceId,
            acceptedAt: now, status: 'sent', payload: { v: 1, kind: 'text', text, sentAt: now } });
        }
        app.beginReply(app.messages.get(1));
        window.f.gateDownload = true;
      });
    }
    await click(role === 'creator' ? '仅下载' : '下载并发送');
    if(role==='joiner'&&!large){
      await page.waitForFunction(()=>Boolean(window.f.resumeDownload));
      assert.equal(await page.locator('.message.outgoing.video-upload').count(),2,'Both selections immediately occupy the chat');
      const queuedGeometry = await page.evaluate(() => {
        const app=window.f.app, composer=document.querySelector('#composer').getBoundingClientRect();
        return [...app.linkVideoQueued.values()].map(({view})=>{
          const bubble=view.element.querySelector('.image-bubble').getBoundingClientRect();
          const status=view.element.querySelector('.media-load-capsule').getBoundingClientRect();
          return {height:bubble.height, width:bubble.width, statusInside:status.top>=bubble.top&&status.bottom<=bubble.bottom,
            center:Math.abs((status.top+status.bottom-bubble.top-bubble.bottom)/2), bottom:bubble.bottom, composerTop:composer.top};
        });
      });
      assert.ok(queuedGeometry.every(row=>row.height>=100&&row.width>=100&&row.statusInside&&row.center<2), `Queued videos keep real card geometry ${JSON.stringify(queuedGeometry)}`);
      assert.ok(queuedGeometry.at(-1).bottom<=queuedGeometry.at(-1).composerTop-4, 'Last queued video clears the composer');

      await page.evaluate(() => {
        const { app } = window.f;
        window.f.queuedNodes = [...app.linkVideoQueued.values()].map(row => row.view.element);
        app.beginReply(app.messages.get(2));
        window.f.gateDownload = false;
        window.f.resumeDownload();
      });
    }
    if (role === 'creator') {
      await page.waitForFunction(() => Boolean(window.f.resumeDownload));
      await click('收起');
      await sheet.waitFor({ state: 'detached' });
      await page.locator('#message-input').fill('draft');
      await page.evaluate(() => { window.f.gateDownload = false; window.f.resumeDownload(); });
      await page.locator('.link-video-resume').filter({ hasText: '已保存到我的下载' }).click();
      await sheet.getByRole('status').filter({ hasText: '已保存到我的下载' }).waitFor();
      assert.equal(await sheet.getByRole('button', { name:'发送至聊天', exact:true }).count(), 0);
      await click('查看视频');
      await expect(sheet.locator('video[controls]')).toBeVisible();
      assert.equal(await sheet.locator('video').evaluate(video => video.autoplay), false);
      await click('返回');
      await sheet.locator('.link-video-tile').click();
      assert.equal(await sheet.locator('.link-video-tile.concealed').count(),0,'First tap only reveals the private cover');
      await sheet.locator('.link-video-tile').click();
      await sheet.locator('video[controls]').waitFor();
      await click('返回');
      await sheet.locator('.link-video-tile').waitFor();
      assert.equal(await page.locator('#message-input').inputValue(), 'draft');
      const privateState = await page.evaluate(async () => {
        const { app, vault, session, requests, signal, source } = window.f;
        const [row] = await vault.listLinkVideos(session, signal),
          file = await vault.readLinkVideo(session, row.id, signal);
        const raw = await new Promise((resolve) => {
          const r = indexedDB.open('quiet-room');
          r.onsuccess = () => {
            const db = r.result,
              tx = db.transaction(['linkVideos', 'linkVideoParts']),
              q = tx.objectStore('linkVideos').getAll(),
              parts = tx.objectStore('linkVideoParts').getAll();
            tx.oncomplete = () => {
              resolve({ row: q.result[0], body: new Blob([parts.result[0].ciphertext]) });
              db.close();
            };
          };
        });
        return {
          chat: app.messages.size,
          outbox: (await vault.loadOutbox(session)).length,
          upload: requests.includes('chamber-upload'),
          equal: (await file.text()) === (await source.text()),
          encrypted:
            raw.body.size > source.size &&
            !JSON.stringify(raw).includes(row.name) &&
            !(await raw.body.text()).includes('ftyp'),
        };
      });
      assert.deepEqual(privateState, { chat: 0, outbox: 0, upload: false, equal: true, encrypted: true });
      await page.evaluate(()=>{window.f.app.videoDownloads.dispose();window.f.app.renderGallery();});
      const safeTile=page.locator('#gallery-grid .link-video-tile');
      await safeTile.locator('.local-video-lock').waitFor();
      assert.equal(await safeTile.evaluate(node=>node.classList.contains('concealed')),true,'Unsent Safe video starts concealed');
      assert.equal(await safeTile.locator('.video-duration').textContent(),'00:02');
      await safeTile.click();
      assert.equal(await safeTile.evaluate(node=>node.classList.contains('concealed')),false);
      assert.equal(await page.locator('.link-video-sheet').count(),0,'Revealing the Safe cover does not open or send it');
      await page.evaluate(()=>{window.f.app.renderChat();window.f.app.openVideoDownloads();});
      await click('我的下载');
      const tile = sheet.locator('.link-video-tile');
      await tile.locator('.local-video-lock').waitFor();
      await tile.dispatchEvent('pointerdown', { isPrimary: true, button: 0, pointerType: 'touch' });
      await sheet.locator('.link-video-menu').waitFor();
      assert.equal(await page.evaluate(() => window.f.requests.includes('chamber-upload')), false);
      await click('取消');
      await sheet.getByRole('button', { name: '更多操作' }).click();
      if (!large) await page.evaluate(() => {
        const {app,requests} = window.f;
        window.f.sourceRequests = requests.filter(value=>value==='video.twimg.com').length;
        app.processImageBatch = async (_files,_destination,signal) => {
          window.f.preparationReached = true;
          await new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
        };
      });
      await click('发送至聊天');
      if (!large) {
        await page.waitForFunction(()=>window.f.preparationReached);
        assert.equal(await page.evaluate(async()=>
          (await window.f.vault.listPendingLinkSends(window.f.session,window.f.signal)).length),1,
          'Saved original keeps durable send authorization before encryption');
        await page.evaluate(()=>{window.f.recreate();window.f.app.openVideoDownloads(undefined,true);});
        await page.locator('.link-video-resume').filter({hasText:'已交给聊天发送'}).click();
      }
    }
    if (large) {
      await sheet.getByRole('status').filter({ hasText: '有设备的旧版仅支持 256 MiB 以内的视频；发送此原件前需更新该设备' }).waitFor({ timeout: 240000 });
      assert.equal(await page.evaluate(() => window.f.uploads.size), 0);
      await page.evaluate(() => {
        const get = IDBObjectStore.prototype.get;
        window.f.largeOriginalReads = 0;
        IDBObjectStore.prototype.get = function (...args) {
          if (this.name === 'linkVideoParts') window.f.largeOriginalReads++;
          return get.apply(this, args);
        };
        window.f.restorePartReads = () => { IDBObjectStore.prototype.get = get; };
        window.f.recreate();
      });
      const waiting = page.locator('.link-video-resume[data-phase="waiting"]');
      await expect(waiting).toContainText('256 MiB');
      assert.equal(await waiting.locator('.link-task-progress').evaluate(ring => getComputedStyle(ring).animationName), 'none');
      assert.equal(await page.evaluate(() => window.f.largeOriginalReads), 0, 'Recovered large original stays encrypted while awaiting an upgrade');
      await waiting.click();
      await page.evaluate(() => {
        window.f.restorePartReads();
        for (const member of window.f.session.vault.members) if(member.deviceId!==window.f.session.vault.identity.publicBundle.deviceId) member.capabilities.push('large-video-v1');
      });
      await click('重试');
    }
    await sheet.getByRole('status').filter({ hasText: '已交给聊天发送' }).waitFor({ timeout: large ? 300000 : 18000 });
    const expectedSendCount = role === 'joiner' && !large ? 2 : 1;
    // sendSaved reports each accepted item before runSelected advances. Wait
    // for every selected send and its durable cleanup, rather than treating
    // the first item's status text as completion of the entire batch.
    await expect.poll(() => page.evaluate(async (expected) => {
      const { vault, session, signal } = window.f;
      const [outbox, pendingSends, pendingDownloads] = await Promise.all([
        vault.loadOutbox(session),
        vault.listPendingLinkSends(session, signal),
        vault.listPendingLinkDownloads(session, signal),
      ]);
      return outbox.length === expected && pendingSends.length === 0 && pendingDownloads.length === 0;
    }, expectedSendCount), { timeout: large ? 300000 : 18000 }).toBe(true);
    const sent = await page.evaluate(async () => {
      const { app, vault, session, signal, uploads, essence } = window.f;
      const rows = await vault.listLinkVideos(session, signal),
        outbox = await vault.loadOutbox(session);
      const { decryptFileAttachment } = await import('/src/lib/file-crypto.ts');
      if(outbox.some(item=>item.payload.v!==(item.payload.replyTo ? 2 : 1)||item.payload.videoPreview))throw Error('An older file client must receive the established payload without optional preview metadata');
      // Each selected video owns distinct ciphertext, even when chunk indexes
      // coincide. Verify every complete attachment against its own blob ID.
      for (const item of outbox) {
        const restored = await decryptFileAttachment(item.payload.file, async (id, index) =>
          uploads.get(id)[index].arrayBuffer(),
        );
        if (restored.size !== essence.size) throw Error('Decoded attachment changed size');
        // Compare the entire restored file in bounded portions, including large fixtures.
        for (let offset = 0; offset < essence.size; offset += 2 ** 20) {
          const actual = new Uint8Array(await restored.slice(offset, offset + 2 ** 20).arrayBuffer());
          const original = new Uint8Array(await essence.slice(offset, offset + 2 ** 20).arrayBuffer());
          if (!actual.every((byte, index) => byte === original[index]))
            throw Error('Decoded attachment lost media bytes');
        }
      }
      return {
        count: outbox.length,
        uniqueIds: new Set(outbox.map(item=>item.clientMsgId)).size === outbox.length,
        sameId: outbox.every(item=>rows.some(saved=>saved.id===item.clientMsgId)),
        kind: outbox[0]?.payload.kind,
        losslessSize: outbox.every(item=>item.payload.file.originalSize === essence.size),
        privateUntilAck: rows.every(row=>!row.shared),
        encrypted: uploads.size === outbox.length && (await Promise.all([...uploads.values()].flat().map(async chunk=>!(await chunk.slice(0,64).text()).includes('ftyp')))).every(Boolean),
      };
    });
    assert.deepEqual(sent, {
      count: expectedSendCount,
      uniqueIds: true,
      sameId: true,
      kind: 'file',
      losslessSize: true,
      privateUntilAck: true,
      encrypted: true,
    });
    if (role === 'creator' && !large) {
      await expect.poll(() => page.evaluate(async()=>
        (await window.f.vault.listPendingLinkSends(window.f.session,window.f.signal)).length===0)).toBe(true);
      const recovery = await page.evaluate(async()=>{
        const {vault,session,signal,requests}=window.f;
        return {pending:(await vault.listPendingLinkSends(session,signal)).length,
          sourceRequests:requests.filter(value=>value==='video.twimg.com').length,
          before:window.f.sourceRequests};
      });
      assert.equal(recovery.pending,0,'Accepted send releases its preparation intent');
      assert.equal(recovery.sourceRequests,recovery.before,'Recovery reuses the encrypted local original');
      // Emulate interruption after outbox acceptance but before intent cleanup.
      await page.evaluate(async()=>{
        const {vault,session,signal,uploads}=window.f;
        const [item]=await vault.listLinkVideos(session,signal);
        window.f.recoveredId=item.id;window.f.beforeUploads=uploads.size;
        await vault.setLinkVideoPendingSend(session,item.id,true);
        window.f.recreate();window.f.app.openVideoDownloads(undefined,true);
      });
      await page.locator('.link-video-resume').filter({hasText:'已交给聊天发送'}).click();
      await sheet.getByRole('status').filter({ hasText: '已交给聊天发送' }).waitFor();
      const deduplicated=await page.evaluate(async()=>({
        ids:(await window.f.vault.loadOutbox(window.f.session)).map(item=>item.clientMsgId),
        id:window.f.recoveredId,uploads:window.f.uploads.size,before:window.f.beforeUploads,
      }));
      assert.deepEqual(deduplicated.ids,[deduplicated.id],'Accepted recovery reuses one original message ID');
      assert.equal(deduplicated.uploads,deduplicated.before,'Accepted recovery does not upload again');
      const cancelled=await page.evaluate(async()=>{
        const {app,vault,session,signal}=window.f,[item]=await vault.listLinkVideos(session,signal);
        await vault.setLinkVideoPendingSend(session,item.id,true);
        await app.cancelStagedVideoUpload(item.id);
        const pending=await vault.listPendingLinkSends(session,signal);
        let blocked=false;try{await vault.setLinkVideoPendingSend(session,item.id,true);}catch(error){blocked=error.name==='AbortError';}
        return {pending:pending.length,blocked};
      });
      assert.deepEqual(cancelled,{pending:0,blocked:true},'Cancellation fences automatic preparation recovery');
      await page.evaluate(async()=>{
        const {vault,session}=window.f;
        await vault.withVaultMutation(session,mutation=>vault.confirmLinkVideoShared(session,window.f.recoveredId,mutation));
      });
      await click('返回聊天');
      await page.evaluate(()=>window.f.app.openVideoDownloads());
      await click('我的下载');
      await sheet.getByRole('button',{name:'更多操作'}).click();
      const resend=sheet.locator('.link-video-menu').getByRole('button',{name:'发送至聊天',exact:true});
      await expect(resend).toBeEnabled();
      await page.evaluate(()=>{
        delete window.f.preparationReached;
        window.f.app.processImageBatch=async(_files,_destination,signal)=>{
          window.f.preparationReached=true;
          await new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
        };
      });
      await resend.click();
      await page.waitForFunction(()=>window.f.preparationReached);
      const prepared=await page.evaluate(async()=>{
        const {vault,session,signal}=window.f;
        const [item]=await vault.listLinkVideos(session,signal);
        window.f.resendId=item.sendId;
        await vault.withVaultMutation(session,mutation=>vault.confirmLinkVideoShared(session,window.f.recoveredId,mutation));
        const reopened=await vault.resumeVaultSession(session);
        const [stored]=await vault.listLinkVideos(reopened,signal);
        return {newId:stored.sendId!==window.f.recoveredId,shared:stored.shared,
          pending:(await vault.listPendingLinkSends(reopened,signal)).map(row=>row.sendId),
          sameId:await vault.linkVideoSendId(reopened,stored.id)===stored.sendId};
      });
      assert.equal(prepared.newId,true,'An explicit send after confirmation owns a fresh message ID');
      assert.equal(prepared.shared,true,'Preparing another send never restores the private lock');
      assert.deepEqual(prepared.pending,[await page.evaluate(()=>window.f.resendId)],'A late old ACK cannot retire the new preparation');
      assert.equal(prepared.sameId,true,'Interrupted preparation reuses its current message ID');
      await page.evaluate(()=>{window.f.recreate();window.f.app.openVideoDownloads(undefined,true);});
      await page.locator('.link-video-resume').filter({hasText:'已交给聊天发送'}).click();
      await sheet.getByRole('status').filter({hasText:'已交给聊天发送'}).waitFor();
      const resent=await page.evaluate(async()=>{
        const {vault,session,signal}=window.f;
        const before=(await vault.loadOutbox(session)).map(item=>item.clientMsgId);
        await vault.withVaultMutation(session,mutation=>vault.confirmLinkVideoShared(session,window.f.resendId,mutation));
        await vault.withVaultMutation(session,mutation=>vault.confirmLinkVideoShared(session,window.f.recoveredId,mutation));
        await vault.withVaultMutation(session,mutation=>vault.confirmLinkVideoShared(session,window.f.resendId,mutation));
        const [item]=await vault.listLinkVideos(session,signal);
        return {before,expected:window.f.resendId,confirmed:item.confirmedSendId,
          pending:(await vault.listPendingLinkSends(session,signal)).length,shared:item.shared};
      });
      assert.deepEqual(resent.before,[resent.expected],'The explicit resend persists a new chat message');
      assert.equal(resent.confirmed,resent.expected,'Stale and duplicate ACKs preserve the latest confirmed attempt');
      assert.equal(resent.pending,0);
      assert.equal(resent.shared,true);
    }
    if (role === 'joiner' && !large) {
      assert.equal(await page.evaluate(()=>window.f.queuedNodes.every(node=>node.isConnected&&document.querySelector(`[data-client-msg-id="${node.dataset.clientMsgId}"]`)===node)),true,'Sending retains the queued article nodes');
      const replies = await page.evaluate(async () => {
        const { app, vault, session, queuedNodes } = window.f;
        const outbox = await vault.loadOutbox(session);
        const references = queuedNodes.map(node => outbox.find(item => item.clientMsgId === node.dataset.clientMsgId).payload.replyTo?.clientMsgId ?? null);
        return { references, original: app.messages.get(1).clientMsgId, composer: app.replyTarget?.clientMsgId,
          next: app.messages.get(2).clientMsgId };
      });
      assert.deepEqual(replies.references, [replies.original, null], 'Only the first selected clip uses the reply captured at enqueue');
      assert.equal(replies.composer, replies.next, 'The newer composer reply survives the entire queued batch');
    }
    if (role === 'creator') {
      // A foreground-only fallback detaches when the privacy curtain closes.
      await click('返回聊天');
      await page.evaluate(() => { window.f.gateDownload = true; delete window.f.resumeDownload; });
      await page.locator('#open-chat-tools').click();
      await page.locator('#open-link-video').click();
      await sheet.getByRole('textbox').fill('https://x.com/demo/status/123');
      await sheet.locator('.link-video-choice').waitFor();
      // The first asset is already saved. Test a distinct CDN pathname.
      await page.evaluate(() => {
        const fetch = window.fetch;
        window.fetch = async (input, init) => {
          const r = await fetch(input, init);
          if (!String(input).includes('api.fxtwitter.com')) return r;
          const json = await r.json();
          json.tweet.media.videos[0].url = 'https://video.twimg.com/test/another.mp4';
          return Response.json(json);
        };
      });
      await sheet.getByRole('textbox').fill('https://x.com/demo/status/123?s=46');
      await click('仅下载');
      await page.waitForFunction(() => Boolean(window.f.resumeDownload));
      await click('收起');
      await sheet.waitFor({ state:'detached' });
      await page.evaluate(() => window.f.app.showPrivacyCurtain());
      assert.equal(await page.locator('.link-video-banner').count(), 0);
      assert.equal(await page.evaluate(() => Boolean(window.f.app.videoDownloads)), false);
      assert.equal(await page.evaluate(async () => (await window.f.vault.listLinkVideos(window.f.session, window.f.signal)).length), 1);
      if(!large){
        const legacy=await page.evaluate(async()=>{
          const {vault,session,source}=window.f,signal=new AbortController().signal;
          const id=crypto.randomUUID(),first=crypto.randomUUID();
          const sendIds=[id,...Array.from({length:98},()=>crypto.randomUUID()),first];
          await vault.storeLinkVideo(session,{id,key:'legacy-resend',name:'legacy.mp4',size:source.size,
            created:Date.now(),duration:2,shared:true,sendId:first,sendIds,pendingSend:true},source,signal);
          const before=(await vault.listPendingLinkSends(session,signal)).some(item=>item.id===id);
          const second=await vault.linkVideoSendId(session,id);
          await vault.cancelOutboxItem(session,second);
          let blocked=false;
          try{await vault.setLinkVideoPendingSend(session,id,true);}catch(error){blocked=error.name==='AbortError';}
          const third=await vault.linkVideoSendId(session,id);
          await vault.withVaultMutation(session,mutation=>vault.confirmLinkVideoShared(session,second,mutation));
          const item=(await vault.listLinkVideos(session,signal)).find(row=>row.id===id);
          return {before,rotated:second!==first,blocked,freshAfterCancel:third!==second,
            shared:item.shared,pending:item.pendingSend,confirmedOriginal:item.confirmedSendId===first,
            bounded:item.sendIds.length===100&&item.sendIds.includes(third)};
        });
        assert.equal(legacy.before,false,'Legacy shared pending rows are already confirmed');
        assert.equal(legacy.rotated,true);
        assert.equal(legacy.blocked,true);
        assert.equal(legacy.freshAfterCancel,true);
        assert.equal(legacy.shared,true);
        assert.equal(legacy.pending,true,'A cancelled older ACK does not retire the latest attempt');
        assert.equal(legacy.confirmedOriginal,true);
        assert.equal(legacy.bounded,true,'Repeated explicit sends keep bounded ACK lookup history');
      }
    }
    if (role === 'creator' && !large) {
      const recovery = await page.evaluate(async () => {
        const { vault, session, signal } = window.f;
        const bytes = new Uint8Array(2 * 1024 ** 2 + 1);
        bytes[0] = 4; bytes[1024 ** 2] = 7; bytes[bytes.length - 1] = 9;
        const source = new Blob([bytes]);
        const meta = () => ({ id: crypto.randomUUID(), key: crypto.randomUUID(), name: 'fixture.mp4',
          size: source.size, created: Date.now(), duration: 2 });
        const persisted = await vault.storeLinkVideo(session, meta(), source, signal);
        const open = indexedDB.open.bind(indexedDB);
        let opens = 0, restored;
        indexedDB.open = (...args) => { opens++; return open(...args); };
        try { restored = new Uint8Array(await (await vault.readLinkVideo(session, persisted.id, signal)).arrayBuffer()); }
        finally { indexedDB.open = open; }
        const interrupted = meta();
        const marker = (session.vault.localDataScope ?? session.vault.roomId) + ':pending:' + interrupted.id;
        const slice = source.slice.bind(source);
        source.slice = (...args) => {
          const chunk = slice(...args), read = chunk.arrayBuffer.bind(chunk);
          chunk.arrayBuffer = async () => {
            await new Promise((resolve, reject) => {
              const r = open('quiet-room');
              r.onsuccess = () => {
                const tx = r.result.transaction('linkVideoParts', 'readwrite');
                tx.objectStore('linkVideoParts').delete(marker);
                tx.oncomplete = () => { r.result.close(); resolve(); };
                tx.onabort = () => { r.result.close(); reject(tx.error); };
              };
              r.onerror = () => reject(r.error);
            });
            return read();
          };
          return chunk;
        };
        let failed = false;
        try { await vault.storeLinkVideo(session, interrupted, source, signal); } catch { failed = true; }
        const collision = meta(), decrypt = crypto.subtle.decrypt.bind(crypto.subtle);
        let pause, resume;
        const paused = new Promise(resolve => { pause = resolve; });
        const wait = new Promise(resolve => { resume = resolve; });
        Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
        const competing = new Blob([new Uint8Array(bytes.length).fill(3)]);
        let firstRead = true, sameIdSafe = false;
        try {
          crypto.subtle.decrypt = async (...args) => {
            if (firstRead && new TextDecoder().decode(args[0].additionalData).includes('linkVideos')) {
              firstRead = false;
              pause();
              await wait;
            }
            return decrypt(...args);
          };
          // The second importer has already read the list before the first publishes.
          const delayed = vault.storeLinkVideo(session, collision, competing, signal);
          await paused;
          try { await vault.storeLinkVideo(session, collision, new Blob([bytes]), signal); }
          finally { resume(); }
          await delayed;
          const preserved = new Uint8Array(await (await vault.readLinkVideo(session, collision.id, signal)).arrayBuffer());
          sameIdSafe = preserved.length === bytes.length && preserved.every((v,i) => v === bytes[i]);
        } finally {
          resume();
          crypto.subtle.decrypt = decrypt;
          delete navigator.locks;
        }
        // An old runner may have left a stale marker next to a published video.
        const scope = session.vault.localDataScope ?? session.vault.roomId;
        const oldMarker = scope + ':pending:' + collision.id;
        const staleMarkerRemoved = await new Promise((resolve, reject) => {
          const r = open('quiet-room');
          r.onsuccess = async () => {
            const db = r.result;
            try {
              await new Promise((done, fail) => {
                const tx = db.transaction('linkVideoParts', 'readwrite');
                tx.objectStore('linkVideoParts').put({ id: oldMarker, roomId: scope });
                tx.oncomplete = done; tx.onabort = () => fail(tx.error);
              });
              await vault.storeLinkVideo(session, collision, new Blob([bytes]), signal);
              const read = db.transaction('linkVideoParts').objectStore('linkVideoParts').getKey(oldMarker);
              read.onsuccess = () => { db.close(); resolve(read.result === undefined); };
              read.onerror = () => { db.close(); reject(read.error); };
            } catch (cause) { db.close(); reject(cause); }
          };
          r.onerror = () => reject(r.error);
        });
        const afterSweep = await vault.readLinkVideo(session, collision.id, signal);
        sameIdSafe = sameIdSafe && staleMarkerRemoved && afterSweep.size === bytes.length;
        let missingLease = false;
        try { await vault.confirmLinkVideoShared(session, persisted.id); } catch { missingLease = true; }
        const items = await vault.listLinkVideos(session, signal);
        return { opens, equal: restored.length === bytes.length && restored.every((v, i) => v === bytes[i]),
          failed, unpublished: !items.some(item => item.id === interrupted.id), missingLease, sameIdSafe };
      });
      assert.deepEqual(recovery, { opens: 1, equal: true, failed: true, unpublished: true, missingLease: true, sameIdSafe: true });
    }
    await page.evaluate(() => window.f.app.runtimeAbort.abort());
    await sheet.waitFor({ state: 'detached' });
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    'X video: both roles, direct import, encrypted local storage, explicit sharing, MP4 compaction and encrypted file outbox passed.',
  );
} finally {
  await browser?.close();
  await server.close();
}
