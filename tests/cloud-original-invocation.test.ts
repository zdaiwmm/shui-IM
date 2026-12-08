import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error Operational script.
import { inspectOriginalResult, recoverOriginal } from '../scripts/cloud-original-invocation.mjs';
// @ts-expect-error Operational script.
import { production } from '../scripts/cloud-publish.mjs';

const sha = 'a'.repeat(40), previous = 'b'.repeat(40), tool = 'c'.repeat(40), short = sha.slice(0, 12);
const uuid = '104b7f8f-f62d-4207-8592-93d84c8706be';
const repo = 'zdaiwmm/shui-IM', repoInfo = { full_name: repo };
const manifest = { version: 1, sha, platform: 'linux/amd64', imageId: 'sha256:' + 'd'.repeat(64), runId: 101, attempt: 1, archiveSha256: 'e'.repeat(64), archiveBytes: 100 };
const label = 'deploy-' + short, frame = 'QR_' + label + '_' + uuid;
const original = { id: 't-deploy', label, sha, previousSha: previous, manifest };
const stamp = '20261208T070809Z';
const deploy = `DEPLOY_OK sha=${sha} release=/opt/quiet-room/git-releases/${stamp}-${short} backup=/opt/quiet-room/backups/predeploy/data-${stamp}-${short}.tar.gz`;
const stream = `STREAM_VERIFIED sha=${sha} image=${manifest.imageId}`;
const prefix = frame + ' BEGIN\n', end = '\n' + frame + ' END';
const body = deploy + '\nDEPLOY_TIMING phase=total result=success duration_ms=103000\n' + stream + '\n';
const base = { InvokeId: 't-deploy', InstanceId: production.instance, InvokeUser: 'admin', InvocationStatus: 'Success', ExitCode: 0, Output: prefix + body + end };
const inspect = (changes = {}) => inspectOriginalResult({ InvocationResult: { ...base, ...changes } }, original);
const directories: string[] = [];
afterEach(() => { for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true }); });

function fixture() {
  const RUNNER_TEMP = mkdtempSync(path.join(tmpdir(), 'qr-recover-test-'));
  directories.push(RUNNER_TEMP);
  const env = { RUNNER_TEMP, APPROVED_SHA: sha, ORIGINAL_PUBLISH_RUN: '102', PUBLISH_MODE: 'readback', GITHUB_ACTIONS: 'true',
    GITHUB_RUN_ID: '103', GITHUB_RUN_ATTEMPT: '1', GITHUB_REPOSITORY: repo, GITHUB_REF: 'refs/heads/main', GITHUB_EVENT_NAME: 'workflow_dispatch',
    SAS_REGION_ID: production.region, SAS_INSTANCE_ID: production.instance };
  const publish = { id: 102, run_attempt: 1, head_sha: tool, repository: repoInfo, head_repository: repoInfo, head_branch: 'main',
    path: '.github/workflows/publish.yml', event: 'workflow_dispatch', status: 'completed', conclusion: 'failure', display_title: `Publish ${sha} (${uuid})` };
  const receipt = { version: 1, sha, previousSha: previous, workflowRun: '102', workflowSha: tool, manifest: { ...manifest },
    status: 'submitting-' + label, invocations: [{ label: 'preflight', id: 't-preflight', status: 'success' },
      { label: 'ticket-recipient', id: 't-recipient', status: 'success' }, { label, id: 't-deploy', status: 'submitted' }] };
  const artifact = { id: 201, name: 'quiet-room-cloud-receipt-102-1', workflow_run: { id: 102, head_sha: tool }, expired: false, size_in_bytes: 1024 };
  const ci = { id: 101, run_attempt: 1, head_sha: sha, head_branch: 'main', repository: repoInfo, path: '.github/workflows/ci.yml', event: 'push', status: 'completed', conclusion: 'success' };
  const run = vi.fn((program: string, args: string[]) => {
    if (program === 'aliyun') {
      expect(args.slice(0, 2)).toEqual(['swas-open', 'DescribeInvocationResult']);
      expect(args[args.indexOf('--InstanceId') + 1]).toBe(production.instance);
      expect(args[args.indexOf('--InvokeId') + 1]).toBe('t-deploy');
      return JSON.stringify({ InvocationResult: base });
    }
    expect(program).toBe('gh');
    if (args[0] === 'run') {
      expect(args.slice(0, -1)).toEqual(['run', 'download', '102', '--repo', repo, '--name', artifact.name, '--dir']);
      writeFileSync(path.join(args.at(-1)!, 'quiet-room-cloud-receipt.json'), JSON.stringify(receipt));
      return '';
    }
    const route = args[1].replace('repos/' + repo + '/', '');
    if (route === 'actions/runs/102') return JSON.stringify(publish);
    if (route === 'actions/runs/102/artifacts?per_page=100') return JSON.stringify({ total_count: 1, artifacts: [artifact] });
    if (route === 'actions/runs/101/attempts/1') return JSON.stringify(ci);
    if (route === 'compare/' + previous + '...' + sha) return JSON.stringify({ status: 'ahead', merge_base_commit: { sha: previous } });
    throw new Error('Unexpected GitHub route');
  });
  return { env, publish, receipt, artifact, ci, run };
}

describe('read-only original production invocation lookup', () => {
  it('verifies the exact failed publish artifact and CI attempt before one fixed provider read', () => {
    const { env, run } = fixture();
    expect(recoverOriginal(env, run)).toMatchObject({ ...original, status: 'ORIGINAL_DEPLOY_OK', originalWorkflowRun: '102', originalWorkflowAttempt: 1,
      originalWorkflowSha: tool, originalWorkflowConclusion: 'failure', receiptArtifactId: 201, releaseStamp: stamp });
    expect(run.mock.calls.filter(([program]) => program === 'aliyun')).toHaveLength(1);
  });
  it('rejects wrong mode, attempt, release identity, stage, artifact, CI, manifest and previous SHA before the cloud request', () => {
    const mutations: Array<(f: ReturnType<typeof fixture>) => void> = [
      f => { f.env.PUBLISH_MODE = 'deploy'; }, f => { f.publish.run_attempt = 2; }, f => { f.publish.path = '.github/workflows/ci.yml'; },
      f => { f.publish.display_title = 'wrong sha'; }, f => { f.receipt.workflowSha = sha; }, f => { f.receipt.workflowRun = '999'; },
      f => { f.receipt.invocations[2].label = 'postflight'; }, f => { f.receipt.invocations[2].id = 't-recipient'; },
      f => { f.receipt.invocations[2].id = '--raw'; }, f => { f.receipt.status = 'PREFLIGHT_OK'; }, f => { f.artifact.expired = true; },
      f => { f.receipt.previousSha = sha; }, f => { f.receipt.manifest.archiveSha256 = ''; }, f => { f.ci.head_sha = tool; },
    ];
    for (const mutate of mutations) {
      const f = fixture(); mutate(f);
      expect(() => recoverOriginal(f.env, f.run)).toThrow();
      expect(f.run.mock.calls.some(([program]) => program === 'aliyun')).toBe(false);
    }
  });
  it('binds the original id, instance and admin even for failures or pending invocations', () => {
    for (const change of [{ InvokeId: 't-other' }, { InstanceId: 'other' }, { InvokeUser: 'root' }]) {
      expect(() => inspect({ ...change, InvocationStatus: 'Running' })).toThrow('identity mismatch');
    }
    for (const state of ['Pending', 'Running', 'Stopping']) {
      expect(inspect({ InvocationStatus: state, Output: '' }).status).toBe('ORIGINAL_DEPLOY_IN_PROGRESS');
    }
  });
  it('accepts either complete encoding and rejects missing, truncated, oversized and mixed frames', () => {
    expect(inspect({ Output: Buffer.from(base.Output + '\n').toString('base64') }).status).toBe('ORIGINAL_DEPLOY_OK');
    for (const Output of [body + end, prefix + body, prefix + body + end.replace(uuid, uuid.replace('1', '2')),
      'a'.repeat(24000), prefix + body + prefix + end, Buffer.from(base.Output).toString('base64') + '!', '']) {
      expect(inspect({ Output }).status).toBe('ORIGINAL_DEPLOY_OUTPUT_INCOMPLETE');
    }
  });
  it('requires unique ordered exact helper and stream receipts, matching image, paths and backup stamp', () => {
    for (const content of [stream + '\n' + deploy, body + stream, deploy + '\n' + body, body.replace(manifest.imageId, 'another'),
      body.replace('data-' + stamp, 'data-20250101T000000Z'), body.replace('backup=/opt', 'backup=/other'),
      body.replace('sha=' + sha, 'sha=' + previous), body + 'unexpected output']) {
      expect(inspect({ Output: prefix + content + end }).status).toBe('ORIGINAL_DEPLOY_RECEIPT_MISMATCH');
    }
  });
  it('reports only allowlisted partial diagnostics and exit code for failures', () => {
    const Output = prefix + 'secret fixture material\nDEPLOY_TIMING phase=cold-backup result=failure duration_ms=500\nSERVER_STREAM_BLOCKED type=HTTPError\n';
    const evidence = inspect({ InvocationStatus: 'Failed', ExitCode: 7, Output: Buffer.from(Output).toString('base64'), ErrorInfo: 'secret fixture material' });
    expect(evidence).toEqual({ status: 'ORIGINAL_DEPLOY_FAILED', outputFrame: 'partial', cloudStatus: 'Failed', exitCode: 7, streamError: 'HTTPError', lastHelperPhase: { name: 'cold-backup', result: 'failure' } });
    expect(inspect({ InvocationStatus: 'Timeout', ExitCode: null, Output: '' }).status).toBe('ORIGINAL_DEPLOY_FAILED');
    expect(inspect({ InvokeRecordStatus: 'Failed' }).status).toBe('ORIGINAL_DEPLOY_STATUS_MISMATCH');
    expect(inspect({ ExitCode: 1 }).status).toBe('ORIGINAL_DEPLOY_FAILED');
  });
  it('retains bound identifiers safely when the provider query itself is unavailable', () => {
    const { env, run } = fixture();
    const evidence = recoverOriginal(env, (program: string, args: string[]) => {
      if (program === 'aliyun') throw new Error('arbitrary provider output');
      return run(program, args);
    });
    expect(evidence).toMatchObject({ ...original, originalWorkflowRun: '102', status: 'ORIGINAL_INVOCATION_LOOKUP_UNAVAILABLE' });
    expect(JSON.stringify(evidence)).not.toContain('arbitrary');
  });
  it('disables ordinary readback probes when the original publish run is supplied', () => {
    const workflow = readFileSync('.github/workflows/release-sites.yml', 'utf8');
    expect(workflow).toContain("inputs.mode == 'readback' && inputs.original_publish_run != ''");
    expect(workflow).toContain("inputs.mode != 'doctor' && inputs.original_publish_run == ''");
    const sensitiveSteps = workflow.split('      - name:').filter(step =>
      step.includes("if: matrix.site == 'tokyo-public'") || step.includes('run: node scripts/cloud-publish.mjs'));
    expect(sensitiveSteps.length).toBeGreaterThan(1);
    for (const step of sensitiveSteps) expect(step.split('\n').find(line => line.includes('if:'))).toContain("inputs.original_publish_run == ''");
    expect(workflow).toContain('quiet-room-original-invocation.json');
  });
});
