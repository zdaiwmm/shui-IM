import { afterEach, expect, it, vi } from 'vitest';
import { recoverDatabaseRead } from '../src/lib/database-recovery';

afterEach(() => vi.unstubAllGlobals());

function foreground(onDelay = () => {}) {
  const delays: number[] = [];
  const document = { hidden: false };
  vi.stubGlobal('document', document);
  vi.stubGlobal('window', {
    setTimeout(callback: () => void, delay: number) { delays.push(delay); onDelay(); callback(); },
  });
  return { document, delays };
}

it('retries transient connection loss twice and preserves the last failure', async () => {
  const { delays } = foreground();
  const error = new DOMException('Connection to Indexed Database server lost', 'UnknownError');
  const operation = vi.fn().mockRejectedValue(error);
  await expect(recoverDatabaseRead(operation)).rejects.toBe(error);
  expect(operation).toHaveBeenCalledTimes(3);
  expect(delays).toEqual([100, 250]);
});

it('does not retry a newer database version or replay after the page is hidden', async () => {
  const state = foreground(() => { state.document.hidden = true; });
  const version = new DOMException('A newer database exists', 'VersionError');
  const incompatible = vi.fn().mockRejectedValue(version);
  await expect(recoverDatabaseRead(incompatible)).rejects.toBe(version);
  expect(incompatible).toHaveBeenCalledTimes(1);
  const closed = new DOMException('Database connection is closed', 'InvalidStateError');
  const sleeping = vi.fn().mockRejectedValue(closed);
  await expect(recoverDatabaseRead(sleeping)).rejects.toBe(closed);
  expect(sleeping).toHaveBeenCalledTimes(1);
  expect(state.delays).toEqual([100]);
});

it('returns the recovered result after the second scheduled retry', async () => {
  const { delays } = foreground();
  const read = vi.fn()
    .mockRejectedValueOnce(new DOMException('Connection to indexed database server lost', 'UnknownError'))
    .mockRejectedValueOnce(new DOMException('connection is closed', 'InvalidStateError'))
    .mockResolvedValueOnce('ready');
  await expect(recoverDatabaseRead(read)).resolves.toBe('ready');
  expect(delays).toEqual([100, 250]);
});
