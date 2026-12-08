import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { createAixServer } from './index.mjs';
import { createYouTubeExtractor, createYouTubeProvider } from './youtube-api.mjs';

const videoId = 'TestVideo01';
const token = 'test-youtube-gateway-token-0000000000000';
const publicOrigin = 'https://aix.shui.click';
const format = {
  url: 'https://r1---sn-test.googlevideo.com/videoplayback?test=live',
  format_id: '18', ext: 'mp4', protocol: 'https', vcodec: 'avc1.42001E', acodec: 'mp4a.40.2',
  width: 640, height: 360, tbr: 700, filesize: 10,
  http_headers: { 'User-Agent': 'fixture-client', Cookie: 'discard', Authorization: 'discard' },
};
const metadata = {
  id: videoId, extractor_key: 'Youtube', availability: 'public', title: 'A fixture', channel: 'Example',
  description: 'First line\nSecond line', duration: 10, formats: [format],
};

it('passes the private proxy configuration through the extractor environment', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'aix-youtube-extractor-'));
  try {
    const binary = join(directory, 'fixture-extractor');
    await writeFile(binary, '#!/usr/bin/env node\nprocess.stdout.write(JSON.stringify({ args: process.argv.slice(2), proxy: process.env.https_proxy }));\n',
      { mode: 0o700 });
    const proxy = 'http://test-user:test-pass@127.0.0.1:10809/';
    const extract = createYouTubeExtractor({ binary, proxy });
    const result = await extract(videoId, new AbortController().signal);
    expect(result.proxy).toBe(proxy);
    expect(result.args).not.toContain(proxy);
    expect(result.args).not.toContain('--proxy');
    expect(result.args).toContain('--skip-download');
    expect(result.args.at(-1)).toBe(`https://www.youtube.com/watch?v=${videoId}`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it('caches only the preview and resolves a fresh constrained MP4 on playback', async () => {
  let now = 0;
  const extract = vi.fn(async () => ({ ...metadata, formats: [
    { ...format, format_id: '22', url: 'https://googlevideo.com.example/videoplayback', tbr: 1900 },
    { ...format, format_id: '137', acodec: 'none', tbr: 2200 },
    { ...format, format_id: '140', has_drm: 'maybe', tbr: 2200 },
    format,
  ] }));
  const fetchResource = vi.fn(async () => new Response(null, { status: 404 }));
  const provider = createYouTubeProvider({ extract, fetch: fetchResource, now: () => now });
  const signal = new AbortController().signal;
  const preview = { title: 'A fixture', channel: 'Example', description: metadata.description, durationMs: 10_000, playable: true };
  expect(await provider.preview(videoId, signal)).toEqual(preview);
  expect(await provider.preview(videoId, signal)).toEqual(preview);
  expect(extract).toHaveBeenCalledTimes(1);
  expect(fetchResource).toHaveBeenCalledWith(new URL(`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`), expect.anything());
  expect(await provider.playback(videoId, signal)).toMatchObject({
    url: new URL(format.url), formatId: '18', headers: { 'User-Agent': 'fixture-client' },
  });
  expect(extract).toHaveBeenCalledTimes(2);
  now = 120_000;
  await provider.preview(videoId, signal);
  expect(extract).toHaveBeenCalledTimes(3);
  extract.mockResolvedValueOnce({ ...metadata, availability: 'unlisted' });
  await expect(provider.playback(videoId, signal)).rejects.toThrow('VIDEO_UNAVAILABLE');
  extract.mockResolvedValueOnce({ ...metadata, formats: [{ ...format, filesize: 20 }] });
  await expect(provider.playback(videoId, signal, { formatId: '18', size: 10 })).rejects.toThrow('VIDEO_UNAVAILABLE');
});

it('authenticates tickets, refreshes stale URLs, and streams partial bytes until the client disconnects', async () => {
  let expired = true;
  const extract = vi.fn(async () => ({ ...metadata, formats: [{
    ...format, url: format.url + (expired ? '&expired=1' : ''),
  }] }));
  const fetchResource = vi.fn(async (url, { signal, headers, redirect }) => {
    expect(url.hostname).toBe('r1---sn-test.googlevideo.com');
    expect(redirect).toBe('error');
    expect(headers).toEqual({ 'User-Agent': 'fixture-client', Accept: 'video/mp4', 'Accept-Encoding': 'identity', Range: 'bytes=2-9' });
    if (url.searchParams.has('expired')) {
      expired = false;
      return new Response(null, { status: 403 });
    }
    return new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(Buffer.from('23'));
        signal.addEventListener('abort', () => controller.error(signal.reason), { once: true });
      },
    }), { status: 206, headers: {
      'Content-Type': 'video/mp4', 'Content-Range': 'bytes 2-9/10', 'Content-Length': '8',
    } });
  });
  const server = createAixServer({ gatewayToken: token, publicOrigin, youtubeExtract: extract, fetch: fetchResource });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const local = `http://127.0.0.1:${server.address().port}`;
  const lookup = (body, auth = token) => fetch(local + '/v1/youtube/videos/lookup', {
    method: 'POST', headers: { Authorization: `Bearer ${auth}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  try {
    const body = { action: 'playback', videoId };
    expect((await lookup(body, 'invalid')).status).toBe(401);
    expect((await lookup({ ...body, url: format.url })).status).toBe(400);
    expect(extract).not.toHaveBeenCalled();
    const { url } = await (await lookup(body)).json();
    expect(url).toMatch(/^https:\/\/aix\.shui\.click\/v1\/youtube\/media\/[A-Za-z0-9_-]{43}$/);
    const ticket = new URL(url).pathname;
    expect((await fetch(local + ticket.replace('/youtube/', '/x/'))).status).toBe(410);
    const client = new AbortController();
    const media = await fetch(local + ticket, { signal: client.signal, headers: { Range: 'bytes=2-9' } });
    expect(media.status).toBe(206);
    expect(media.headers.get('content-range')).toBe('bytes 2-9/10');
    expect(media.headers.get('cache-control')).toBe('no-store');
    expect(Buffer.from((await media.body.getReader().read()).value).toString()).toBe('23');
    expect(extract).toHaveBeenCalledTimes(2);
    const aborted = once(fetchResource.mock.calls.at(-1)[1].signal, 'abort');
    client.abort();
    await aborted;
  } finally {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  }
});

it.skipIf(process.platform === 'win32')('terminates the extractor and its helper on cancellation', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'aix-youtube-process-'));
  const pidfile = join(directory, 'helper.pid');
  const binary = join(directory, 'fixture-extractor');
  const controller = new AbortController();
  let helperPid;
  try {
    await writeFile(binary, `#!/usr/bin/env node
const { spawn } = require('node:child_process');
const { writeFileSync } = require('node:fs');
const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
writeFileSync(${JSON.stringify(pidfile)}, String(child.pid));
setInterval(() => {}, 1000);
`, { mode: 0o700 });
    const done = createYouTubeExtractor({ binary })(videoId, controller.signal);
    const cancelled = expect(done).rejects.toMatchObject({ name: 'AbortError' });
    await vi.waitFor(async () => {
      const pid = Number(await readFile(pidfile, 'utf8'));
      expect(Number.isSafeInteger(pid) && pid > 0).toBe(true);
      helperPid = pid;
    });
    controller.abort();
    await cancelled;
    await vi.waitFor(() => {
      try { process.kill(helperPid, 0); } catch (error) {
        if (error.code !== 'ESRCH') throw error;
        helperPid = undefined;
        return;
      }
      throw new Error('Extractor helper is still alive');
    });
  } finally {
    controller.abort();
    if (helperPid) { try { process.kill(helperPid, 'SIGKILL'); } catch {} }
    await rm(directory, { recursive: true, force: true });
  }
});

it.skipIf(process.platform === 'win32')('settles startup errors, output limits and inherited output after leader exit', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'aix-youtube-exit-'));
  const binary = join(directory, 'fixture-extractor');
  const extract = createYouTubeExtractor({ binary });
  const signal = new AbortController().signal;
  const script = source => writeFile(binary, '#!/usr/bin/env node\n' + source, { mode: 0o700 });
  try {
    await expect(extract(videoId, AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' });
    await expect(extract(videoId, signal)).rejects.toMatchObject({ code: 'ENOENT' });
    await script('process.exit(9);');
    await expect(extract(videoId, signal)).rejects.toMatchObject({ status: 502, message: 'UPSTREAM_RESPONSE' });
    await script("process.stdout.write('a'.repeat(4 * 1024 * 1024 + 1));");
    await expect(extract(videoId, signal)).rejects.toMatchObject({ status: 502, message: 'UPSTREAM_RESPONSE' });
    await script(`
      const { spawn } = require('node:child_process');
      const helper = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 15000)'], { stdio: ['ignore', 1, 'ignore'] });
      helper.unref();
      process.stdout.write('{"id":"fixture"}');
    `);
    await expect(extract(videoId, signal)).resolves.toEqual({ id: 'fixture' });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it.skipIf(process.platform === 'win32')('settles cancellation when the group signal is refused', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'aix-youtube-denied-'));
  const pidfile = join(directory, 'ready');
  const binary = join(directory, 'fixture-extractor');
  const controller = new AbortController();
  const kill = process.kill.bind(process);
  let leader, denied, attempts = 0;
  try {
    await writeFile(binary, `#!/usr/bin/env node
require('node:fs').writeFileSync(${JSON.stringify(pidfile)}, String(process.pid));
setTimeout(() => {}, 15000);`, { mode: 0o700 });
    const done = createYouTubeExtractor({ binary })(videoId, controller.signal);
    const cancelled = expect(done).rejects.toMatchObject({ name: 'AbortError' });
    await vi.waitFor(async () => {
      const pid = Number(await readFile(pidfile, 'utf8'));
      expect(Number.isSafeInteger(pid) && pid > 0).toBe(true);
      leader = pid;
    });
    denied = vi.spyOn(process, 'kill').mockImplementation((pid, signal) => {
      if (pid !== -leader) return kill(pid, signal);
      attempts++;
      throw Object.assign(new Error('fixture: group signal refused'), { code: 'EPERM' });
    });
    controller.abort();
    await cancelled;
    await vi.waitFor(() => expect(() => kill(leader, 0)).toThrow(expect.objectContaining({ code: 'ESRCH' })));
    expect(attempts).toBe(1);
  } finally {
    denied?.mockRestore();
    controller.abort();
    await rm(directory, { recursive: true, force: true });
  }
});

it('shares one ticket refresh and keeps another range alive when its peer leaves', async () => {
  const refresh = Promise.withResolvers();
  const extract = vi.fn().mockResolvedValueOnce(metadata).mockImplementation(async (_id, signal) => {
    await refresh.promise;
    signal.throwIfAborted();
    return { ...metadata, formats: [{ ...format, url: format.url + '&fresh=1' }] };
  });
  const fetchResource = vi.fn(async url => url.searchParams.has('fresh')
    ? new Response('0123456789', { headers: { 'Content-Type': 'video/mp4', 'Content-Length': '10' } })
    : new Response(null, { status: 403 }));
  const server = createAixServer({ gatewayToken: token, publicOrigin, youtubeExtract: extract, fetch: fetchResource });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const result = await fetch(base + '/v1/youtube/videos/lookup', { method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'playback', videoId }) });
    const url = base + new URL((await result.json()).url).pathname;
    const first = new AbortController();
    const canceled = fetch(url, { signal: first.signal }).catch(error => error.name);
    const retained = fetch(url);
    await vi.waitFor(() => expect(fetchResource).toHaveBeenCalledTimes(2));
    first.abort();
    expect(await canceled).toBe('AbortError');
    refresh.resolve();
    expect(await (await retained).text()).toBe('0123456789');
    expect(extract).toHaveBeenCalledTimes(2);
  } finally {
    refresh.resolve();
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  }
});
