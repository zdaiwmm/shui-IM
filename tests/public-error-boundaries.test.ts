import { mkdtemp, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import { startServer } from '../server/index.mjs';

it('exposes registered business codes and redacts unregistered failures at each transport boundary', async () => {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'qr-public-errors-'));
  const app = await startServer({ host: '127.0.0.1', port: 0, quiet: true, dataDir });
  const root = 'http://127.0.0.1:' + app.port;
  const room = crypto.randomUUID();
  const failure = () => { throw new Error('fixture storage detail'); };
  let ws: WebSocket | undefined;
  try {
    vi.spyOn(app.store, 'healthCheck').mockImplementation(failure);
    vi.spyOn(app.store.browserAccess, 'mail').mockImplementation(failure);
    vi.spyOn(app.store.browserAccess, 'list').mockImplementation(failure);
    vi.spyOn(app.store, 'authenticatedDevice').mockImplementation(failure);
    for (const [pathname, status] of [
      ['/api/health', 500],
      ['/api/browser-access/' + 'a'.repeat(43), 400],
      ['/api/rooms/' + room + '/browser-access', 409],
    ] as const) {
      const result = await fetch(root + pathname);
      expect(result.status).toBe(status);
      const body = await result.json();
      expect(body.code).toBe('INTERNAL_ERROR');
      expect(JSON.stringify(body)).not.toContain('fixture storage detail');
    }
    ws = new WebSocket(root.replace('http:', 'ws:') + '/ws');
    await once(ws, 'open');
    const reply = once(ws, 'message');
    ws.send(JSON.stringify({ type: 'auth', deviceId: crypto.randomUUID(), roomId: room }));
    const [frame] = await reply;
    expect(JSON.parse(frame.toString())).toMatchObject({ type: 'error', code: 'INTERNAL_ERROR' });
    expect(frame.toString()).not.toContain('fixture storage detail');
    vi.mocked(app.store.browserAccess.mail).mockImplementation(() => { throw new Error('ACCESS_EXPIRED'); });
    const known = await fetch(root + '/api/browser-access/' + 'a'.repeat(43));
    expect(known.status).toBe(410);
    expect((await known.json()).code).toBe('ACCESS_EXPIRED');
  } finally {
    ws?.terminate();
    vi.restoreAllMocks();
    await app.close();
    await rm(dataDir, { recursive: true, force: true });
  }
});
