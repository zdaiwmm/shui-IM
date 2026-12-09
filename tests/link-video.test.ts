import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  compactMp4, verifyMp4, resolveClips, directBlob, postId,
  compareLinkVideoRecoveryOrder, readLinkVideoForSend, LinkVideoWaitingForUpgrade,
} from '../src/lib/link-video';
import { MAX_IMAGE_BYTES } from '../src/lib/message-payload';

const signal = new AbortController().signal;
afterEach(() => vi.unstubAllGlobals());
function atom(tag: string, value: number) {
  return new Uint8Array([0, 0, 0, 9, ...[...tag].map((c) => c.charCodeAt(0)), value]);
}
describe('local link video', () => {
  it('restores the relative position across source, saved and legacy records', () => {
    const batch = { batchId: 'batch-a', batchCreatedAt: 100 };
    const records = [
      { id: 'second', created: 500, ...batch, orderIndex: 1 },
      { id: 'oldest', created: 95 },
      { id: 'following', created: 80, batchId: 'batch-z', batchCreatedAt: 100, orderIndex: 0 },
      { id: 'third', created: 100, ...batch, orderIndex: 2 },
      { id: 'legacy-b', created: 150 },
      { id: 'first', created: 105, ...batch, orderIndex: 0 },
      { id: 'legacy-a', created: 150 },
    ];
    const expected = ['oldest', 'first', 'second', 'third', 'following', 'legacy-a', 'legacy-b'];
    expect(records.toSorted(compareLinkVideoRecoveryOrder).map(record => record.id)).toEqual(expected);
    expect(records.toReversed().sort(compareLinkVideoRecoveryOrder).map(record => record.id)).toEqual(expected);
  });
  it('waits before reading an incompatible large original and prepares it exactly once after an upgrade', async () => {
    const media = new File([atom('ftyp', 1), atom('moov', 2), atom('mdat', 3)], 'local.mp4', { type: 'video/mp4' });
    const read = vi.fn(async () => new File([media, atom('free', 0)], media.name, { type: media.type }));
    const size = MAX_IMAGE_BYTES + 1;
    await expect(readLinkVideoForSend(size, () => false, signal, read)).rejects.toBeInstanceOf(LinkVideoWaitingForUpgrade);
    expect(read).not.toHaveBeenCalled();
    const packed = await readLinkVideoForSend(size, () => true, signal, read);
    expect(await packed.arrayBuffer()).toEqual(await media.arrayBuffer());
    expect(read).toHaveBeenCalledTimes(1);
  });
  it('accepts the exact legacy limit and propagates cancellation and unreadable originals without retrying', async () => {
    const unreadable = new DOMException('fixture read failure', 'NotReadableError');
    const read = vi.fn(async (): Promise<File> => { throw unreadable; });
    await expect(readLinkVideoForSend(MAX_IMAGE_BYTES, () => false, signal, read)).rejects.toBe(unreadable);
    const controller = new AbortController();
    controller.abort();
    await expect(readLinkVideoForSend(MAX_IMAGE_BYTES, () => false, controller.signal, read)).rejects.toMatchObject({name:'AbortError'});
    expect(read).toHaveBeenCalledTimes(1);
  });
  it('takes only a public status ID and drops share parameters', () => {
    expect(postId('https://x.com/demo/status/123?a=private&s=46')).toBe('123');
    for (const s of [
      'https://x.com.example/demo/status/1',
      'https://a@x.com/demo/status/1',
      'http://x.com/demo/status/1',
      'https://x.com:8443/demo/status/1',
      'https://x.com/demo',
    ])
      expect(postId(s)).toBeUndefined();
  });
  it('accepts X media only, including quoted media, and never follows redirects', async () => {
    const mock = vi.fn(async () =>
      Response.json({
        code: 200,
        tweet: {
          id: '123',
          media: { videos: [{ url: 'https://evil.example/a.mp4' }] },
          quote: {
            media: {
              videos: [
                { url: 'https://video.twimg.com/a.mp4', thumbnail_url: 'https://other.example/cover.jpg' },
              ],
            },
          },
        },
      }),
    );
    vi.stubGlobal('fetch', mock);
    const clips = await resolveClips('https://x.com/demo/status/123?s=46', signal);
    expect(mock).toHaveBeenCalledWith(
      'https://api.fxtwitter.com/status/123',
      expect.objectContaining({ credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' }),
    );
    expect(clips).toHaveLength(1);
    expect(clips[0].cover).toBeUndefined();
  });
  it('rejects oversize and short bodies before storage', async () => {
    vi.stubGlobal('fetch', () => new Response('abc', { headers: { 'content-length': '5' } }));
    await expect(directBlob('https://video.twimg.com/x', signal, 3)).rejects.toThrow();
    await expect(directBlob('https://video.twimg.com/x', signal, 8)).rejects.toThrow();
  });
  it('preserves offsets and samples and reuses already compact files', async () => {
    const original = new File([atom('ftyp', 1), atom('free', 0), atom('moov', 2), atom('mdat', 3)], 'a.mp4', {
      type: 'video/mp4',
    });
    expect(await compactMp4(original, signal)).toBe(original);
    const result = await compactMp4(
      new File([original, atom('skip', 0), atom('free', 0)], original.name, { type: original.type }),
      signal,
    );
    expect(await result.arrayBuffer()).toEqual(await original.arrayBuffer());
    await expect(verifyMp4(original.slice(0, -1), signal)).rejects.toThrow();
    await expect(verifyMp4(original.slice(0, 9), signal)).rejects.toThrow();
  });
});
