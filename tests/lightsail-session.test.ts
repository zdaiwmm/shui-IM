import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';

// Replace the AWS process and the SSH home before loading the actual runner script.
const harness = `import json, os, runpy
from pathlib import Path
from unittest.mock import patch
root = Path(os.environ['RUNNER_TEMP'])
with patch.object(Path, 'home', return_value=root), patch('subprocess.check_output') as aws:
    aws.return_value=json.dumps({'accessDetails':json.loads(os.environ['SYNTHETIC_SESSION'])}).encode()
    runpy.run_path('scripts/lightsail-session.py')
    aws.assert_called_once_with(['aws','lightsail','get-instance-access-details','--region','ap-northeast-1',
                                 '--instance-name','QuietRoom-Tokyo-Public','--protocol','ssh','--output','json'])
`;
const session = {
  instanceName: 'QuietRoom-Tokyo-Public', username: 'ubuntu', protocol: 'ssh', ipAddress: '192.0.2.10',
  privateKey: 'synthetic private fixture', certKey: 'synthetic certificate',
  hostKeys: [{ algorithm:'ssh-ed25519', publicKey:'ssh-ed25519 Zml4dHVyZQ==' }],
};
it.each([{}, { username:'other' }, { instanceName:'other' }, { protocol:'rdp' }, { ipAddress:'invalid' }, { hostKeys:[] }])(
  'writes only a validated temporary Tokyo session (%o)', change => {
    const dir = mkdtempSync(path.join(tmpdir(),'qr-lightsail-test-'));
    try {
      const envFile=path.join(dir,'workflow.env');
      const run=spawnSync('python3',['-c',harness],{ encoding:'utf8',env:{...process.env,RUNNER_TEMP:dir,GITHUB_ENV:envFile,
        SYNTHETIC_SESSION:JSON.stringify({...session,...change})}});
      expect(run.stdout+run.stderr).not.toContain(session.privateKey);
      if (Object.keys(change).length) {
        expect(run.status).not.toBe(0);
        expect(()=>statSync(envFile)).toThrow();
        return;
      }
      expect(run.status,run.stderr).toBe(0);
      const configPath=path.join(dir,'lightsail-session','deploy.json');
      expect(readFileSync(envFile,'utf8').trim()).toBe('QUIET_ROOM_DEPLOY_CONFIG='+configPath);
      const config=JSON.parse(readFileSync(configPath,'utf8'));
      expect(config).toMatchObject({environment:'tokyo-public',serverHost:session.ipAddress,serverUser:'ubuntu',publicOrigin:'https://mijiu.cloud'});
      expect(statSync(config.serverKey).mode & 0o777).toBe(0o600);
      expect(readFileSync(path.join(dir,'.ssh','known_hosts'),'utf8').trim()).toBe(session.ipAddress+' '+session.hostKeys[0]!.publicKey);
    } finally { rmSync(dir,{recursive:true,force:true}); }
  });
