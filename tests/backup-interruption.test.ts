import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { link, lstat, mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { withBackupLock } from '../server/backup-lock.mjs';
import { reportInterruptedBackups } from '../server/backup-partials.mjs';

const roots: string[] = [];
async function fixture() {
  const root = await mkdtemp(path.join(tmpdir(), 'qr-interrupted-'));
  roots.push(root);
  return root;
}
afterEach(async () => { for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true }); });

it.skipIf(process.platform !== 'darwin')('keeps older mkdir holders exclusive; a killed current holder can be replaced', async () => {
  const root = await fixture();
  const legacy = path.join(root, '.backup.lock');
  await mkdir(legacy);
  await expect(withBackupLock(root, () => 1)).rejects.toThrow('BACKUP_BUSY');
  await rm(legacy, { recursive: true });
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    import { withBackupLock } from './server/backup-lock.mjs';
    await withBackupLock(process.argv[1], () => {
      process.stdout.write('ready');
      return new Promise(() => setInterval(() => {}, 1000));
    });
  `, root], { stdio: ['ignore', 'pipe', 'ignore'] });
  const exit = once(child, 'exit');
  try {
    await Promise.race([once(child.stdout, 'data'), exit.then(() => { throw Error('holder exited early'); })]);
    await expect(mkdir(legacy)).rejects.toMatchObject({ code: 'EEXIST' });
    await expect(withBackupLock(root, () => 1)).rejects.toThrow('BACKUP_BUSY');
  } finally { child.kill('SIGKILL'); await exit; }
  await expect(withBackupLock(root, () => 1)).resolves.toBe(1);
});

it('reports allocated blocks once for partials and leaves entries and symlink targets untouched', async () => {
  const root = await fixture();
  const a = path.join(root, `.mac-${crypto.randomUUID()}.partial`);
  const b = path.join(root, `.quiet-room-2026-01-01T00-00-00-000Z.partial-${crypto.randomUUID()}`);
  await mkdir(a); await mkdir(b);
  const file = path.join(a, 'chunk');
  await writeFile(file, Buffer.alloc(16384, 1));
  await link(file, path.join(b, 'reuse'));
  const final = path.join(root, 'quiet-room-2026-01-01');
  await mkdir(final);
  await writeFile(path.join(final, 'excluded'), Buffer.alloc(1048576, 1));
  const pointer = path.join(a, 'pointer');
  await symlink(final, pointer);
  const sizes = await Promise.all([a, b, file, pointer].map(n => lstat(n)));
  const entries = await readdir(root);
  const log: string[] = [];
  await reportInterruptedBackups(root, line => log.push(line));
  expect(log.map(line => JSON.parse(line))).toEqual([{ event: 'backup_partials_present', count: 2,
    allocatedBytes: sizes.reduce((sum, s) => sum + s.blocks * 512, 0) }]);
  expect(await readdir(root)).toEqual(entries);
  expect((await stat(path.join(final, 'excluded'))).size).toBe(1048576);
});

it('preserves the previous destination when the streaming attempt fails', async () => {
  const root = await fixture();
  const previous = { lastVerifiedAt: new Date().toISOString(), snapshotCreatedAt: new Date(Date.now() - 60000).toISOString(),
    destination: 'mac-pull', lastAttemptSucceeded: true };
  const state = path.join(root, '.backup-state.json');
  await writeFile(state, JSON.stringify(previous));
  const env = { ...process.env, BACKUP_MODE: 'mac-pull', BACKUP_DIR: root, DATA_DIR: path.join(root, 'missing') };
  const result = spawnSync(process.execPath, ['scripts/backup-stream.mjs'], { env });
  expect(result.status).toBe(1);
  expect(JSON.parse(await readFile(state, 'utf8'))).toMatchObject({ ...previous, lastAttemptSucceeded: false });
  const health = spawnSync(process.execPath, ['scripts/backup-health.mjs'], { env, encoding: 'utf8' });
  expect(health.status).toBe(1);
  expect(JSON.parse(health.stdout)).toMatchObject({ healthy: false, code: 'BACKUP_LAST_ATTEMPT_FAILED' });
});
