import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// CI runs with the Alpine runtime base. Locally use the exact built image.
const image = process.env.QR_ROLLBACK_TEST_IMAGE || (process.env.GITHUB_ACTIONS === 'true' ? 'node:24-alpine' : '');
describe.skipIf(!image)('cold rollback with the Alpine runtime tools', () => {
  it.each([
    ['archive', 'could-not-preserve-failed-cutover-data'],
    ['verify', 'could-not-preserve-failed-cutover-data'],
    ['residue', 'could-not-restore-predeploy-backup'],
    ['extract', 'could-not-restore-predeploy-backup'],
  ])('keeps traffic gated and the old release stopped on %s failure', async (mode, reason) => {
    const root = await mkdtemp(path.join(tmpdir(), 'qr-rollback-archive-'));
    try {
      const backup = path.join(root, 'backup');
      const data = path.join(root, 'data');
      await Promise.all([mkdir(backup), mkdir(data)]);
      await writeFile(path.join(root, 'old-database'), 'predeploy fixture');
      expect(spawnSync('tar', ['-czf', path.join(backup, 'pre.tar.gz'), '-C', root, 'old-database']).status).toBe(0);
      if (mode !== 'extract') await writeFile(path.join(data, '.old-wal'), 'failed cutover fixture');
      await writeFile(path.join(root, 'maintenance'), '');
      await writeFile(path.join(root, 'old.yaml'), '');

      const run = spawnSync('bash', ['tests/deploy-rollback-archive.sh'], { encoding: 'utf8', timeout: 120_000,
        env: { ...process.env, MODE: mode, FIXTURE: root, TEST_IMAGE: image } });
      expect(run.status, run.stderr).toBe(70);
      expect(run.stderr).toContain('reason=' + reason);
      await expect(readFile(path.join(root, 'maintenance'))).resolves.toBeDefined();
      await expect(readFile(path.join(root, 'start-attempt'))).rejects.toMatchObject({ code: 'ENOENT' });
      if (mode === 'archive' || mode === 'verify') {
        await expect(readFile(path.join(root, 'restore-attempt'))).rejects.toMatchObject({ code: 'ENOENT' });
        expect(await readFile(path.join(data, '.old-wal'), 'utf8')).toBe('failed cutover fixture');
        if (mode === 'archive') expect(run.stderr).toMatch(/read-only file system/i);
        else expect(run.stderr).toContain('failed gzip\/tar verification');
      } else {
        await expect(readFile(path.join(root, 'restore-attempt'))).resolves.toBeDefined();
        await expect(readFile(path.join(data, 'old-database'))).rejects.toMatchObject({ code: 'ENOENT' });
        if (mode === 'residue') expect(run.stderr).toMatch(/resource busy/i);
        else expect(run.stderr).toMatch(/old-database.*read-only file system/i);
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }, 150_000);
});
