import { lstatSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { cloudAPI, command, production, requireAncestor } from './cloud-publish.mjs';
import { repository } from './release-ci.mjs';
import { isMainModule } from './release-runtime.mjs';

const shaPattern = /^[a-f0-9]{40}$/;
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const positive = n => Number.isSafeInteger(n) && n > 0;
const resultStatuses = ['Pending', 'Running', 'Stopping', 'Success', 'Failed', 'Error', 'Invalid', 'Aborted', 'Timeout', 'Cancelled', 'Terminated'];
const phases = new Set('preflight fetch-source prepare-release import-ci-image compose-preflight public-preflight rollback gate-traffic stop-containers cold-backup start-containers validate-gated-service publish-state verify-public-websocket prune total'.split(' '));
const streamErrors = new Set('ValueError TypeError HTTPError URLError TimeoutError BrokenPipeError OSError RuntimeError CalledProcessError FileNotFoundError PermissionError BadZipFile'.split(' '));

class BindingError extends Error {}
function check(ok, message) { if (!ok) throw new BindingError(message); }

function originalIdentity(run, sha, id) {
  check(String(run.id) === id && run.run_attempt === 1 && run.status === 'completed' &&
    ['failure', 'cancelled', 'timed_out'].includes(run.conclusion) &&
    run.repository?.full_name === repository && run.head_repository?.full_name === repository &&
    run.path === '.github/workflows/publish.yml' && run.event === 'workflow_dispatch' && run.head_branch === 'main' &&
    shaPattern.test(run.head_sha) && new RegExp('^Publish ' + sha + ' \\(' + uuid + '\\)$').test(run.display_title),
  'Original publish identity mismatch');
}

function originalReceipt(receipt, run, sha) {
  const label = 'deploy-' + sha.slice(0, 12);
  const invocations = receipt.invocations;
  check(receipt.version === 1 && receipt.sha === sha && receipt.workflowRun === String(run.id) && receipt.workflowSha === run.head_sha &&
    receipt.status === 'submitting-' + label && typeof receipt.previousSha === 'string' && shaPattern.test(receipt.previousSha) && receipt.previousSha !== sha &&
    Array.isArray(invocations) && invocations.length === 3 && new Set(invocations.map(i => i.id)).size === 3 &&
    ['preflight', 'ticket-recipient', label].every((name, i) => invocations[i].label === name &&
      invocations[i].status === (i === 2 ? 'submitted' : 'success') && /^t-[a-zA-Z0-9-]{1,80}$/.test(invocations[i].id)),
  'Original deployment receipt mismatch');
  const m = receipt.manifest;
  check(m?.version === 1 && m.sha === sha && m.platform === 'linux/amd64' && positive(m.runId) && positive(m.attempt) &&
    /^sha256:[a-f0-9]{64}$/.test(m.imageId) && /^[a-f0-9]{64}$/.test(m.archiveSha256) &&
    positive(m.archiveBytes) && m.archiveBytes <= 2 * 1024 ** 3, 'Original manifest mismatch');
  return { label, id: invocations[2].id, sha, previousSha: receipt.previousSha,
    manifest: { version: 1, sha, platform: m.platform, runId: m.runId, attempt: m.attempt, imageId: m.imageId,
      archiveSha256: m.archiveSha256, archiveBytes: m.archiveBytes } };
}

function decodedOutput(raw) {
  if (typeof raw !== 'string' || Buffer.byteLength(raw) >= 24_000) return null;
  if (raw.startsWith('QR_')) return raw;
  const bytes = Buffer.from(raw, 'base64');
  if (bytes.toString('base64') !== raw) return null;
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { return null; }
}

export function inspectOriginalResult(payload, original) {
  const result = payload?.InvocationResult;
  check(result && result.InvokeId === original.id && result.InstanceId === production.instance && result.InvokeUser === 'admin',
    'Original cloud invocation identity mismatch');
  const state = result.InvocationStatus;
  check(resultStatuses.includes(state), 'Unknown original cloud status');
  const evidence = { cloudStatus: state, exitCode: Number.isInteger(result.ExitCode) && result.ExitCode >= 0 && result.ExitCode <= 255 ? result.ExitCode : null };
  if (['Pending', 'Running', 'Stopping'].includes(state)) return { ...evidence, status: 'ORIGINAL_DEPLOY_IN_PROGRESS' };
  const output = decodedOutput(result.Output);
  const lines = output?.replace(/\n$/, '').split('\n') ?? [];
  // Legacy receipts recorded the InvokeId but not the UUID. Discover it only
  // from the authenticated result's FIRST line and require its matching end.
  const frame = new RegExp('^(QR_' + original.label + '_' + uuid + ') BEGIN$').exec(lines[0])?.[1];
  const framed = Boolean(frame && lines.at(-1) === frame + ' END' &&
    lines.filter(line => line.startsWith('QR_')).length === 2);
  evidence.outputFrame = framed ? 'complete' : frame ? 'partial' : 'unavailable';
  if (frame) {
    for (const line of lines) {
      const timing = /^DEPLOY_TIMING phase=([a-z-]+) result=(success|failure) duration_ms=\d+$/.exec(line);
      if (timing && timing[1] !== 'total' && phases.has(timing[1])) evidence.lastHelperPhase = { name: timing[1], result: timing[2] };
      const error = /^SERVER_STREAM_BLOCKED type=([A-Za-z]+)$/.exec(line);
      if (error) evidence.streamError = streamErrors.has(error[1]) ? error[1] : 'other';
    }
  }
  if (state !== 'Success' || result.ExitCode !== 0) return { ...evidence, status: 'ORIGINAL_DEPLOY_FAILED' };
  if (result.InvokeRecordStatus != null && result.InvokeRecordStatus !== 'Finished') {
    return { ...evidence, status: 'ORIGINAL_DEPLOY_STATUS_MISMATCH' };
  }
  if (!framed) return { ...evidence, status: 'ORIGINAL_DEPLOY_OUTPUT_INCOMPLETE' };
  const deploy = lines.filter(line => line.startsWith('DEPLOY_OK'));
  const stream = lines.filter(line => line.startsWith('STREAM_VERIFIED'));
  const short = original.sha.slice(0, 12);
  const match = new RegExp('^DEPLOY_OK sha=' + original.sha + ' release=/opt/quiet-room/git-releases/(\\d{8}T\\d{6}Z)-' + short +
    ' backup=/opt/quiet-room/backups/predeploy/data-\\1-' + short + '\\.tar\\.gz$').exec(deploy[0]);
  const expectedStream = 'STREAM_VERIFIED sha=' + original.sha + ' image=' + original.manifest.imageId;
  if (deploy.length !== 1 || !match || stream.length !== 1 || stream[0] !== expectedStream ||
    lines.indexOf(deploy[0]) >= lines.indexOf(stream[0]) ||
    lines.slice(lines.indexOf(stream[0]) + 1, -1).some(line => line !== '') || evidence.streamError) {
    return { ...evidence, status: 'ORIGINAL_DEPLOY_RECEIPT_MISMATCH' };
  }
  return { ...evidence, status: 'ORIGINAL_DEPLOY_OK', releaseStamp: match[1] };
}

export function recoverOriginal(env, run = command) {
  const sha = env.APPROVED_SHA, id = env.ORIGINAL_PUBLISH_RUN;
  check(env.GITHUB_ACTIONS === 'true' && env.GITHUB_REPOSITORY === repository && env.GITHUB_REF === 'refs/heads/main' &&
    env.GITHUB_EVENT_NAME === 'workflow_dispatch' && env.GITHUB_RUN_ATTEMPT === '1' && env.PUBLISH_MODE === 'readback' &&
    env.SAS_REGION_ID === production.region && env.SAS_INSTANCE_ID === production.instance &&
    shaPattern.test(sha) && /^[1-9][0-9]{0,15}$/.test(id) && positive(Number(id)), 'Protected read-only recovery workflow required');
  const api = suffix => JSON.parse(run('gh', ['api', 'repos/' + repository + '/' + suffix]));
  const publish = api('actions/runs/' + id);
  originalIdentity(publish, sha, id);
  const name = 'quiet-room-cloud-receipt-' + id + '-1';
  const list = api('actions/runs/' + id + '/artifacts?per_page=100');
  const artifacts = list.artifacts.filter(a => a.name === name);
  check(list.total_count === list.artifacts.length && artifacts.length === 1 && artifacts[0].expired === false &&
    artifacts[0].workflow_run?.id === publish.id && artifacts[0].workflow_run?.head_sha === publish.head_sha &&
    positive(artifacts[0].id) && positive(artifacts[0].size_in_bytes) && artifacts[0].size_in_bytes <= 65536,
  'Missing or ambiguous original publish artifact');
  const directory = mkdtempSync(path.join(env.RUNNER_TEMP, 'original-publish-'));
  let original;
  try {
    run('gh', ['run', 'download', id, '--repo', repository, '--name', name, '--dir', directory]);
    const file = path.join(directory, 'quiet-room-cloud-receipt.json');
    const info = lstatSync(file);
    check(info.isFile() && info.size <= 32768, 'Invalid original receipt file');
    original = originalReceipt(JSON.parse(readFileSync(file, 'utf8')), publish, sha);
  } finally { rmSync(directory, { recursive: true, force: true }); }
  requireAncestor(api('compare/' + original.previousSha + '...' + sha), original.previousSha);
  const m = original.manifest;
  const ci = api('actions/runs/' + m.runId + '/attempts/' + m.attempt);
  check(ci.id === m.runId && ci.run_attempt === m.attempt && ci.head_sha === sha && ci.head_branch === 'main' &&
    ci.repository?.full_name === repository && ci.path === '.github/workflows/ci.yml' && ['push', 'workflow_dispatch'].includes(ci.event) &&
    ci.status === 'completed' && ci.conclusion === 'success', 'Original CI image provenance mismatch');
  const evidence = { version: 1, ...original, originalWorkflowRun: id, originalWorkflowAttempt: 1, originalWorkflowSha: publish.head_sha,
    originalWorkflowConclusion: publish.conclusion, receiptArtifactId: artifacts[0].id, lookupWorkflowRun: env.GITHUB_RUN_ID,
    observedAt: new Date().toISOString() };
  let result;
  try {
    result = cloudAPI('DescribeInvocationResult', { InstanceId: production.instance, InvokeId: original.id }, run);
  } catch {
    return { ...evidence, status: 'ORIGINAL_INVOCATION_LOOKUP_UNAVAILABLE' };
  }
  return { ...evidence, ...inspectOriginalResult(result, original) };
}

if (isMainModule(import.meta.url)) {
  try {
    const evidence = recoverOriginal(process.env);
    writeFileSync(path.join(process.env.RUNNER_TEMP, 'quiet-room-original-invocation.json'), JSON.stringify(evidence, null, 2) + '\n', { mode: 0o600 });
    console.log(evidence.status + ' sha=' + evidence.sha);
    if (evidence.status !== 'ORIGINAL_DEPLOY_OK') process.exitCode = 1;
  } catch (error) {
    // Never expose provider output, extracted file contents or error messages.
    console.error('ORIGINAL_INVOCATION_LOOKUP_BLOCKED' + (error instanceof BindingError ? ' ' + error.message : ''));
    process.exitCode = 1;
  }
}
