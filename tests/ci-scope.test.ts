import { afterEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
// @ts-expect-error Operational Node script has no TS declarations.
import { determineScope, parseChangedPaths, requireVerification, runFocusedJourneys, verifiedBaseline } from '../scripts/ci-scope.mjs';

const directories: string[] = [];
afterEach(() => { for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true }); });
function repository() {
  const cwd = mkdtempSync(path.join(tmpdir(), 'quiet-room-ci-scope-'));
  directories.push(cwd);
  const git = (args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  git(['init', '-b', 'main']);
  git(['config', 'user.name', 'CI test']);
  git(['config', 'user.email', 'ci-test@example.invalid']);
  const write = (file: string, content: string) => { mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true }); writeFileSync(path.join(cwd, file), content); };
  const commit = () => { git(['add', '.']); git(['commit', '-qm', 'Synthetic CI fixture']); return git(['rev-parse', 'HEAD']).trim(); };
  write('RELEASING.md', '# Release\n');
  write('docs/context/status.md', '# Status\n');
  write('src/example.ts', 'export const example = 1;\n');
  const before = commit();
  const scope = (after: string, changes = {}) => determineScope({
    eventName: 'push', event: { before, after, ref: 'refs/heads/main', ...changes }, runGit: git,
  });
  return { cwd, git, write, commit, before, scope };
}

describe('CI documentation scope', () => {
  it('uses only a verified main push range and a strict documentation allowlist', () => {
    const repo = repository();
    repo.write('docs/context/status.md', '# Updated status\n');
    const after = repo.commit();
    expect(repo.scope(after).mode).toBe('docs');
    for (const change of [{ before: '0'.repeat(40) }, { before: 'f'.repeat(40) }, { after: 'f'.repeat(40) },
      { ref: 'refs/heads/feature' }, { forced: true }, { deleted: true }]) expect(repo.scope(after, change).mode).toBe('full');
  });

  it('falls back to full verification for empty changes, unavailable events and manual runs', () => {
    const repo = repository();
    expect(repo.scope(repo.before).mode).toBe('full');
    for (const eventName of ['workflow_dispatch', 'merge_group', 'schedule', 'unknown', undefined]) {
      expect(determineScope({ eventName, event: {}, runGit: repo.git }).mode).toBe('full');
    }
    expect(determineScope({ eventName: 'push', event: null, runGit: repo.git }).mode).toBe('full');
    expect(determineScope({ eventName: 'pull_request', event: {}, runGit: repo.git }).mode).toBe('full');
  });

  it('never treats product/security documents, new context paths or configuration as light changes', () => {
    const repo = repository();
    for (const file of ['SECURITY.md', 'PRODUCT.md', 'README.md', 'docs/context/new.md', '.github/workflows/unknown.yml', 'scripts/example.mjs']) {
      repo.write(file, '# Fixture\n');
      expect(repo.scope(repo.commit()).mode).toBe('full');
    }
  });

  it('includes deleted code and both sides of renamed files', () => {
    const removed = repository();
    rmSync(path.join(removed.cwd, 'src/example.ts'));
    expect(removed.scope(removed.commit()).mode).toBe('full');
    const renamed = repository();
    renameSync(path.join(renamed.cwd, 'src/example.ts'), path.join(renamed.cwd, 'docs/context/maintenance.md'));
    const after = renamed.commit();
    const changes = renamed.git(['diff', '--name-status', '-z', '--find-renames', `${renamed.before}..${after}`]);
    expect(parseChangedPaths(changes)).toContain('src/example.ts');
    expect(renamed.scope(after).mode).toBe('full');
  });

  it('selects delivery only for its complete allowlist and preserves full verification for mixed changes', () => {
    const repo = repository();
    repo.write('scripts/cloud-publish.mjs', 'export const example = 1;\n');
    repo.write('tests/cloud-publish.test.ts', '// fixture\n');
    expect(repo.scope(repo.commit()).mode).toBe('delivery');
    repo.write('src/example.ts', 'export const example = 2;\n');
    expect(repo.scope(repo.commit()).mode).toBe('full');
    for (const file of ['package.json', 'package-lock.json', 'deploy/server/quiet-room-deploy', 'server/index.mjs', 'public/sw.js']) {
      const isolated = repository();
      isolated.write('scripts/cloud-publish.mjs', '// fixture\n');
      isolated.write(file, '// fixture\n');
      expect(isolated.scope(isolated.commit()).mode).toBe('full');
    }
  });

  it('requires full application verification for a CI workflow-only change', () => {
    const repo = repository();
    repo.write('.github/workflows/ci.yml','name: Synthetic checks\n');
    const head=repo.commit();
    const scope=determineScope({eventName:'pull_request',event:{pull_request:{base:{ref:'main',sha:repo.before},head:{sha:head}}},
      runGit:repo.git});
    expect(scope.mode).toBe('full');
    expect(repo.scope(head).mode).toBe('full');
  });

  it('keeps new requirement READMEs lightweight while checking their changed paths and preserving contract/code coverage', () => {
    const file = 'docs/requirements/2026-10-15-publish-fix/README.md';
    const repo = repository();
    repo.write(file, '# Requirement record\n');
    const docs = repo.scope(repo.commit());
    expect(docs.mode).toBe('docs');
    expect(docs.documents).toContain(file);
    repo.write('scripts/cloud-publish.mjs', '// tool fix\n');
    expect(repo.scope(repo.commit()).mode).toBe('delivery');
    repo.write('docs/requirements/2026-10-15-publish-fix/storage-contract.md', '# Security contract\n');
    expect(repo.scope(repo.commit()).mode).toBe('full');
  });

  it('does not hide removed runtime source behind a delivery rename', () => {
    const repo = repository();
    mkdirSync(path.join(repo.cwd, 'scripts'));
    renameSync(path.join(repo.cwd, 'src/example.ts'), path.join(repo.cwd, 'scripts/cloud-publish.mjs'));
    expect(repo.scope(repo.commit()).mode).toBe('full');
  });
  it.each(['scripts/ci-image-cache.mjs', 'scripts/delivery-evidence.mjs'])('keeps reviewed delivery tooling scoped while mixed runtime changes remain full: %s', file => {
    const repo = repository();
    repo.write(file, '// delivery fixture\n');
    expect(repo.scope(repo.commit()).mode).toBe('delivery');
    repo.write('SECURITY.md', '# Security boundary\n');
    expect(repo.scope(repo.commit()).mode).toBe('full');
  });

  it('recognizes allowlisted deletions while leaving broken inbound links to documentation checks', () => {
    const repo = repository();
    rmSync(path.join(repo.cwd, 'docs/context/status.md'));
    expect(repo.scope(repo.commit()).mode).toBe('docs');
  });

  it('compares the whole PR against its merge base rather than only the last commit', () => {
    const repo = repository();
    repo.git(['checkout', '-qb', 'feature']);
    repo.write('src/example.ts', 'export const example = 2;\n');
    repo.commit();
    repo.write('docs/context/status.md', '# Last commit is only documentation\n');
    const proposed = repo.commit();
    const event = { pull_request: { base: { sha: repo.before }, head: { sha: proposed } } };
    expect(determineScope({ eventName: 'pull_request', event, runGit: repo.git }).mode).toBe('full');
  });

  it('handles normal GitHub PR merge checkouts and rejects a checkout missing the proposed head', () => {
    const repo = repository();
    repo.git(['checkout', '-qb', 'feature']);
    repo.write('docs/context/status.md', '# PR note\n');
    const proposed = repo.commit();
    repo.git(['checkout', '-q', 'main']);
    repo.write('src/example.ts', 'export const example = 3;\n');
    const base = repo.commit();
    const event = { pull_request: { base: { sha: base }, head: { sha: proposed } } };
    expect(determineScope({ eventName: 'pull_request', event, runGit: repo.git }).mode).toBe('full');
    repo.git(['merge', '--no-ff', '-qm', 'Synthetic merge', 'feature']);
    expect(determineScope({ eventName: 'pull_request', event, runGit: repo.git }).mode).toBe('docs');
  });

  it('does not infer success from corrupt, unknown or truncated diff output', () => {
    for (const output of ['', 'M\0RELEASING.md', 'M\0', 'T\0RELEASING.md\0', 'R100\0old\0', 'X\0RELEASING.md\0']) {
      expect(() => parseChangedPaths(output)).toThrow();
    }
    expect(parseChangedPaths('R100\0src/old.ts\0RELEASING.md\0D\0src/deleted.ts\0')).toEqual(['src/old.ts', 'RELEASING.md', 'src/deleted.ts']);
    expect(parseChangedPaths('M\0src/name\nwith-newline.ts\0')).toEqual(['src/name\nwith-newline.ts']);
    for (const output of ['M\0../RELEASING.md\0', 'M\0/RELEASING.md\0']) expect(() => parseChangedPaths(output)).toThrow();
  });

  it('falls back to full when any Git comparison fails or documentation changes file type', () => {
    const sha = 'a'.repeat(40);
    const event = { before: 'b'.repeat(40), after: sha, ref: 'refs/heads/main' };
    const valid = (args: string[]) => args[0] === 'rev-parse' ? `${sha}\n` : args[0] === 'diff' ? 'M\0RELEASING.md\0' : args[0] === 'ls-tree' ? `100644 blob ${sha}\tRELEASING.md\0` : '';
    for (const failing of ['rev-parse', 'merge-base', 'diff', 'ls-tree']) {
      const runGit = (args: string[]) => { if (args[0] === failing) throw new Error('Synthetic unavailable history'); return valid(args); };
      expect(determineScope({ eventName: 'push', event, runGit }).mode).toBe('full');
    }
    const runGit = (args: string[]) => args[0] === 'ls-tree' ? `120000 blob ${sha}\tRELEASING.md\0` : valid(args);
    expect(determineScope({ eventName: 'push', event, runGit }).mode).toBe('full');
  });
});

function results(mode = 'full'): Record<string, { result: string; outputs?: { mode: string } }> {
  return {
    scope: { result: 'success', outputs: { mode } }, docs: { result: 'success' }, secret_scan: { result: 'success' },
    ...Object.fromEntries(['build', 'browser', 'calls', 'audit', 'image'].map(name => [name, { result: mode === 'full' ? 'success' : 'skipped' }])),
  };
}

describe('CI verification summaries', () => {
  it('accepts complete full coverage and the expected documentation-only job shape', () => {
    expect(requireVerification(results())).toBe('full');
    expect(requireVerification(results(), 'full')).toBe('full');
    expect(requireVerification(results('docs'))).toBe('docs');
    expect(() => requireVerification(results('docs'), 'full')).toThrow();
    const scoped = { ...results('delivery'), delivery: { result: 'success' } };
    expect(requireVerification(scoped)).toBe('delivery');
    expect(() => requireVerification(scoped, 'full')).toThrow();
  });

  it('rejects every missing, failed, cancelled or unexpectedly skipped required job', () => {
    for (const gate of ['verify', 'full']) {
      const required = ['scope', 'docs', 'secret_scan', 'build', 'browser', 'calls', 'audit', 'image'];
      for (const name of required) {
        for (const result of ['failure', 'cancelled', 'skipped', 'unknown']) {
          const needs = results(); needs[name].result = result;
          expect(() => requireVerification(needs, gate)).toThrow();
        }
        const needs = results(); delete needs[name];
        expect(() => requireVerification(needs, gate)).toThrow();
      }
    }
  });

  it('requires documentation and credential checks even when application jobs are intentionally skipped', () => {
    for (const name of ['scope', 'docs', 'secret_scan']) {
      for (const result of ['failure', 'cancelled', 'skipped']) {
        const needs = results('docs'); needs[name].result = result;
        expect(() => requireVerification(needs)).toThrow();
      }
    }
    for (const name of ['build', 'browser', 'calls', 'audit', 'image']) {
      for (const result of ['success', 'failure', 'cancelled']) {
        const needs = results('docs'); needs[name].result = result;
        expect(() => requireVerification(needs)).toThrow();
      }
      const needs = results('docs'); delete needs[name];
      expect(() => requireVerification(needs)).toThrow();
    }
  });

  it('fails closed for absent/failed delivery tests or unexpected application job results', () => {
    const base = { ...results('delivery'), delivery: { result: 'success' } };
    for (const result of ['failure', 'cancelled', 'skipped']) {
      expect(() => requireVerification({ ...base, delivery: { result } })).toThrow();
    }
    const missing = { ...base }; delete missing.delivery;
    expect(() => requireVerification(missing)).toThrow();
    expect(() => requireVerification({ ...base, browser: { result: 'success' } })).toThrow();
  });

  it('rejects missing or unknown scope and invalid summary formats', () => {
    for (const needs of [undefined, null, [], {}, results('unknown')]) expect(() => requireVerification(needs)).toThrow();
    expect(() => requireVerification(results(), 'unknown')).toThrow();
  });
});

describe('risk-matched application CI', () => {
  const record = 'docs/requirements/2026-11-04-fixture/README.md';
  it('requires explicit matching scope on the complete PR, merge group and main range', () => {
    const repo = repository();
    repo.write('src/lib/emoji-catalog.ts', 'export const group = 1;');
    repo.write('release.json', '{}');
    repo.write(record, '回归专项：emoji');
    const head = repo.commit();
    const events = [
      ['pull_request', { pull_request: { base: { sha: repo.before }, head: { sha: head } } }],
      ['merge_group', { merge_group: { base_ref: 'refs/heads/main', base_sha: repo.before, head_sha: head } }],
      ['push', { ref: 'refs/heads/main', before: repo.before, after: head }],
    ];
    for (const [eventName, event] of events) {
      expect(determineScope({ eventName, event, runGit: repo.git, checkBaseline: () => 'full-run' })).toMatchObject({ mode: 'focused', profile: 'emoji' });
    }
    const [eventName, event] = events[2]!;
    const evaluate = (after: string, checkBaseline = () => 'full-run') => determineScope({ eventName,
      event: { ...Object(event), after }, runGit: repo.git, checkBaseline }).mode;
    expect(evaluate(head, () => { throw new Error('missing baseline'); })).toBe('full');
    repo.write(record, '回归专项：keyboard');
    expect(evaluate(repo.commit())).toBe('full');
    repo.write(record, '回归专项：emoji');
    repo.write('server/auth.mjs', 'export {};');
    expect(evaluate(repo.commit())).toBe('full');
  });

  it('crosses only plain operational documents to find the exact full baseline', () => {
    const repo = repository();
    repo.write('server/auth.mjs', 'export {};');
    const app = repo.commit();
    repo.write(record, 'Documentation only');
    const docs = repo.commit();
    const proof = (_run: unknown, sha: string, options: unknown) => {
      expect(sha).toBe(app); expect(options).toEqual({ requireFull: true }); return 'full-run';
    };
    expect(verifiedBaseline(docs, repo.git, proof)).toBe('full-run');
  });

  it('requires build, packaged images, audit and affected browser journeys for a focused result', () => {
    const needs = { ...results('focused'), scope: { result: 'success', outputs: { mode: 'focused', profile: 'keyboard' } },
      build: { result: 'success' }, audit: { result: 'success' }, image: { result: 'success' }, focused: { result: 'success' } };
    expect(requireVerification(needs, 'focused')).toBe('focused');
    expect(() => requireVerification(needs, 'full')).toThrow();
    for (const name of ['build', 'audit', 'image', 'focused', 'secret_scan']) {
      expect(() => requireVerification({ ...needs, [name]: { result: 'skipped' } }, 'focused')).toThrow();
    }
    expect(() => requireVerification(results('docs'), 'focused')).toThrow();
  });
});

describe('frequently changed presentation profiles', () => {
  const record = 'docs/requirements/2026-11-04-fixture/README.md';
  function candidate(repo: ReturnType<typeof repository>, base: string, head: string) {
    // All three event fixtures inspect one immutable checkout. Reuse identical
    // Git reads within this comparison, and discard them before the next commit.
    const reads = new Map<string, string>();
    const runGit = (args: string[]) => {
      const key = JSON.stringify(args);
      if (!reads.has(key)) reads.set(key, repo.git(args));
      return reads.get(key)!;
    };
    const events = [
      { eventName: 'pull_request', event: { pull_request: { base: { sha: base }, head: { sha: head } } } },
      { eventName: 'merge_group', event: { merge_group: { base_ref: 'refs/heads/main', base_sha: base, head_sha: head } } },
      { eventName: 'push', event: { ref: 'refs/heads/main', before: base, after: head } },
    ];
    return events.map(event => determineScope({ ...event, runGit, checkBaseline: () => 'successful-full-run' }));
  }

  it.each([
    ['chat-render', 'src/lib/chat-composer-render.ts', 'tests/chat-render.test.ts', 'src/app.ts'],
    ['media-status', 'src/lib/media-capsule.ts', 'tests/media-upload.e2e.mjs', 'src/lib/media-upload-view.ts'],
    ['message-date', 'src/lib/message-date.ts', 'tests/message-timeline.e2e.mjs', 'src/lib/message-timeline.ts'],
  ])('limits %s to its presentation module and owned browser test', (profile, module, test, excluded) => {
    const repo = repository();
    repo.write(record, '回归专项：' + profile);
    repo.write(module, 'export {};');
    repo.write(test, '// fixture');
    expect(candidate(repo, repo.before, repo.commit()).every(result => result.mode === 'focused' && result.profile === profile)).toBe(true);
    repo.write(excluded, 'export {};');
    expect(candidate(repo, repo.before, repo.commit()).every(result => result.mode === 'full')).toBe(true);
  });

  it('requires one explicitly selected suite for a shared day-rendering module', () => {
    const repo = repository();
    repo.write('src/lib/chat-timeline-days.ts', 'export {};');
    for (const profile of ['message-date', 'chat-render']) {
      repo.write(record, '回归专项：' + profile);
      expect(candidate(repo, repo.before, repo.commit()).every(result => result.profile === profile)).toBe(true);
    }
    repo.write('docs/requirements/2026-11-04-other/README.md', '回归专项：message-date');
    expect(candidate(repo, repo.before, repo.commit()).every(result => result.mode === 'full')).toBe(true);
  });

  it('checks changed translation values on both revisions, including nested reviewed catalogs', () => {
    const repo = repository();
    const catalog = { '用户反馈': 'Feedback', '恢复码': 'Recovery code' };
    const translated = 'src/locales/en.json';
    const reviewed = 'src/locales/reviewed.json';
    const writeJSON = (file: string, data: unknown) => repo.write(file, JSON.stringify(data));
    writeJSON(translated, catalog);
    writeJSON(reviewed, { en: catalog });
    const base = repo.commit();
    repo.write(record, '回归专项：feedback-copy');
    const edited = { ...catalog, '用户反馈': 'Send feedback' };
    writeJSON(translated, edited);
    writeJSON(reviewed, { en: edited });
    expect(candidate(repo, base, repo.commit()).every(result => result.profile === 'feedback-copy')).toBe(true);
    for (const invalid of [{ en: { ...edited, '恢复码': 'Changed' } }, { en: { '用户反馈': 'Only' } }, { en: { ...edited, extra: 'New' } }, { en: [] }, {}]) {
      writeJSON(reviewed, invalid);
      expect(candidate(repo, base, repo.commit()).every(result => result.mode === 'full')).toBe(true);
    }
    writeJSON(reviewed, { en: edited });
    writeJSON(translated, { ...edited, '恢复码': 'Changed' });
    expect(candidate(repo, base, repo.commit()).every(result => result.mode === 'full')).toBe(true);
    writeJSON(translated, edited);
    repo.write('src/locales/source.json', '[]');
    expect(candidate(repo, base, repo.commit()).every(result => result.mode === 'full')).toBe(true);
  });

  it('runs registered journeys and release-update, and stops immediately on a failed journey', () => {
    for (const profile of ['emoji', 'keyboard', 'feedback-copy', 'media-status', 'message-date', 'chat-render']) {
      const paths: string[] = [];
      runFocusedJourneys(profile, (_node: string, [file]: string[]) => paths.push(file));
      expect(paths.length).toBeGreaterThan(1);
      expect(paths.at(-1)).toBe('tests/release-update.e2e.mjs');
    }
    const calls: string[] = [];
    expect(() => runFocusedJourneys('media-status', (_node: string, [file]: string[]) => {
      calls.push(file); throw new Error('fixture failed');
    })).toThrow('fixture failed');
    expect(calls).toEqual(['tests/media-upload.e2e.mjs']);
    expect(() => runFocusedJourneys('constructor')).toThrow();
  });
});
