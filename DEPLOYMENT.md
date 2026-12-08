# Deployment workflow

The canonical production site is `https://ai.shui.click`. The retired
`https://chat.mijiu.cloud` origin must not serve application JavaScript; the
checked-in Nginx configuration keeps control of it only to return a direct
redirect to the canonical origin. Production deployments are immutable
Git-commit deployments from the private `zdaiwmm/shui-IM` repository. Only
commits contained in `main` are accepted by the server.

WebAuthn credentials, IndexedDB, Service Workers, push subscriptions, and PWA
installations are origin-scoped. A credential created on `chat.mijiu.cloud`
cannot unlock a vault on `ai.shui.click`. Do not weaken this boundary by using
`shui.click` as a parent RP ID, adding permissive CORS, or attempting to copy
vault data through server-side plaintext. A canonical-domain replacement is a
deliberate fresh-origin cutover.

## mijiu.cloud 的 Tailscale 隧道
<a id="mijiu-cloud-tailscale-ingress"></a>

自 2026-11-23 起，`mijiu.cloud` 的公网 DNS 和 HTTPS 入口继续在东京。Nginx 通过回环端口 `18886` 将首页、API 和 WebSocket 转给独立 FRP 服务。东京的 `quiet-room-frps-tailnet.service` 仅监听其 Tailscale IPv4 的 `27448/TCP`。东京由 UFW 在 `tailscale0` 上仅允许家庭节点访问该端口，拒绝该接口上的其他主动入站。FRP 继续使用双向 TLS。Lightsail 和 UFW 已移除旧的公网 FRP `27445/TCP` 放行，新的 FRP 端口未在 Lightsail 开放。

家庭端 `quiet-room-frpc-tailnet.service` 通过 `quiet-room-tailnet-frp-dial.socket` 使用现有的私网节点，转发给 `quiet-room-home-gateway.service` 的回环端口 `18085`。两端的 FRP 服务、家庭端拨号 socket 和东京的 Tailscale 服务均已设置开机启动。家庭私网守护进程由家庭机既有的用户 systemd 单元管理。节点失效或认证到期时，在同一私网重新认证，并核对设备标识和地址是否仍匹配东京防火墙及家庭端拨号配置。

主站模板和家庭网关将普通 API 请求体上限设为 4,300,000 字节，历史恢复创建为 8 MiB，带请求 ID 的后续请求为 8192 字节。应用继续按路由、方法和认证结果执行自身上限。家庭站东京公网入口的实际虚拟主机由现场维护。更新时在现有 `mijiu.cloud` 的 API 代理 location 中合入[东京请求体配置](deploy/home/tokyo-api-body-limits.conf)，转发至同一 FRP 端口。若当前只有根 location，须为 `/api/` 复用其可信转发头和访问控制。核对两条子 location 的实际限流、代理头和上游，对现场已有的 rewrite 检查逐项保留。东京配置与家庭网关分别经授权加载并回读。

排查 502 时，先从公网检查 `/api/health` 和 `/ws`，再检查东京回环端口 `18886` 的上游健康、两端 FRP 登录及 Tailscale 节点状态，最后检查家庭回环网关。访问正式站点继续使用 `https://mijiu.cloud`。只有私网节点负责连接东京和家庭机。

回退用的东京虚拟主机副本保存在 `/etc/quiet-room-frp/mijiu.cloud.pre-tailnet.conf`。确需回退时，先核对并恢复旧隧道的两层单一来源规则、两端服务和旧上游健康，再校验并重载东京 Nginx，最后独立回查公网 HTTPS 与 WebSocket。旧的公网 FRP 服务配置留在两端供回退，服务已停止且取消开机启动。

迁移验收先在并行入口使用正式主机名与证书，由两个独立 Chromium 会话在同版本空库中完成邀请加入、双向消息、视频上传和接收端播放。切换后，普通公网浏览器打开首页，HTTPS 首页与健康返回 200，数据库及存储健康，新建 WebSocket 返回 101。关闭旧公网 FRP 后再次独立回读通过。家庭站应用提交保持为 `a591e8fa163aa4b104614811c548d5586cf90920`。

## Normal deployment

### CI images and independent environments

CI builds and checks runtime images for `linux/amd64` and `linux/arm64`.
The successful main run retains a compressed Docker archive and manifest bound
to the exact commit, run, attempt, architecture and checksums for seven days; only the current and two previous main image versions are retained.
The trusted publishing computer validates and streams that exact artifact over
existing SSH. The server imports and verifies it before closing traffic, without
building the application. No registry credential or CI production access is needed.

Configure independent targets on the trusted computer:

```bash
npm run deploy:setup -- --environment production --host <host-a> --user admin --server-key /absolute/key-a --origin https://ai.shui.click --platform linux/amd64
npm run deploy:setup -- --environment secondary --host <host-b> --user admin --server-key /absolute/key-b --origin https://your-second-domain.example --platform linux/arm64
node scripts/publish.mjs --environment production --sha <exact-approved-main-sha>
npm run deploy:readback -- --environment production --sha <same-deployed-sha>
```

Use each server's actual CPU platform; the examples are not provisioned targets.
Each named target is privately stored in
`~/.config/quiet-room/environments/<name>.json`, or an explicit private
`QUIET_ROOM_DEPLOY_CONFIG` whose `environment` must match. A same-name
`.deploy.<name>.local.json` can override it in a worktree. Missing targets fail;
named targets ignore legacy server-host/user/key environment overrides. Legacy
flat deployment files remain supported when no environment is selected.
Configurations and keys never enter Git.

Each server is separately provisioned with its own DNS/TLS, Nginx host,
repository, root helpers, environment files, data volume and backups. For a second
application domain, install root-owned non-writable `/etc/quiet-room/deployment.json`
containing `{"publicHost":"your-second-domain.example"}`. Without it the existing
`ai.shui.click` identity is retained. The chosen profile must match the server's
`--describe` identity. Set `ADMIN_ORIGIN` in that server's shared production
environment if its optional admin host differs. Standard first-time provisioning
is still required; profile support does not create servers, certificates or
synchronize their data/passkeys.

Install the reviewed updated root helper separately, using the existing atomic
installation procedure, before the first CI-image deployment. It requires SHA,
image ID and archive checksum; obsolete server-build callers are rejected.
Exact-SHA approval, full CI, rollback protection and independent readback remain
required for each environment. Building an image in CI never deploys it.

For the fixed, non-GUI entry point that preserves an actively edited workspace,
use `node scripts/publish.mjs --sha <full-main-SHA>` after reviewing and merging
the release. It waits for matching CI and runs the checks below in an isolated
clone. See [RELEASING.md](./RELEASING.md) for the operational runbook and actual
lock-screen/host-availability limitations. The direct entry below remains useful
when already operating from a clean release checkout.

1. Work on a feature branch or in a Codex worktree.
2. Open a pull request and wait for the **CI** workflow to pass.
3. Merge the reviewed change into `main`.
4. On a trusted computer with the dedicated production SSH key, update the
   local `main` branch so it matches `origin/main`.
5. Run the fixed isolated publisher with the exact merged SHA:

   ```bash
   npm run deploy:production -- --sha <full-40-character-main-commit>
   ```

   The `--sha` argument replaces only the interactive confirmation; all
   preflight, CI, clone, server and live-SHA checks still run. The direct
   checkout-only implementation remains available as
   `npm run deploy:production:direct` for an explicitly prepared release
   checkout.

After the outer fixed publisher has verified its exact-SHA receipt, run the
independent repository readback as a separate post-cutover step:

```bash
npm run deploy:readback -- --sha <full-40-character-deployed-commit>
```

This command uses the same host/user/key-path configuration but has no GitHub,
CI, deployment-helper, Compose, maintenance-gate, backup, or rollback action.
It reads deployment metadata and container inspection fields over SSH, fetches
only public health and build assets, compares those assets with the running
container, and opens a new public WebSocket. It does not inspect the data volume,
messages, attachments, recovery material, or backup contents. Re-running the
same exact-SHA command is therefore the only supported automatic continuation
after a readback failure; it must never be replaced by another deployment call.
Successful and failed attempts write redacted JSON under the local repository's
Git metadata directory's `quiet-room-readback/` subdirectory (resolved with
`git rev-parse --absolute-git-dir`, including linked worktrees). See `RELEASING.md` for evidence and
failure-state interpretation.

### Fixed release entry point and one-time setup

Use `npm run deploy:doctor` before a release. It checks GitHub code access,
GitHub CI read access, and SSH access to the installed production helper without
changing production. Do not invent another release route when a check fails.

Save machine-specific settings once with the setup command below. The default
location is `~/.config/quiet-room/deploy.json`, so every clone and worktree on
the trusted computer reuses the same settings. A repository-local
`.deploy.local.json` remains a supported override for an isolated environment;
both files contain host/user/key **paths**, never private keys or tokens. The
`QUIET_ROOM_DEPLOY_CONFIG` variable can select another absolute config path.
Environment settings below override JSON values. `githubKey` is optional: the
fixed publisher uses the authenticated GitHub CLI credential for HTTPS clones
when it is absent. SSH host verification stays strict; provision and verify
host fingerprints separately, never disable verification to release.

Run once on each trusted computer (the key file must already exist):

```bash
npm run deploy:setup -- \
  --host <production-host> \
  --user <deploy-user> \
  --server-key /absolute/path/to/production-key
```

The command atomically writes mode `0600` configuration and verifies the key
path. It never copies or prints key contents. Use `--github-key` only when a
dedicated GitHub deploy key is intentionally configured; otherwise run
`gh auth login -h github.com --web --git-protocol https` once and let the
publisher use the OS credential store.

The fixed entry point also requires GitHub CLI (`gh`) with authenticated read
access to this private repository's Actions. Reuse `gh`'s existing login or
supported token environment; do not store tokens in the release config. A Git
SSH key permits pushing code but is not a GitHub Actions API login. Browser
login alone likewise does not authenticate `gh`. Initial CLI installation/login
is a separate setup step, not an action silently performed by deployment.

The direct `release.mjs` entry point requires a clean local `main` contained in
`origin/main`; the fixed `publish.mjs` entry point instead uses an isolated
clone pinned to the approved batch, retaining main history for ancestry checks. Both paths verify the latest **CI push or manually dispatched run
for that exact main SHA**. That run
must succeed and include a successful **Full application verification** job.
PR CI and a green documentation-only run are insufficient. If the current main
has only documentation checks, manually run the full CI workflow as described
in `RELEASING.md`; the approved SHA must still match main afterward.
It invokes the existing root helper only after those checks, then
reads back the live SHA. The helper retains responsibility for cold backups,
traffic gating, health/WebSocket checks and safe rollback. No root-helper
self-update, firewall change, automatic merge or CI bypass is introduced.

If SSH times out, consult the approved source-IP restriction in `OPERATIONS.md`.
An authenticated Workbench browser session is not a reusable CLI credential.
Do not widen the firewall or extract browser session credentials to make a
release pass. A trusted reachable SSH route must be established separately.
After an ambiguous cutover disconnect, inspect the current SHA, gate and helper
logs before retrying; the script never automatically retries the deployment.

### Fixed GitHub repository workflow

Use the repository commands for routine synchronization. They require the
canonical `origin`, use the authenticated `gh` credential, refuse dirty trees,
fast-forward `main` only, and refuse direct pushes from `main`:

```bash
npm run repo:doctor                 # one read-only check
npm run repo:pull                   # safe fast-forward of local main
npm run repo:push                   # push the current task branch and verify its SHA
```

`repo:pull` stops on local commits or divergent history instead of resetting or
stashing work. `repo:push` requires a non-`main` branch and a clean tree; open
the pull request and wait for the exact main CI result before publishing.

### Alibaba OIDC readiness check

The repository includes a manual `Alibaba OIDC doctor` workflow. It exchanges
the GitHub Actions OIDC token for the `quiet-room-github-production` RAM role
and reads the configured Simple Application Server (SAS) instance with
`swas-open:ListInstances`; it does not deploy or execute a command on the
server.

In the GitHub `production` environment, keep these four non-secret variables:

```text
ALIBABA_OIDC_PROVIDER_ARN=acs:ram::1364322673254107:oidc-provider/github-actions-shui-im
ALIBABA_DEPLOY_ROLE_ARN=acs:ram::1364322673254107:role/quiet-room-github-production
SAS_REGION_ID=cn-wuhan-lr
SAS_INSTANCE_ID=f2bf8acfb4754bf08e5f6d8534c3ce83
```

For one transition run, the workflow also accepts the existing `ECS_REGION_ID`
and `ECS_INSTANCE_ID` variable names as fallbacks. New configuration should use
the `SAS_*` names because this server is not an ECS instance.

The RAM role must use the SAS service code. Replace the old `ecs:*` instance
permissions with this minimum read/command policy (keep the OIDC trust policy
unchanged):

```json
{
  "Version": "1",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["swas-open:ListInstances"],
      "Resource": [
        "acs:swas-open:cn-wuhan-lr:1364322673254107:instance/f2bf8acfb4754bf08e5f6d8534c3ce83"
      ]
    },
    {
      "Effect": "Allow",
      "Action": ["swas-open:RunCommand"],
      "Resource": [
        "acs:swas-open:cn-wuhan-lr:1364322673254107:command/*"
      ]
    },
    {
      "Effect": "Allow",
      "Action": ["swas-open:DescribeInvocations"],
      "Resource": [
        "acs:swas-open:cn-wuhan-lr:1364322673254107:f2bf8acfb4754bf08e5f6d8534c3ce83"
      ]
    },
    {
      "Effect": "Allow",
      "Action": ["swas-open:DescribeInvocationResult"],
      "Resource": [
        "acs:swas-open:cn-wuhan-lr:1364322673254107:command/f2bf8acfb4754bf08e5f6d8534c3ce83"
      ]
    }
  ]
}
```

The first statement is required by the doctor. The remaining statements are
for the later command-based deployment path and can be omitted if this role is
only used for the read-only readiness check.

Run it from **Actions → Alibaba OIDC doctor → Run workflow**, using `main`.
The expected final line is `SAS_OIDC_OK` with the configured instance ID and
`status=Running`. A failed run is an authentication or RAM-policy diagnosis;
it is not evidence that production changed.

For a reviewed release, keep the approved full SHA visible and use the fixed
isolated publisher followed by the independent readback:

```bash
node scripts/publish.mjs --sha <full-main-sha>
npm run deploy:readback -- --sha <full-deployed-sha>
```

The publisher reads the shared per-user configuration, clones the exact
GitHub `main` into a temporary isolated directory, verifies matching CI, and
does not copy uncommitted files from the current worktree.

Before the first release using the traffic gate, separately install the reviewed
Nginx configuration and root-owned deployment helper. Source synchronization
alone does not update either installed file. The helper creates a persistent,
root-owned marker at `/var/lib/quiet-room-deploy/maintenance`, verifies public
`/api/rooms`, a general API path, and `/ws` all return 503, and verifies the exact
health endpoint remains healthy before it stops any container. A missing or
unreadable gate aborts the release before data changes. Keep the marker directory
mode 0755 so Nginx can stat it; it contains no credentials.

Alternatively configure these environment variables; host, user, and private-key
paths are not embedded in tracked repository files:

```bash
export QUIET_ROOM_SERVER_HOST='your-production-host'
export QUIET_ROOM_SERVER_USER='your-deploy-user'
export QUIET_ROOM_SERVER_KEY='/path/to/production-key'
export QUIET_ROOM_GITHUB_KEY='/path/to/read-only-github-key'
npm run deploy:production
```

## Optional voice/video calling in production

Production STUN/TURN configuration and the coturn overlay are enabled by an
administrator-owned persistent file: `/opt/quiet-room/shared/calls.env`. Its
absence leaves the base Compose deployment unchanged. The new application still
offers direct WebRTC calls when both devices advertise support; absent STUN/TURN
configuration does not disable that entry point or guarantee cross-network calls. Once present, the updated deployment helper always includes
`compose.calls.yaml`, the `calls` profile, and this second environment file for
the application and TURN service. The local release command and exact-SHA
confirmation stay the same; do not pass a one-off Compose flag from a laptop.

The old helper uses only `compose.yaml` and `--remove-orphans`; it would remove a
TURN service started manually in the same Compose project and omit the call
settings on the next release. Install the reviewed root-owned helper using the
separate procedure below **before** enabling calling. A normal application
release does not install or replace that privileged helper.

Prepare the following as a separate, reviewed administrator operation:

1. Start from `.env.calls.example`, replace every placeholder and select a
   reviewed `coturn/coturn` image digest for repeatable production releases. Use the same random `TURN_SECRET`
   for the application and TURN. Keep all other settings in `production.env`;
   `calls.env` is passed after it and should contain only calling settings.
2. Set `TURN_TLS_DIR=/opt/quiet-room/shared/turn-tls`, even if TLS is initially
   disabled, and prepare that persistent directory. If `TURN_TLS_ENABLED=true`,
   provide readable `fullchain.pem` and `privkey.pem` there. A path inside an
   immutable release is unsuitable: a later release or pruning can lose it.
3. Verify TURN DNS/public IPv4 routing, 3478 UDP/TCP and the configured relay UDP
   range in both firewalls. If using TLS, also verify 5349/TCP and the certificate
   hostname. The example deliberately leaves website HTTPS port 443 available.
   The shared TLS key must be readable by the selected TURN image's runtime UID
   while remaining inaccessible to unrelated users.
4. Install the completed settings as a regular, non-symlink file owned by
   `root:root` with mode `0600` at `/opt/quiet-room/shared/calls.env`. Never commit
   this file, put secrets in command arguments, or print `docker compose config`
   without `--quiet`. Ensure the shared directory is not writable by the deploy
   user. No shell script sources the environment file.
5. Deploy the reviewed application commit using the existing command:

   ```bash
   npm run deploy:production -- --sha <full-40-character-main-commit>
   ```

Before closing the business-traffic gate, the helper validates both new and
rollback Compose graphs with `config --quiet`, downloads the configured TURN
image, and refuses missing overlays or unsafe/missing calling settings. After a
successful cutover it records the enabled state in
`/opt/quiet-room/deploy-state/calls-enabled`. Normal later releases therefore
retain the overlay, credentials source and profile without extra local flags.
An unexpectedly missing `calls.env` aborts before downtime if that state or an
existing TURN container indicates calling was enabled; it does not silently
remove TURN. An intentional disable is a separate operator change to reconcile
the TURN container, persistent settings and marker under the deployment lock,
not deletion of the credentials file before a routine release.

Calling uses the same Compose project as chat. Deployments stop both services,
so active calls end; there is no promise to preserve calls across a release.
Rollback preserves the previous calling mode. On the first enable, if the
previous release was chat-only, a failed cutover restores chat-only service.
After calling was previously enabled, rollback requires the previous release's
calling overlay and retains it. The TURN image setting, runtime credentials and certificates are
shared operator configuration and are not rolled back with a Git commit; do not
combine secret rotation or certificate changes with an application cutover.

These preparations do not prove real media connectivity. The existing release
health checks cover HTTP/WebSocket service health, and Compose validation only
checks configuration structure. Before treating calling as production-ready,
verify the TURN container remains running, obtain authenticated call config
without exposing its credentials, and complete a forced-relay call between the
two intended devices on different networks. Include a long call and a network
switch. The local development environment used for this change has no Docker,
so the checked-in TURN image/configuration still needs this server-side check.
See `CALLS.md` for application behavior and the call acceptance checklist.

### 主站TURN本机别名保护（2026-11-17）

主站`production`／ai.shui.click已按本次独立授权补齐TCP3478、UDP3478、UDP49160–49200云端入口，并修复自公网映回本机私网后被拒绝的中继路径。`/usr/local/sbin/quiet-room-turn-self-guard`、同名systemd服务及`docker.service.d/quiet-room-turn-guard.conf`先保护UID65534到本机172.18.1.136的出站访问：保留控制响应，媒体仅允许既有UDP中继端口互通。Docker启动依赖保护成功，地址不匹配或规则失败会阻止启动，不能直接删除依赖以绕过。

现有持久TURN策略库仅在quiet-room realm允许该本机地址，其他私网／回环／元数据仍拒绝。新主机或离机恢复须先恢复并验证保护，再恢复这一白名单；应用备份不自动包含TURN策略库及上述主机配置。改镜像运行UID、本机地址或中继端口前，应同步审核策略、启动顺序及真实正反测试。普通应用发布须保留策略卷、userdb路径及主机保护；正常回滚也要核对这些运行条件。

本批仅更新已批准的运行配置，应用、备份及TURN容器未重启；配置摘要、root私有备份、实际非中继访问拦截、UDP／TCP加密媒体及独立回读由[本次记录](docs/requirements/2026-11-17-call-relay-recovery/README.md)持有。未进行整机重启、物理双设备或30–60分钟通话验收。

## First deployment to an independent empty environment

Use an explicit named environment with its own origin, SSH key, secrets,
certificate, data and backup paths. The personal `production` target and
`https://ai.shui.click` cannot use initialization. Configure the new host's
root-owned, non-writable `/etc/quiet-room/deployment.json` with its exact
`publicHost` and `"allowInitialization": true`. Install reviewed helpers by the
atomic process below; do not write a placeholder `current-sha` or serve fake
application health.

After preparing the public DNS/TLS/Nginx route and real business-traffic gate:

```bash
node scripts/release.mjs --environment tokyo-public --doctor --initialize
npm run deploy:production -- --environment tokyo-public --initialize --sha <approved-main-SHA>
```

The read-only doctor and locked server initialization require no prior release
state, release directories, project containers (including stopped containers)
or project volumes. Missing/erroring Docker evidence fails closed. The fixed
publisher still verifies exact main ancestry, complete successful CI, isolated
source and the matching architecture/image/archive. First initialization
verifies real public TLS and three gated business routes before starting the
application, then checks real local/public health and the local WebSocket
before publishing state and opening traffic. The public WebSocket and separate
independent readback remain mandatory.

An initialization attempt writes a durable marker before the first cutover.
Failure retains the traffic gate and any newly created data and stops project
containers; there is no prior data to restore or `ROLLBACK_OK` to claim. A
repeat initialization is refused until an administrator investigates the actual
state. Failure after traffic opens retains the database and is handled like a
normal post-open failure. Subsequent updates use the normal command without
`--initialize`, with its prior-release health, backup and rollback requirements.

Docker 29 fresh installations use the containerd image store by default
([upstream storage documentation](https://docs.docker.com/engine/storage/containerd/)).
The fixed publisher compares the CI image config ID exactly; a backend returning
the OCI manifest ID must fail closed. On a proven empty, uninitialized host,
preserve the failed source and inspect containers, volumes and initialization
state under the deployment lock before considering a validated switch to the
classic `overlay2` store. Switching stores hides existing images/containers and
retains their disk data. Never apply this empty-host recovery to an initialized
or data-bearing host, bypass the ID comparison, or delete initialization state
to repeat a deployment. Such hosts require a separately reviewed maintenance plan.

## First-time `ai.shui.click` provisioning

The canonical origin must be healthy before installing a deployment helper
that probes it. Perform this one-time infrastructure cutover before the normal
application deployment:

1. Confirm the `ai.shui.click` A record resolves to the production IPv4 address
   and that public TCP ports 80 and 443 are allowed.
2. Inspect the actual Nginx include and enabled-site paths with `nginx -T`.
   Back up the currently loaded site file under
   `/opt/quiet-room/deploy-state/nginx-backups/` before changing it.
3. Install `deploy/nginx-ai.shui.click-bootstrap.conf` as a temporary enabled
   HTTP-only vhost. It may coexist with the old full vhost because it defines no
   shared rate-limit zones. Create the ACME webroot and test it from an external
   network:

   ```bash
   sudo install -d -o root -g root -m 0755 \
     /var/lib/letsencrypt/.well-known/acme-challenge
   sudo nginx -t
   sudo systemctl reload nginx
   ```

4. Issue a separate certificate lineage. Do not expand or overwrite the old
   certificate, because keeping independent lineages makes rollback possible:

   ```bash
   sudo certbot certonly \
     --webroot \
     --webroot-path /var/lib/letsencrypt \
     --cert-name ai.shui.click \
     -d ai.shui.click
   sudo openssl x509 \
     -in /etc/letsencrypt/live/ai.shui.click/fullchain.pem \
     -noout -subject -issuer -dates -ext subjectAltName
   ```

5. In one change, disable the bootstrap and old full site, then enable
   `deploy/nginx-ai.shui.click.conf`. The old and new full configs both define
   the same named rate-limit zones and must never be loaded together. Run
   `nginx -t` before reload; restore the backup without reloading if validation
   fails.
6. Before deploying new application code, verify that the currently running
   image is already reachable through the new reverse proxy:

   ```bash
   curl --fail --silent --show-error \
     --connect-timeout 5 --max-time 10 \
     https://ai.shui.click/api/health
   ```

   Also complete a real WebSocket upgrade with URL
   `wss://ai.shui.click/ws` and `Origin: https://ai.shui.click`.
7. Install the reviewed root-owned `deploy/server/quiet-room-deploy` helper by
   the separate atomic process below, then run the normal application
   deployment. Its pre-cutover probe deliberately refuses downtime if the new
   DNS/TLS/reverse-proxy path is unavailable.
8. After the release, verify certificate renewal without changing live
   certificates:

   ```bash
   sudo certbot renew --dry-run
   sudo systemctl list-timers --all | grep -i certbot
   ```

The final Nginx configuration sends the retired origin to the canonical origin
without serving the old app. Continue controlling the old DNS name and its TLS
certificate so it cannot become a dangling, takeover-prone origin. Do not send
`Clear-Site-Data`; old local vault destruction is unnecessary for the cutover.

GitHub runs the locked dependency install, production build, unit/integration
tests, two independent browser-test groups, call browser tests, credential scan
and production dependency audit in the **CI** workflow. Independent jobs run in
parallel and the final `verify` job requires every expected result. Only changes
limited to the explicit documentation allowlist use the lightweight document
and credential checks; unknown paths, uncertain comparisons and manual runs
require full verification. GitHub has no production SSH
private key and no login or root capability on the Alibaba Cloud server. Passing
CI does not publish automatically.

## Installing capacity governance

The current production cache-maintenance tool was disabled after the
2026-10-12 outage. Preserve the root-owned incident record and its non-executable
mode when upgrading tools; do not automatically re-enable it. Capacity retention,
log rotation and CI image deployment are independent. Follow the
[current incident restriction](OPERATIONS.md#build-cache-maintenance-disabled-after-incident).

The deployment helper now requires `/usr/local/sbin/quiet-room-capacity` before
it can build or stop production. Install this Python 3 tool first using the
same reviewed-commit, SHA-256, root ownership and atomic replacement procedure
below; validate Python syntax without executing cleanup. Run `preflight` and
inspect its metrics before installing the changed deployment helper.

Bootstrap `/var/lib/quiet-room-deploy/successful-releases` as a root-owned file,
one verified `YYYYMMDDTHHMMSSZ full-40-character-SHA` per line. Only include
known successful production releases. The helper appends after its public
WebSocket validation; the fixed independent production readback remains a
separate mandatory release step.

Install the capacity-check and retention systemd units from `deploy/systemd/`;
check their syntax, reload units, and enable timers only after a supervised
cleanup verifies the protected images and backups. Check return codes and
`capacity-status.json`: missing offsite backup must remain an explicit alert.
Install the journal drop-in from `deploy/journald/` and replace the existing
nginx logrotate stanza with `deploy/logrotate/quiet-room-nginx` (do not install
a duplicate matching stanza). Check logrotate syntax and verify active limits.
Compose logging settings take effect only on container recreation through a
controlled deployment. Never claim they changed a running container by merely
editing a defaults file. No production self-update is introduced.

## Upgrading the root-owned deployment helper

Pushing this repository does not replace `/usr/local/sbin/quiet-room-deploy` on
the production host. When this helper itself changes, install the reviewed file
before using it for the next application cutover; otherwise that first cutover
still runs the old rollback behavior.

Stage the helper from the exact reviewed commit in a private directory owned by
the SSH administrator. Compare its SHA-256 digest with the trusted local copy,
run `bash -n` on the staged file, then use `sudo install` to create a root-owned
temporary file alongside the destination and `sudo mv` it atomically into
place. Finally run `sudo bash -n /usr/local/sbin/quiet-room-deploy` and compare
the installed SHA-256 digest again. The installed file must be owned by
`root:root`, must not be writable by the deploy user, and should remain mode
`0755` (or a stricter executable mode compatible with the sudo policy). Keep
the existing helper untouched until every staging check passes.

Do not make normal application deployments self-update this root-owned helper.
Keeping helper installation as a separate, explicit privileged operation
preserves the current sudo boundary and prevents an unreviewed application
commit from replacing root-executed deployment logic. A future repository
installer would only be appropriate if it pins a commit and digest, stages on
the same filesystem, validates syntax/ownership, and performs an atomic rename;
the normal `deploy:production` command must not become that installer.

The local command connects directly as `admin` with the dedicated
`id_ed25519_shui_im_server` key and invokes the root-owned deployment program.
The server independently verifies that the requested 40-character commit is
contained in `origin/main`, serializes deployments with a file lock, imports and
verifies the exact CI image before downtime, takes a cold ciphertext-data backup, switches the
Compose project, checks local and public health, verifies the public WebSocket
upgrade, and performs a data-aware rollback only while public business traffic
remains gated. The marker is installed before old containers stop; stopping them
closes existing WebSockets before the cold backup. New HTTP business traffic
and WebSocket upgrades receive 503 throughout startup validation. The exact
health endpoint remains available, and an internal WebSocket probe checks the
new application while public traffic is blocked.

A rollback first stops every new project container, preserves possible schema
migrations in a separate `failed-cutover-*.tar.gz` archive, restores the verified
predeploy cold archive, and only then starts the previous image. The gate stays
closed until the restored service and public health route pass checks. Because
no client can receive new message ACKs during this validation window, restoring
the archive does not retract an acknowledged cutover-window message.

After all gated checks pass, the helper disables automatic database rollback
**before** publishing release metadata and opening traffic. The final public WSS
check then runs against the open service. If that check fails, the helper exits
with `POST_OPEN_CHECK_FAILED` and retains the current database; investigate the
route or roll application code forward without restoring an older data snapshot.
Once traffic has opened, new accepted messages must remain in the live database. The paths of both archives are printed
in the deployment log. Before every cold archive or restore, the helper also
fails if any running container still has the named data volume mounted; it does
not assume that stopping only the expected Compose services made the volume
quiescent.

Archive creation and restore are fail-closed. A cold archive is written to a
temporary filename, checked as a readable gzip/tar stream, and atomically moved
into place before the new image is allowed to start. If the new containers
cannot be stopped, failed-cutover data cannot be preserved, the predeploy
archive cannot be restored, or the previous release does not become healthy,
the helper leaves the application stopped and prints `ROLLBACK_FAILED` instead
of starting an old image against uncertain data. Preserve both archive paths
from that output for manual recovery; `ROLLBACK_OK` still exits non-zero with
the original deployment failure so automation cannot mistake a rollback for a
successful release.

The server has a separate, read-only GitHub Deploy Key scoped only to this
repository. It can fetch release source but cannot push to GitHub. Neither that
key nor the local production key is committed to this repository.

## Adding another trusted computer

Do not copy either private key between computers. Generate a new GitHub SSH key
and a new Alibaba Cloud production SSH key on the additional computer, add only
their public keys to the corresponding destinations, and configure the local
repository to use them. Each trusted computer can then run the same command:

```bash
npm run deploy:production -- --sha <full-40-character-main-commit>
```

Revoking one computer therefore does not affect the others. Remove its GitHub
account key and its public key from the server when the computer is retired or
lost.

## Server layout

```text
/opt/quiet-room/
├── repository.git/          # private bare mirror, owned by deploy
├── git-releases/            # detached immutable worktrees
├── current -> git-releases/…
├── shared/production.env    # production-only settings, never committed
├── shared/calls.env         # optional root:root 0600 calling settings
├── shared/turn-tls/         # persistent optional TURN certificate/key
├── deploy-state/            # current commit and deployment time
└── backups/
    ├── predeploy/            # cold backup before each cutover
    └── continuous/           # verified online backup snapshots
```

The existing named volume `quiet-room_quiet-room-data` remains the production
data source. Neither a Git checkout nor an image rebuild contains message data.

The deployment helper prunes only the oldest known Git worktrees
and `data-*.tar.gz` pre-deployment archives after a successful cutover, keeping
five releases and fourteen rollback archives by default. Continuous/off-host
backups and the active `current` release are never touched. Override the
positive-integer retention counts with `QUIET_ROOM_RELEASE_RETENTION_COUNT` or
`QUIET_ROOM_PREDEPLOY_BACKUP_RETENTION_COUNT` in the server environment; keep
at least one rollback point and monitor disk capacity separately.
`failed-cutover-*.tar.gz` archives are deliberately excluded from automatic
retention because they may contain writes accepted during a failed release.
After an operator reconciles or explicitly discards that data, remove the
archive manually under the same change-control process used for production
data deletion.

## 可选会话管理后台（独立环境来源）

V1 状态通道：基础 Compose 的 `quiet-room-admin-status` 为单独状态卷，备份容器可写、应用只读；镜像预建目录归运行用户所有。只发布有界的白名单摘要，不向应用挂载整个灾备目录。既有备份路径、只读数据挂载、容量及恢复门禁保持。应用环境 `ADMIN_BACKUP_STATUS_FILE` 与备份环境 `BACKUP_ADMIN_STATUS_DIR` 指向该通道；不可读或过期时后台显示未知。普通升级由固定发布入口创建该卷，不需要新增 root helper。

应用默认不开启后台。自动加密备份不依赖管理员登录，后台管理会话/设备/备份元数据、清理会话和公开表情资源库，不能获取恢复码或解密聊天内容。功能和风险边界见 [RECOVERY_BACKUPS.md](./RECOVERY_BACKUPS.md) 与 [MEMES.md](./MEMES.md)。新资源库初始为空，需先启用后台并上架资源。手动上传要求安装新版后台 Nginx 配置，仅精确资源入口允许 70 MiB 请求体（容纳 50 MiB 表情包的 Base64 JSON），其他后台入口保持 64 KiB。本段是部署准备说明，不是发布授权或已安装记录。 2026-09-10 本批已安装 70 MiB 配置并回读，精确提交、摘要和旧配置备份见 [发布记录](RELEASING.md#本次线上发布记录)。

1. 在受信任的交互终端运行 `node scripts/admin-setup.mjs --out /secure/path/admin.json --origin https://admin.mijiu.cloud`（东京；原生产新建绑定时使用 `https://admin.shui.click`）。仅扫描 Google Authenticator 二维码并验证 6 位动态码，不设置管理员密码。脚本拒绝覆盖已有文件，以 0600 权限创建配置。不要把二维码、密码、种子或生成的 JSON 提交、记录到工单或终端日志。
2. 在服务器保护目录放置配置，例如 `/opt/quiet-room/shared/admin.json`。运行时应用为 Node 镜像的 `node` 用户（默认 UID/GID 1000，部署前核实），配置须可由该 UID 读取且为 0600；目录由 root 管理且不可被普通用户写入。容器通过单文件只读 bind mount 获取它，备份容器不挂载该文件。不要将它放在 `/app/data`、Git release 目录或公开静态目录内。
3. 将含 `QUIET_ROOM_ADMIN_CONFIG=/opt/quiet-room/shared/admin.json` 和精确 `ADMIN_ORIGIN=https://admin.mijiu.cloud`（东京）或 `ADMIN_ORIGIN=https://admin.shui.click`（原生产）的管理员环境文件放到 `/opt/quiet-room/shared/admin.env`，root:root、0600；本例路径需与实际受限配置相符。不要在该文件中放恢复码或用户秘密。它与 `production.env`、可选 `calls.env` 分开，由 Compose 解析，不作为 shell 脚本执行。
4. 为对应精确域名配置 DNS、可信证书及经过验证的自动续期。按既有独立特权安装流程部署 `deploy/nginx-admin.mijiu.cloud.conf`（东京）或 `deploy/nginx-admin.shui.click.conf`（原生产）并检查 Nginx。后台所有路径须受同一 `/var/lib/quiet-room-deploy/maintenance` 标记保护，且该域名不能开放应用 `/ws`。它不改变 `ai.shui.click` 的 WebAuthn RP ID、来源或本机数据位置。
5. 独立审查并安装当前 `deploy/server/quiet-room-deploy`。持久 `admin.env` 存在时，它自动合并 `compose.admin.yaml`，将管理员配置只读挂载至 `/run/quiet-room-admin.json`。已启用状态记录到 `deploy-state/admin-enabled`，后续版本及回滚都保留该覆盖。已启用而缺配置、配置权限不安全或缺新/旧覆盖时，停机前拒绝发布。首次启用失败可回滚到原本无后台的版本。
6. 正式启用依旧必须先合并、明确完整目标提交和用户发布授权，再运行 `RELEASING.md` 的固定入口。部署前验证 Compose 配置，禁止打印已解析的秘密。维护门实际探测使用对应 `ADMIN_ORIGIN` 的 `/admin-api/rooms`，必须返回 503；缺 DNS/TLS/代理门时拒绝切换。上线后单独验收 HTTPS 登录、TOTP、元数据、退出、来源隔离及配置挂载权限。

2026-10-29 用户确认的目标为原生产 `admin.shui.click`、东京 `admin.mijiu.cloud`，仅准备，实际启用以精确发布记录为准。现有 `admin.mijiu.cloud` 曾属于原生产，不能提前改 DNS：先准备原生产新来源的证书与站点，在获批窗口切换其显式 `ADMIN_ORIGIN` 并验证，再把原域名迁到东京并首次启用。迁移不转发会话 Cookie；两个后台独立验证器。原生产保留原绑定，东京绑定须独立回验。首次启用回滚保持之前关闭状态；不得用 v2 配置回滚到只支持 v1 的旧应用。

家庭运营站可独立使用 `https://ops.mijiu.cloud`。东京托管此域名的 TLS，并按 [东京后台配置](deploy/nginx-ops.mijiu.cloud.conf) 将请求转到现有 Tailscale FRP 回环入口。家庭端采用 [家庭网关配置](deploy/home/gateway.conf) 的独立虚拟主机，将精确 Host 转给本机应用，并在家庭维护标记存在时拦截整个后台。原 `admin.mijiu.cloud` 仍依赖它现有部署的来源和验证器。

启用家庭站后台时，先验证新域名的东京 DNS、证书及续期。后台同现有站点共用 HTTPS 和 Tailscale 隧道。对东京 Nginx 和家庭网关分别测试配置，通过后才加载。后台配置以 `ADMIN_ORIGIN=https://ops.mijiu.cloud` 绑定家庭站，`ADMIN_ROOM_ANALYTICS=1` 开启运营看板。用新验证器在新后台完成登录，检查汇总属于家庭站。按固定发布流程在真实维护窗口验证后台请求返回 503。

管理员 JSON 不随数据卷冷备份回滚；常规升级不会重新生成验证器。2026-10-29 代码改为仅验证 TOTP；原生产 v1 配置必须原样保留，旧 salt/hash 不再参与认证但仍属于持久化计数器身份。新绑定生成 v2 配置，两环境必须独立。更换管理员配置须通过受信任主机维护，重启进程使现有管理会话失效。先保管好独立的验证器应急副本；忘记管理员因素只能在主机上重新设置管理员，不构成用户聊天恢复途径。不要通过删除 `admin.env` 临时停用已启用的后台；有意停用需在独立维护中关闭 vhost、移除覆盖并同步状态，正常发布遇到文件意外丢失将失败关闭。

## Message-window deployment compatibility

Before enabling the message window, install the reviewed helper from the exact release candidate using the existing root-owned-helper procedure. Its read-only prebuild guard rejects releases without `server/storage-capabilities.json` once any room has enabled the window. This protects existing signed gap/epoch semantics; do not bypass it by removing the marker or restoring a database after traffic opened. The initial guarded cutover retains the existing cold-backup rollback boundary. Set the persistent backup retention override to three and verify a new restore point; a Compose default does not override an existing production environment value. Full rollout and capacity conditions are in the [storage contract](docs/requirements/2026-09-24-storage-calls/storage-contract.md).

### Protected cloud image transport

The manual `publish.yml` workflow uses the existing production environment and OIDC role.
After full CI image validation, an invocation on the fixed SAS instance generates a one-use RSA
recipient as `admin`. The runner seals the short-lived artifact ticket and verified manifest with
OpenSSL CMS (AES-256 and RSA-OAEP/SHA-256). Only the public certificate and sealed envelope travel
through the command service. The target claims and unlinks its private key before decrypting.
On Linux the key resides in a per-user 0700 directory in `/dev/shm`, expires after five minutes,
and an interrupted preparation's expired key file is removed on the next preparation. The age check
also rejects an expired key at consumption time. The publisher bounds the complete command to
18,000 bytes after Base64 expansion, including the envelope and output markers. SWAS accepts text
for the command. Its result documentation describes UTF-8 output and shows an encoded example.
Either representation must contain both markers bound to the current phase and invocation before
the publisher validates the certificate, deployment receipt or readback fields. A release
requires Python 3.6 or later and OpenSSL with CMS support on the target. The preflight records
the target Python version in the redacted receipt. Failure to prepare or decrypt the
recipient stops the workflow before the helper can start. A bounded ZIP range reader streams the
image directly into the installed helper; it writes no ZIP or gzip staging copy on the host.
Docker image storage/import overhead and cold backups still require capacity. Existing disk
preflight, retention and the disabled builder-prune policy remain unchanged.

The helper's optional fourth argument is the exact previous production SHA. It is checked
under the existing deployment lock, followed by a forward ancestry check. Install this reviewed
helper separately using the atomic procedure above; `--describe` reports
`expectedPreviousProtocol:1`. Ordinary three-argument publishers remain compatible.
The production workflow never installs its own privileged helper or changes RAM policies.
Its doctor mode verifies the actual RunCommand/DescribeInvocationResult permission before deployment.

### Optional Tokyo visitor pixel

Set `LEAD_PIXEL_CONNECTION` and `LEAD_PIXEL_KEY` together in the Tokyo deployment’s private `shared/production.env`. Leave both unset on ai.shui.click. Compose passes the pair only to the application service. The server validates the pair at startup and serves the browser bootstrap only for the mijiu.cloud host. The shared frontend build contains neither value. Removing the pair and recreating the application service disables collection at the next document load.
