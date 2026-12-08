import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';

async function worker(fetchResponse: (input: any) => Promise<Response>, cached?: Response, cacheKeys: string[] = []) {
  const handlers = new Map<string, (event: any) => void>();
  const stored = new Map<string, Response>();
  if (cached) stored.set('/', cached);
  const waiting: Promise<unknown>[] = [];
  const posted: unknown[] = [];
  const deleted: string[] = [];
  const notifications: unknown[] = [];
  vm.runInNewContext(await readFile(new URL('../public/sw.js', import.meta.url), 'utf8'), {
    self: { registration: { showNotification: async (title: string, options: unknown) => { notifications.push({ title, options }); } }, location: { origin: 'https://ai.shui.click' }, addEventListener: (type: string, handler: any) => handlers.set(type, handler), skipWaiting() {}, clients: { claim: async () => {}, matchAll: async () => [{ postMessage: (message: unknown) => posted.push(message) }] } },
    URL, Response, fetch: fetchResponse,
    // Background transport has its own behavioral coverage; this harness owns
    // only the existing offline-shell and notification listeners.
    importScripts: (url: string) => { expect(url).toBe('/cipher-transfers.js?v=__QUIET_ROOM_RELEASE_ID__'); },
    caches: {
      match: async (key: any) => stored.get(key.url ?? key)?.clone(),
      open: async () => ({ match: async (key: string) => stored.get(key)?.clone(), put: async (key: any, response: Response) => { stored.set(key.url ?? key, response); } }),
      keys: async () => cacheKeys,
      delete: async (key: string) => { deleted.push(key); return true; },
    },
  });
  const load = async (pathname = '/', mode = 'navigate') => {
    let response!: Promise<Response>;
    handlers.get('fetch')!({ request: { url: 'https://ai.shui.click' + pathname, method: 'GET', mode }, respondWith: (value: Promise<Response>) => { response = value; }, waitUntil: (value: Promise<unknown>) => waiting.push(value) });
    const result = await response;
    await Promise.all(waiting.splice(0));
    return result;
  };
  const install = async () => {
    handlers.get('install')!({ waitUntil: (value: Promise<unknown>) => waiting.push(value) });
    await Promise.all(waiting.splice(0));
  };
  const activate = async () => {
    handlers.get('activate')!({ waitUntil: (value: Promise<unknown>) => waiting.push(value) });
    await Promise.all(waiting.splice(0));
  };
  const push = async () => { handlers.get('push')!({ waitUntil: (value: Promise<unknown>) => waiting.push(value) }); await Promise.all(waiting.splice(0)); };
  return { navigate: load, load, install, activate, push, notifications, stored, posted, deleted };
}

const shell = () => new Response('<html>working offline shell</html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

describe('offline shell response validation', () => {
  it('rejects HTML, redirects and 404s for asset requests and caches the successful retry', async () => {
    const script = () => new Response('export default 1', { headers: { 'Content-Type': 'text/javascript' } });
    const redirected = script();
    Object.defineProperty(redirected, 'redirected', { value: true });
    const responses = [shell(), redirected, new Response(null, { status: 404 }), script()];
    const app = await worker(async () => responses.shift()!);
    const path = '/assets/deferred.js';
    for (let index = 0; index < 3; index++) {
      await app.load(path, 'cors');
      expect(app.stored.size).toBe(0);
    }
    expect(await (await app.load(path, 'cors')).text()).toBe('export default 1');
    expect(await (await app.load(path, 'cors')).text()).toBe('export default 1');
    expect(app.stored.size).toBe(1);
    expect(await app.load(path, 'navigate')).toBeUndefined();
  });

  it('validates all install responses before populating the release cache', async () => {
    let wrongType = true;
    const app = await worker(async path => path === '/' || (wrongType && path === '/icon.svg')
      ? shell() : new Response('asset'));
    await expect(app.install()).rejects.toThrow('Invalid offline shell response');
    expect(app.stored.size).toBe(0);
    wrongType = false;
    await app.install();
    expect(app.stored.has('/')).toBe(true);
    expect(await app.stored.get('/icon.svg')!.text()).toBe('asset');
  });

  it('removes legacy bundled expression caches on upgrade', async () => {
    const app = await worker(async () => shell(), undefined, ['quiet-room-starter-media-v1']);
    await app.activate();
    expect(app.deleted).toEqual(['quiet-room-starter-media-v1']);
  });
  it('announces the activated release to every open window', async () => {
    const app = await worker(async () => shell());
    await app.activate();
    expect(app.posted).toEqual([{ type: 'quiet-room-release-ready', releaseId: '__QUIET_ROOM_RELEASE_ID__' }]);
  });

  it('retains the last good shell through a temporary 503 and later network failure', async () => {
    let offline = false;
    const app = await worker(async () => {
      if (offline) throw new Error('offline');
      return new Response('upstream unavailable', { status: 503, headers: { 'Content-Type': 'text/html' } });
    }, shell());
    expect(await (await app.navigate()).text()).toContain('working offline shell');
    offline = true;
    expect(await (await app.navigate()).text()).toContain('working offline shell');
    expect(await app.stored.get('/')!.text()).toContain('working offline shell');
  });

  it('does not cache a successful non-HTML proxy response', async () => {
    const app = await worker(async () => new Response('{"ok":true}', { headers: { 'Content-Type': 'application/json' } }), shell());
    expect(await (await app.navigate()).text()).toContain('working offline shell');
  });

  it('updates a successful HTML shell within the worker event lifetime', async () => {
    const app = await worker(async () => new Response('<html>new version</html>', { headers: { 'Content-Type': 'text/html' } }), shell());
    expect(await (await app.navigate()).text()).toContain('new version');
    expect(await app.stored.get('/')!.text()).toContain('new version');
  });

  it('returns the actual error when no shell exists and a network error offline', async () => {
    const online = await worker(async () => new Response('unavailable', { status: 503 }));
    expect((await online.navigate()).status).toBe(503);
    expect(online.stored.size).toBe(0);
    const offline = await worker(async () => { throw new Error('offline'); });
    expect((await offline.navigate()).type).toBe('error');
  });
});


describe('generic notifications and durable device opt-out', () => {
  it('preserves opt-out through worker upgrades and suppresses queued wakes', async () => {
    const app = await worker(async () => shell(), undefined, ['quiet-room-old', 'quiet-room-notification-policy-v1']);
    app.stored.set('/__quiet-room-notification-policy', new Response('off'));
    await app.activate();
    expect(app.deleted).toEqual(['quiet-room-old']);
    await app.push(); expect(app.notifications).toEqual([]);
    app.stored.set('/__quiet-room-notification-policy', new Response('on'));
    await app.push();
    expect(app.notifications).toEqual([{ title: 'Chamber', options: { body: '有一条新消息，解锁后查看。', icon: '/icon.svg', badge: '/icon.svg', tag: 'quiet-room-wake', renotify: false, silent: false, data: { url: '/' } } }]);
  });
  it('retains generic wakes for existing subscribers until settings are migrated', async () => {
    const app = await worker(async () => shell()); await app.push(); expect(app.notifications).toHaveLength(1);
  });
  it('reads saved device copy after activation without chat data and respects opt-out', async () => {
    const app = await worker(async () => shell(), undefined, ['quiet-room-notification-policy-v1']);
    app.stored.set('/__quiet-room-notification-copy', new Response(JSON.stringify({ v: 1, title: '本机提醒', body: '稍后查看' })));
    await app.activate(); await app.push();
    expect(app.deleted).toEqual([]);
    expect(app.notifications).toEqual([expect.objectContaining({ title: '本机提醒', options: expect.objectContaining({ body: '稍后查看' }) })]);
    app.stored.set('/__quiet-room-notification-policy', new Response('off'));
    await app.push(); expect(app.notifications).toHaveLength(1);
  });
  it('falls back on corrupt copy and applies the same grapheme limits as the editor', async () => {
    for (const raw of ['{', '{"v":2}', JSON.stringify({ v: 1, title: 'x'.repeat(25), body: 'x' }), JSON.stringify({ v: 1, title: 'x', body: '\u0000' })]) {
      const app = await worker(async () => shell()); app.stored.set('/__quiet-room-notification-copy', new Response(raw));
      await app.push(); expect(app.notifications[0]).toMatchObject({ title: 'Chamber', options: { body: '有一条新消息，解锁后查看。' } });
    }
    const app = await worker(async () => shell());
    app.stored.set('/__quiet-room-notification-copy', new Response(JSON.stringify({ v: 1, title: '👨‍👩‍👧‍👦'.repeat(24), body: '  ' })));
    await app.push(); expect(app.notifications[0]).toMatchObject({ title: '👨‍👩‍👧‍👦'.repeat(24), options: { body: '有一条新消息，解锁后查看。' } });
  });
});
