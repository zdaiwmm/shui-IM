import { describe, expect, it } from 'vitest';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
// @ts-expect-error Operational script.
import { verifyCloudReceipt } from '../scripts/cloud-dispatch.mjs';
// @ts-expect-error Operational script.
import { cloudAPI, cloudErrorCode, cloudStreamScript, command, framedCloudCommand, invocationResult, sealCloudPayload, parsePreflight, production, requireAncestor } from '../scripts/cloud-publish.mjs';
const sha = 'a'.repeat(40);
describe('protected cloud delivery boundaries', () => {
  it('disables cloud SDK retries and never repeats a failed submission', () => {
    let calls = 0;
    expect(() => cloudAPI('RunCommand', { CommandContent: 'synthetic' }, (_program: string, args: string[]) => {
      calls++;
      expect(args[args.indexOf('--retry-count') + 1]).toBe('0');
      expect(args).toContain('--secure');
      expect(args[args.indexOf('--region') + 1]).toBe(production.region);
      expect(args).not.toContain('--api-version');
      expect(args).not.toContain('--version');
      throw new Error('connection lost after submit');
    })).toThrow('connection lost');
    expect(calls).toBe(1);
  });
  it('delivers a single-use synthetic artifact ticket while keeping runner argv, cloud content and target argv opaque', () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'quiet-ticket-test-'));
    try {
      const transferId = randomUUID();
      const marker = randomUUID();
      let ticket = `https://fixture.blob.core.windows.net/image?sig=${marker}`;
      const digest = (value: string) => createHash('sha256').update(value).digest('hex');
      const manifest = { sha, imageId: 'sha256:' + 'c'.repeat(64), archiveBytes: 7, archiveSha256: digest('fixture') };
      writeFileSync(path.join(directory, 'image.json'), JSON.stringify(manifest));
      const zipped = spawnSync('python3', ['-c', [
        'import pathlib, zipfile',
        'with zipfile.ZipFile("fixture.zip", "w") as archive:',
        '    archive.write("image.json")',
        '    archive.writestr("image.tar.gz", b"fixture")',
        'print(pathlib.Path("fixture.zip").stat().st_size)',
      ].join('\n')], { cwd: directory, encoding: 'utf8' });
      expect(zipped.status, zipped.stderr).toBe(0);

      // Exercise the real target decoder and stream reader. Only the artifact
      // HTTP response and privileged helper are substituted.
      writeFileSync(path.join(directory, 'sitecustomize.py'), `import hashlib, io, os, sys, urllib.request
def observe(event, args):
    if event == 'subprocess.Popen':
        with open('target-argv', 'a') as out: print(repr(args[1]), file=out)
sys.addaudithook(observe)
def open_fixture(self, request, timeout):
    assert hashlib.sha256(request.full_url.encode()).hexdigest() == os.environ['EXPECTED_TICKET_DIGEST']
    data = open('fixture.zip', 'rb').read()
    start, end = map(int, request.headers['Range'][6:].split('-'))
    response = io.BytesIO(data[start:end + 1])
    response.status = 206
    response.headers = {'Content-Length': str(end-start+1), 'Content-Range': f'bytes {start}-{end}/{len(data)}'}
    return response
urllib.request.OpenerDirector.open = open_fixture
`);
      const python = spawnSync('sh', ['-c', 'command -v python3'], { encoding: 'utf8' }).stdout.trim();
      writeFileSync(path.join(directory, 'python3'), '#!/bin/sh\nprintf "%s\\n" "$@" >> target-argv\nexec "$REAL_PYTHON" "$@"\n', { mode: 0o700 });
      writeFileSync(path.join(directory, 'sudo'), '#!/bin/sh\nprintf "%s\\n" "$@" >> target-argv\ncat > helper-input\n', { mode: 0o700 });
      const runnerArgs: string[][] = [];
      const cloudContents: string[] = [];
      const frame = 'QR_deploy-' + sha.slice(0,12) + '_' + randomUUID();
      function executeTarget(script: string) {
        const response = cloudAPI('RunCommand', { CommandContent: framedCloudCommand(script,frame) }, (program: string, args: string[]) => {
          runnerArgs.push([program, ...args]);
          const body = args[args.indexOf('--CommandContent') + 1];
          cloudContents.push(body);
          const result = spawnSync('sh', [], { input: body, cwd: directory, encoding: 'utf8', env: {
            ...process.env, TMPDIR: directory, PYTHONPATH: directory, REAL_PYTHON: python,
            EXPECTED_TICKET_DIGEST: digest(ticket), PATH: directory + ':' + process.env.PATH,
          } });
          return JSON.stringify({ status: result.status, stdout: result.stdout, stderr: result.stderr });
        });
        if (response.status === 0) response.stdout = invocationResult({InvocationResult:{InvokeId:'t-one',
          InstanceId:production.instance, InvokeUser:'admin', InvocationStatus:'Success', ExitCode:0, Output:response.stdout}},'t-one',frame);
        return response;
      }
      const recipient = executeTarget(cloudStreamScript(transferId));
      expect(recipient.status, recipient.stderr).toBe(0);
      const deployFor = (url: string) => cloudStreamScript(transferId,sealCloudPayload({
        manifest, previousSha:'b'.repeat(40), size:Number(zipped.stdout), url,
      }, recipient.stdout, (program: string, args: string[], options: object) => {
        runnerArgs.push([program, ...args]);
        return command(program, args, options);
      }));
      // Real CMS padding and PEM wrapping change the budget in discrete steps.
      // Exercise the largest ticket that fits this manifest, certificate and script.
      let fits=0, exceeds=16_384;
      while (exceeds-fits>1) {
        const n=Math.floor((fits+exceeds)/2);
        const script=deployFor(ticket+'x'.repeat(n));
        try {framedCloudCommand(script,frame); fits=n;}
        catch (error) {expect(String(error)).toContain('encoded payload limit'); exceeds=n;}
      }
      expect(()=>framedCloudCommand(deployFor(ticket+'x'.repeat(exceeds)),frame)).toThrow('encoded payload limit');
      ticket += 'x'.repeat(fits);
      const deploy=deployFor(ticket);
      const dispatched = executeTarget(deploy);
      expect(dispatched.status, dispatched.stderr).toBe(0);
      expect(dispatched.stdout).toContain(`STREAM_VERIFIED sha=${sha}`);
      expect(readFileSync(path.join(directory, 'helper-input'), 'utf8')).toBe('fixture');
      expect(executeTarget(deploy).status).not.toBe(0);
      for (const surface of [JSON.stringify(runnerArgs), cloudContents.join('\n'), readFileSync(path.join(directory, 'target-argv'), 'utf8')]) {
        expect(surface).not.toContain(marker);
        expect(surface).not.toContain(Buffer.from(ticket).toString('base64'));
      }
    } finally { rmSync(directory, { recursive: true, force: true }); }
  }, 30_000);
  it('reports only allowlisted CLI diagnostics or bounded service codes', () => {
    expect(cloudErrorCode("ERROR: region can't be empty")).toBe('CLI_REGION_MISSING');
    expect(cloudErrorCode('ERROR: unchecked version 2020-06-01')).toBe('CLI_API_VERSION_UNAVAILABLE');
    expect(cloudErrorCode('{"Code": "Forbidden.RAM", "Message": "private command"}')).toBe('Forbidden.RAM');
    expect(cloudErrorCode('private signed URL and command payload')).toBe('unavailable');
  });
  it('accepts only a verified forward ancestor', () => {
    expect(() => requireAncestor({ status: 'ahead', merge_base_commit: { sha } }, sha)).not.toThrow();
    for (const status of ['behind', 'diverged', 'unknown']) expect(() => requireAncestor({ status, merge_base_commit: { sha } }, sha)).toThrow();
    expect(() => requireAncestor({ status: 'ahead', merge_base_commit: { sha: 'b'.repeat(40) } }, sha)).toThrow();
  });
  it('binds both SWAS output representations to the exact invocation, stage, user and complete result', () => {
    const frame = 'QR_preflight_' + randomUUID();
    const expected = JSON.stringify({imageProtocol:1,expectedPreviousProtocol:1,publicOrigin:production.origin}) + '\nLIVE_SHA=' + sha + '\n';
    const raw = frame + ' BEGIN\n' + expected + '\n' + frame + ' END';
    const encoded = Buffer.from(raw).toString('base64');
    const result = { InvokeId:'t-one', InstanceId:production.instance, InvokeUser:'admin', InvocationStatus:'Success', ExitCode:0, Output:raw };
    for (const Output of [raw, encoded]) {
      expect(parsePreflight(invocationResult({ InvocationResult:{...result,Output} },'t-one',frame))).toBe(sha);
    }
    expect(invocationResult({InvocationResult:{...result,InvocationStatus:'Running'}},'t-one',frame)).toBeNull();
    for (const change of [{InvokeId:'t-other'},{InstanceId:'other'},{InvokeUser:'root'},{ExitCode:1},{InvocationStatus:'Timeout'}]) {
      expect(()=>invocationResult({InvocationResult:{...result,...change}},'t-one',frame)).toThrow();
    }
    for (const Output of [raw.slice(0,-5),raw.replace('preflight','postflight'),expected,encoded+'\n','/w==','b2t=','x'.repeat(24000)]) {
      expect(()=>invocationResult({InvocationResult:{...result,Output}},'t-one',frame)).toThrow();
    }
    const failed = spawnSync('sh',[],{input:framedCloudCommand('set -e\nfalse\necho unexpected',frame),encoding:'utf8'});
    expect(failed.status).not.toBe(0);
    expect(failed.stdout).toBe(frame+' BEGIN\n');
  });
  it('counts the final command after Base64 expansion, including framing and multibyte text', () => {
    const frame='QR_ticket-recipient_'+randomUUID();
    const prefix='echo 密室';
    const available=13_500-Buffer.byteLength(framedCloudCommand(prefix,frame));
    const full=prefix+'a'.repeat(available);
    expect(Buffer.from(framedCloudCommand(full,frame)).toString('base64')).toHaveLength(18_000);
    expect(()=>framedCloudCommand(full+'a',frame)).toThrow('encoded payload limit');
  });
  it('requires origin and installed compare-and-set protocol before upload', () => {
    const descriptor = { imageProtocol: 1, expectedPreviousProtocol: 1, publicOrigin: production.origin };
    const output = (value: unknown, live = sha) => JSON.stringify(value) + '\nLIVE_SHA=' + live;
    expect(parsePreflight(output(descriptor))).toBe(sha);
    for (const value of [{ ...descriptor, expectedPreviousProtocol: undefined }, { ...descriptor, publicOrigin: 'https://other.example' }]) expect(() => parsePreflight(output(value))).toThrow();
    expect(() => parsePreflight(output(descriptor, 'bad'))).toThrow();
  });
  it('rejects stale, unverified and other-workflow receipts', () => {
    const workflow = { databaseId: 42, headSha: 'b'.repeat(40) };
    const receipt = { version: 1, sha, status: 'DEPLOY_VERIFIED', workflowRun: '42', workflowSha: workflow.headSha, manifest: { sha } };
    expect(() => verifyCloudReceipt(receipt, sha, workflow)).not.toThrow();
    for (const change of [{ sha: 'c'.repeat(40) }, { workflowRun: '41' }, { status: 'ALREADY_DEPLOYED_READBACK_REQUIRED', previousSha: 'b'.repeat(40) }, { manifest: {} }]) expect(() => verifyCloudReceipt({ ...receipt, ...change }, sha, workflow)).toThrow();
  });
  it.each(['same', 'changed', 'missing'])('runs the installed helper state guard before import (%s)', mode => {
    const directory = mkdtempSync(path.join(tmpdir(), 'quiet-cloud-cas-'));
    try {
      const previous = 'b'.repeat(40);
      if (mode !== 'missing') writeFileSync(path.join(directory, 'current-sha'), mode === 'same' ? previous : 'c'.repeat(40));
      const source = readFileSync('deploy/server/quiet-room-deploy', 'utf8');
      const guard = source.slice(source.indexOf('if [[ -n "$EXPECTED_PREVIOUS_SHA" ]]'), source.indexOf('for required in docker'));
      const result = spawnSync('bash', ['-c', `set -eu\nSTATE_DIR="$1"; EXPECTED_PREVIOUS_SHA="$2"; REQUESTED_SHA="$3"\n${guard}\nprintf IMPORT_REACHED`, 'test', directory, previous, sha], { encoding: 'utf8' });
      expect(result.status).toBe(mode === 'same' ? 0 : 75);
      expect(result.stdout.includes('IMPORT_REACHED')).toBe(mode === 'same');
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
  it('streams stored/deflated ZIPs and rejects corrupted/truncated/oversized transfers without writing archives', () => {
    const result = spawnSync('python3', ['tests/server-image-stream.test.py'], { encoding: 'utf8', timeout: 30000 });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('SERVER_STREAM_TESTS_OK');
  });
});
