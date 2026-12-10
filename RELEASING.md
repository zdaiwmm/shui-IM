# Quiet Room 固定发布流程

发布准备先按[上线复用合并结果](docs/workflows/publish-efficiency.md#上线复用合并结果)核对生产到候选的累计差异、精确 main CI 与同轮镜像。记录全量或专项结论，匹配时直接复用；每个环境仍须预检及独立回读。

跨设备操作见[GitHub 双站发布与独立回读](docs/requirements/2026-11-09-cross-device-release/README.md)。

## 主站保险箱相册与文件改造（2026-12-10）

<a id="release-gallery-20261210"></a>

`production`（`ai.shui.click`）已从 `931a526a7ee90c8d71fb7b2f60001cf2705ce4c8`（`2026.12.09.1`）切换到用户确认的 `ad9a72bbbe4ab413a88b9de90ecef2c56e10f2fc`（`2026.12.09.2`）。创建者保险箱现使用原版玻璃分类切换条与添加菜单，照片和视频按日期分组，文件仍通过原有加密流程选择与打开。[相册 PR #586](https://github.com/zdaiwmm/shui-IM/pull/586)

合并提交与本地验证候选文件树一致。1,474 项单元与集成测试通过，4 项跳过，101 个浏览器入口全部通过。精确 main 全量 CI 通过，使用同轮 `linux/amd64` 镜像 `sha256:ee83733c624043e9d95e82f1445e38eaf244706b5573eb3e8ccd826e7065288b`，归档 `202879756` 字节，SHA-256 为 `99cffb5e92a5ad7f66748380711c3b7ef75934d052cf42c924ccb6eee6d5829e`。[主线 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/48380801578/attempts/1)

受保护的只读预检返回 `PREFLIGHT_OK`。固定入口仅执行一次正式切换，北京时间 **08:55:57** 返回 `DEPLOY_VERIFIED`。切换期间公开版本接口曾短暂返回 502，随后恢复 HTTP 200 和 `no-cache`，版本为 `2026.12.09.2`。首页返回 200，所引用的样式含新相册切换条与菜单。数据库、存储均健康，新建 WebSocket 握手成功并以 1000 正常关闭。[预检](https://github.com/zdaiwmm/shui-IM/actions/runs/48384138349) · [正式发布](https://github.com/zdaiwmm/shui-IM/actions/runs/48443119295)

本机独立回读在 SSH 连接阶段超时，随后对同一 SHA 执行独立云端只读回读。云端确认批次 `20261210T005043Z-ad9a72bbbe4a`、运行 SHA 和镜像均匹配，维护门已解除，应用为 `healthy`，TURN 正在运行。备份容器正在运行，探针最终为 `unhealthy`。北京时间 **09:01:03** 回读停在 `backup-readiness`，状态为 `READBACK_REQUIRED`。上一版亦有此项阻塞。待备份通路恢复并取得新鲜校验回执后，仅续跑此提交的独立回读，工作树保留至回读完成。物理 iPhone Safari 尚待真机验收。[独立回读](https://github.com/zdaiwmm/shui-IM/actions/runs/48444144536)

## 主站视觉精修与链接视频修复已切换，备份健康待恢复（2026-12-09）

<a id="release-main-visual-polish-20261209"></a>

本次用户确认只发布 `production`（`ai.shui.click`）的应用提交 `931a526a7ee90c8d71fb7b2f60001cf2705ce4c8`（版本 `2026.12.09.1`），从前版 `3d540b3b196e4d664e021bb203c0bae219cd0b03`（`2026.12.08.2`）升级。本批纳入链接视频修复 [PR #578](https://github.com/zdaiwmm/shui-IM/pull/578)、版本号准备 [PR #581](https://github.com/zdaiwmm/shui-IM/pull/581) 与主应用四批次视觉精修（[PR #579](https://github.com/zdaiwmm/shui-IM/pull/579) · [PR #582](https://github.com/zdaiwmm/shui-IM/pull/582) · [PR #583](https://github.com/zdaiwmm/shui-IM/pull/583) · [PR #584](https://github.com/zdaiwmm/shui-IM/pull/584)），以及其间合入的发布工具与 12 月 8 日对账提交（#575、#576、#577）。后台页面与家庭站均不在本次发布范围。

[精确 main 全量 CI 第 1 轮](https://github.com/zdaiwmm/shui-IM/actions/runs/48259575813/attempts/1)（`Full application verification`）全部通过。发布使用同轮 `linux/amd64` 产物 `16262167728`，归档 `195492984` 字节、SHA-256 `d3e3d4f745850793ad8ac313f10afac8f20d479a789e9554a83707a1445c29aa`，镜像 `sha256:f0e65df2b2262a2d0a7a1445e690ec081e70ba0ee1460947f9f94f11c10a3bc2`。

本机 `deploy:doctor` 在主站直连 SSH TCP/22 超时。经用户授权放行 `production` 环境后，固定受保护云端入口仅执行一次切换，批次 `20261209T103416Z`，北京时间 **18:40:26** 取得精确 `DEPLOY_VERIFIED`。[云端发布回执](https://github.com/zdaiwmm/shui-IM/actions/runs/48262010562)

[独立云端回读](https://github.com/zdaiwmm/shui-IM/actions/runs/48283625237)确认线上提交为 `931a526a7ee90c8d71fb7b2f60001cf2705ce4c8`、版本目录 `/opt/quiet-room/git-releases/20261209T103416Z-931a526a7ee9`、维护门 `absent`、应用与 TURN 容器运行中、应用健康 `healthy`，且应用与备份容器镜像均匹配 `sha256:f0e65df2b2262a2d0a7a1445e690ec081e70ba0ee1460947f9f94f11c10a3bc2`。备份容器运行中，经 13 次探针轮询后由 `starting` 变为 `unhealthy`，北京时间 **18:45:27** 止于 `backup-readiness`（耗时 227506 ms）。另行从公网核对 `/release.json` 返回 HTTP 200、`Cache-Control: no-cache` 与 `{"id":"2026.12.09.1"}`，`/api/health` 返回 `{"ok":true,"database":true,"storage":true}`，首页返回 HTTP 200，新建 `wss://ai.shui.click/ws` 握手及正常关闭均通过。

当前状态为 `READBACK_REQUIRED`（沿用 12 月 3 日、12 月 8 日既有备份探针 `unhealthy` 阻塞，切换前同日独立回读 [Run 48255853144](https://github.com/zdaiwmm/shui-IM/actions/runs/48255853144) 亦确认该状态）。待恢复备份通路并取得新鲜落盘校验回执后，仅对同一提交续跑只读回读，不重复切换。物理 iPhone / iOS 27 / Safari 真机验收待完成，家庭站未发布。

## 主站 12 月审计整改发布（2026-12-08）

<a id="release-main-audit-20261208"></a>

本次确认只覆盖 production／ai.shui.click 的应用提交 `3d540b3b196e4d664e021bb203c0bae219cd0b03`，版本 `2026.12.08.2`，前版为 `2b32ce98537f7d1d95c36ed022820b8f109d2bbe`。发布采用[精确 main CI 的第一次运行](https://github.com/zdaiwmm/shui-IM/actions/runs/48038906646/attempts/1)及同轮 amd64 镜像 `sha256:c8a1fc40e5fed84b5f91fde490a3c6ffc511c0d5a4263fc3dbc6da4728d86bbb`。本批应用、发布工具和待现场实施项见[整改记录](docs/requirements/2026-12-08-audit-remediation/README.md)。

[首次运行](https://github.com/zdaiwmm/shui-IM/actions/runs/48042830982)止于准备制品票据证书，未提交切换命令。[前版独立回读](https://github.com/zdaiwmm/shui-IM/actions/runs/48043674792)确认应用健康且维护门解除。Python 3.6 兼容修复经[工具 PR #575](https://github.com/zdaiwmm/shui-IM/pull/575)交付，[主站预检](https://github.com/zdaiwmm/shui-IM/actions/runs/48044692032)回读到目标 Python 3.6.8。

[第二次运行](https://github.com/zdaiwmm/shui-IM/actions/runs/48044878977)通过票据阶段并提交一次部署命令，外层查询云调用状态时报错。19:01 的[独立采样](https://github.com/zdaiwmm/shui-IM/actions/runs/48045463524)观察到维护门已设置、旧容器已停止、目标镜像已导入。北京时间 19:04:25 从公网核对版本 ID、HTTPS／数据库／存储健康，以及一条新建 WebSocket 连接，均通过。

北京时间 19:09:29 [按原调用 ID 只读复核](https://github.com/zdaiwmm/shui-IM/actions/runs/48046849627)，取回 `ORIGINAL_DEPLOY_OK`。原云命令为 Success、退出码 0，完整输出中的 `DEPLOY_OK` 和 `STREAM_VERIFIED` 均匹配应用 SHA、批次 `20261208T105841Z` 和 CI 镜像。原 GitHub 发布运行仍为失败，未取得外层 `DEPLOY_VERIFIED`。该批次的切换前冷备与Mac 接收器定期备份分别计证。

[目标提交的独立回读](https://github.com/zdaiwmm/shui-IM/actions/runs/48046025400)确认线上 SHA、目标镜像、应用健康以及维护门解除。备份容器已启动，等待 13 次后探针为 unhealthy，北京时间 19:08:37 止于 backup-readiness。状态为 `READBACK_REQUIRED`。Mac 接收器最近成功验证是 11 月 20 日 17:22，本机至主站既有维护 SSH 的 TCP/22 连接超时。恢复原受控连接并取得新鲜落盘校验回执后，仅续跑该 SHA 的独立回读。

本次只发布主站应用。主站特权回滚 helper、网关／Nginx 配置、Mac 接收器安装及独立 AIX 服务各自需要单独实施。家庭站未发布。

## 主站链接视频恢复修复已切换，备份健康待恢复（2026-12-03）
<a id="release-stuck-link-transfer-20261203"></a>

主站 `ai.shui.click` 从 `85de8c0bbee1cee0a97b7037f78f4ca6ceb47cea` 切换到用户确认的 `2b32ce98537f7d1d95c36ed022820b8f109d2bbe`（`2026.12.03.1`）。失败的链接视频可取消或重试，取消当前恢复项后继续处理其他待传视频。本批还升级了 WebSocket 依赖。精确 main 全量 CI 第一次通过，生产使用同轮 amd64 产物 `15685115887`。[实现 #570](https://github.com/zdaiwmm/shui-IM/pull/570) · [精确 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/47032358429/attempts/1)

本机入口在 SSH 只读预检时断开。受保护云端入口实际切换一次，批次 `20261203T065042Z`，北京时间 **14:57:04** 取得精确 `DEPLOY_VERIFIED`。独立回读确认线上 SHA、应用健康、维护门解除和目标镜像 `sha256:5c8d5751ec5fc90627223784d5feb66964999dcee76a83fc59023d3876488fc1`。备份容器运行中，探针由 starting 变为 unhealthy，**15:02:04** 回读止于 backup-readiness。另行核对公开版本、HTTPS、数据库、存储和新建 WebSocket 通过。[发布回执](https://github.com/zdaiwmm/shui-IM/actions/runs/47052970572) · [独立回读](https://github.com/zdaiwmm/shui-IM/actions/runs/47054068559)

该批次当时为 `READBACK_REQUIRED`。12 月 8 日切换前再次独立核对时，备份探针仍为 unhealthy，未取得该旧 SHA 的成功回读。后续完整验收针对当前在服提交。物理 iPhone 上的原任务待用户验收。

## 密室运营转化与留存修复已发布到家庭站（2026-11-24）
<a id="release-mijiu-live-conversion-20261124"></a>

用户确认将 `8ac2a9eb21974333625c0fa630e9e5ef15296382`（`2026.11.24.1`）发布到 `home-frp`，覆盖 `mijiu.cloud` 和 `ops.mijiu.cloud`。新建转化和 24 小时加入率在达成时计入，仍在观察的密室单列。D1、D7、D30 回访单列当日进度，正式留存在当天结束后结算。[看板修复 #567](https://github.com/zdaiwmm/shui-IM/pull/567) · [发布准备 #568](https://github.com/zdaiwmm/shui-IM/pull/568)

[精确 main 全量 CI 第 2 轮](https://github.com/zdaiwmm/shui-IM/actions/runs/45350680066/attempts/2) 通过。采用同轮 `linux/amd64` 产物 `14902830303`，镜像 `sha256:0b8c5b74abb8f53ff0cd1b634cb06f5f1ca3a856d99f9583f35a35e2480e8125`，归档摘要 `97c932c7894e235619e46d7821ef42508bfcd97581b08145e3bf4b7245910e4a`。上一轮 SSH 公钥认证成功，受限发布入口因许可仍绑定旧版三项值而返回 `64`。17:22 独立回读确认旧版 `6d24f925f37ebfa535db869924c901f944a49d60` 健康运行、维护门已解除。按本次授权原子更新三项许可并回读确认后，发布机重新通过预检。

固定本机入口实际切换一次，批次 `20261124T093619Z`。镜像导入完成后关闭访客及后台流量并校验冷备份。北京时间 **18:11:54** 取得 `DEPLOY_VERIFIED`，固定入口共耗时 2341526 毫秒。北京时间 **18:12:17** 独立取得同一提交的 `READBACK_OK`。应用和备份均健康，维护门已解除，HTTPS、数据库、存储、6 份公开与容器资源摘要及新 WebSocket 均通过。

公网版本为 `2026.11.24.1`。后台登录页返回 200，未登录统计接口返回 401，访客域名的同一路径返回 404。本批未执行后台动态码登录后的浏览器验收或物理 iPhone 验收。两份脱敏回执及首轮失败证据保存在本机 Git 公共目录的 `quiet-room-deliveries/evidence/mijiu-live-conversion-home-frp-20261124/`。

## 密室运营看板已发布到家庭站（2026-11-23）
<a id="release-mijiu-room-analytics-20261123"></a>

用户确认将 `6d24f925f37ebfa535db869924c901f944a49d60`（`2026.11.23.1`）发布到 `home-frp`（mijiu.cloud），并开启独立动态码后台 `https://ops.mijiu.cloud`。本批包含密室转化、发言、留存和功能使用看板，以及从家庭站旧版起累计的视频、链接卡片和 X 长文阅读更新。[看板 #563](https://github.com/zdaiwmm/shui-IM/pull/563) · [发布准备 #564](https://github.com/zdaiwmm/shui-IM/pull/564)

精确 main 全量 CI 第三轮通过，前两轮分别记录浏览器用例失败。使用同轮 `linux/amd64` 产物 `14812474968`，镜像 `sha256:f2d480b98dcca7b2885f4d54ff4c6c488c256a197f18942dcbc95b632538810b`，归档摘要 `91c63686fabae43040108a5831882911c940ff32e062c3aac50936c76cee6856`。[精确 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/45160387635/attempts/3)

固定本机入口从 `a591e8fa163aa4b104614811c548d5586cf90920` 切换一次，批次 `20261123T115853Z`。新后台域名解析、HTTPS 和家庭网关均已核验。独立证书的 HTTP-01 模拟续期及 Nginx 重载钩子验收通过。固定发布验证了访客及后台维护门和冷备份，取得 `DEPLOY_VERIFIED`，外层耗时 117810 毫秒。独立回读首轮因 SSH 超时结束，仅重试回读，20:01:10 取得 `READBACK_OK`（24714 毫秒）。应用和备份均健康，维护门已解除，家庭站通话覆盖关闭。公开版本、数据库与存储健康、六份公开与容器资源摘要及新建 WebSocket 一致。[只读回读工具 #565](https://github.com/zdaiwmm/shui-IM/pull/565)

后台首页返回 200，未登录统计接口返回 401，访客域名访问该接口返回 404。生产容器内对同一 SQLite 快照做只读核对，30 天看板存量与房间记录一致，有实际房间记录。浏览器动态码登录和看板验收待完成。实体 iPhone 未在本批验证。看板口径及历史缺口见[需求记录](docs/requirements/2026-11-23-mijiu-room-analytics/README.md)。

## X 长文阅读与封面已发布到主站（2026-11-19）
<a id="release-x-article-reader-20261119-4"></a>

用户确认将 `85de8c0bbee1cee0a97b7037f78f4ca6ceb47cea`（`2026.11.19.4`）发布到主站 `ai.shui.click`，并同步更新 mijiu-server 的独立 AIX 服务。阅读器先显示卡片已有的摘要与封面，正文独立返回，图片在原位置补齐。新生成的长文卡片显示封面。YouTube 上线按此前确认暂缓。[实现 #559](https://github.com/zdaiwmm/shui-IM/pull/559) · [测试 #560](https://github.com/zdaiwmm/shui-IM/pull/560)

精确 main 全量 CI 第一次通过，发布使用同轮 `linux/amd64` 产物 `14538185084`。AIX 先切换到同一提交，独立核对运行容器的代码挂载、模块摘要及回环与公网 HTTP 204。主站随后通过固定本机入口完成批次 `20261119T143050Z` 的一次切换，校验冷备份并返回同一提交的 `DEPLOY_VERIFIED`。[精确 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/44538484111/attempts/1)

北京时间 **22:36:46** 独立取得 `READBACK_OK`。应用和备份均健康，TURN 正常运行，维护门解除。实际镜像为 `sha256:95013183c95f6e97558f8cfa9a9e75d25fac20390aef80ca2b1322914cf53be8`，HTTPS、数据库、存储、公开与容器资源摘要以及新建 WebSocket 均通过。

生产隔离聊天以桌面 Chrome 移动视口验收公开样本。首轮等待卡片封面超时，复验确认主站预览返回封面且接收端正常显示。纯正文和带图的完整文章请求分别返回 200，阅读器显示正文和公开嵌入帖照片，可独立滚动和关闭。原有双视频均实际起播，每段各收到三次 HTTP 206，切页释放上一段播放器。物理 iPhone 待验证。[X 长文需求与验证范围](docs/requirements/2026-11-18-x-post-chat-card/README.md)

## 11 月 19 日聊天卡片批次已发布到主站
<a id="release-link-cards-20261119-3"></a>

用户确认将 `2b207fd714230c68159695e403d1558623e9cca1`（`2026.11.19.3`）发布到主站 `production`（ai.shui.click）和家庭站 `home-frp`（mijiu.cloud），并部署 mijiu-server 上的 AIX。本批包含 X 长文阅读和发送后卡片预览、X 视频启动和气泡内控件、YouTube／Shorts 卡片及可选点播。[实现 #553](https://github.com/zdaiwmm/shui-IM/pull/553) · [实现 #554](https://github.com/zdaiwmm/shui-IM/pull/554) · [实现 #555](https://github.com/zdaiwmm/shui-IM/pull/555) · [发布准备 #556](https://github.com/zdaiwmm/shui-IM/pull/556)

精确 main 全量 CI 第 1 次运行通过。发布使用同轮 `linux/amd64` 产物 `14519336766`。主站经既有 GitHub production 审核，云端只读预检返回 `PREFLIGHT_OK`。本批只发起一次正式切换，2026-11-19 北京时间 **18:49:06** 返回同一提交的 `DEPLOY_VERIFIED`。[精确 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/44504704394/attempts/1) · [只读预检](https://github.com/zdaiwmm/shui-IM/actions/runs/44507675511) · [正式发布](https://github.com/zdaiwmm/shui-IM/actions/runs/44508131385)

北京时间 **18:52:24** 独立取得同一提交的 `READBACK_OK`，耗时 21932 ms。线上状态、镜像、HTTPS 健康、公开与容器资源摘要及新建 WebSocket 均通过。[独立回读](https://github.com/zdaiwmm/shui-IM/actions/runs/44509416953)

家庭站的本机只读预检在 SSH 连接阶段返回 `Operation not permitted`，未进入切换。

mijiu-server 的独立 AIX 服务已切换到同一提交。切换前在独立回环端口验证公开 X 长文和双视频的真实上游响应。切换后独立核对运行容器的代码挂载，以及回环与公网健康均返回 204。主站隔离聊天的桌面 Chrome 移动尺寸验收中，接收端可展开、滚动和关闭 X 长文，正文图片加载成功。原有双视频点播均实际起播，各收到三次 HTTP 206，切页释放上一段播放器。

接收端阻断 YouTube 及其媒体、封面域名后，主站的 YouTube 预览请求返回 `503 YOUTUBE_UNAVAILABLE`，公网 AIX 查询入口返回 404。此次线上验收未能播放 YouTube。两站 YouTube 点播启用仍待完成。禁止浏览器直连 YouTube 和媒体源的模拟播放验证已通过。[YouTube 验收与接入限制](docs/requirements/2026-11-19-youtube-chat-card/README.md)

## FxTwitter 查帖与 X 卡片点播已发布到主站（2026-11-19）
<a id="release-aix-fxtwitter-20261119"></a>

用户确认将 `a893d3d7a1c8ffed3f1a7922b2813cee2ef5f32d`（`2026.11.19.1`）发布到 `ai.shui.click`，并启用 `aix.shui.click` 的正式点播。主站此前运行 `6ae5ac5faae4cc8bda11c773f3d3584e3bdc82b8`。AIX 使用 FxTwitter 查询公开帖子，通过短期票据按需转发 X CDN 视频。无需 X API Bearer Token。[实现 PR #551](https://github.com/zdaiwmm/shui-IM/pull/551)

精确 main 全量 CI 第一次通过。固定本机发布入口使用同轮 `linux/amd64` 产物 `14497064901`。运行镜像 ID 为 `sha256:659e9f33682975ad923c8d21a4c75f44199b0612e4c00edeebbe6c553928d37d`。批次 `20261119T042253Z` 校验冷备份后完成一次切换，返回 `DEPLOY_VERIFIED`。[精确 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/44455361888/attempts/1)

北京时间 **12:28:30** 独立取得 `READBACK_OK`。应用和备份健康，维护门解除。镜像、HTTPS、数据库、存储、公开和容器资源摘要及新 WebSocket 已核对。主站页面的 `media-src` 包含 AIX 公网来源。

正式 AIX 公网健康返回 204。上线后，桌面 Chrome 在手机尺寸下运行隔离聊天，使用生产容器中的真实网关及 `aix.shui.click`。双视频卡片可左右滑动，点击前未请求视频，两段视频均播放且各收到三次 206。切页释放前一段播放器。真实聊天未写入测试消息，物理 iPhone 原生全屏待验。发布与验证证据保存在公共 Git 目录下的 `quiet-room-deliveries/evidence/aix-fxtwitter-20261119/`。[需求与接入边界](docs/requirements/2026-11-18-x-post-chat-card/README.md)

## X 帖子卡片代码已发布到主站（2026-11-19）
<a id="release-x-post-card-20261119"></a>

用户确认将 `6ae5ac5faae4cc8bda11c773f3d3584e3bdc82b8`（`2026.11.18.2`）发布到 production 的 `ai.shui.click`。本批从 `b4d9d08884c1c3d486b1af35c1bbc7ca1eb7fd70` 升级，包含 X 卡片的气泡内全文、内嵌点播、原生全屏入口及多视频弱化分页。[实现 PR #547](https://github.com/zdaiwmm/shui-IM/pull/547)

精确 main 全量 CI 第 1 次运行通过。使用同轮 `linux/amd64` 镜像产物 `14447380654`，运行镜像 ID 为 `sha256:3c135172954c83af015f08a18d3179548cbe75ef95234f8569661fc5b55dceb8`。云端只读预检等待审批时取消，本机固定方案只读预检通过后执行一次正式切换。[精确 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/44346510073/attempts/1)

发布批次 `20261119T015308Z` 取得 `DEPLOY_VERIFIED`。北京时间 **09:58:32** 独立取得 `READBACK_OK`（2889 ms）。应用和备份运行且健康，TURN 在运行，维护门已解除。实际镜像、HTTPS、数据库、存储、公开和容器资源摘要及新建 WebSocket 均通过。公开 `/release.json` 返回 HTTP 200、`Cache-Control: no-cache` 和版本 `2026.11.18.2`。

此批发布时 X 卡片开关关闭。家庭机已暂存该批独立 AIX 代码并核对摘要。正式 AIX 查帖和点播在下一批启用。[后续发布记录](#release-aix-fxtwitter-20261119)

## Safari 大视频查看器已发布到主站（2026-11-18）
<a id="release-safari-large-video-viewer-20261118"></a>

用户确认将 `b4d9d08884c1c3d486b1af35c1bbc7ca1eb7fd70`（`2026.11.18.1`）发布到 production 的 `ai.shui.click`。本批从 `e8d4136215ec92aa155e0cfd697d1b22716cfd56` 升级，纳入大视频查看器的读取取消与原件释放。[修复 PR #545](https://github.com/zdaiwmm/shui-IM/pull/545)

精确 main full CI 第 1 次运行通过。发布使用同轮 `linux/amd64` 产物 `14396082287`。镜像 ID 为 `sha256:14305b5a57546008bdf917db31d7033b1a2f89a3ceff29a3047f268d426bfd51`。归档为 `195131065` 字节，SHA-256 为 `c271240c010cf1aea3aefdd4312ba4024b38694d1f3276242e28fb8abb96f41d`。[CI 运行 44233339073](https://github.com/zdaiwmm/shui-IM/actions/runs/44233339073/attempts/1)

主站预检通过。本机固定入口 `node scripts/publish.mjs --environment production --sha <SHA>` 执行一次切换，批次 `20261118T061835Z`，取得 `DEPLOY_VERIFIED`。北京时间 **14:25:08**，独立回读取得同一 SHA 的 `READBACK_OK`，耗时 25890 ms。应用和备份均在运行且健康，TURN 在运行，维护模式已解除。线上镜像、HTTPS、数据库、存储、六个公开资源与容器内文件摘要、新建 WebSocket 均通过。公开 `/release.json` 返回 HTTP 200、`Cache-Control: no-cache` 和版本 `2026.11.18.1`。

本次发布范围为主站。桌面原生 Safari 已通过 701.2 MiB 测试视频的播放、跳转、关闭和重开验证。用户原视频及物理 iPhone Safari 待复测。[验证范围与结果](docs/requirements/2026-11-17-video-update-regressions/README.md#safari-大视频播放续查2026-11-18)

## 视频重发空间与失败标签：主站已发布并独立回读（2026-11-18）
<a id="release-video-resend-quota-20261118"></a>

用户在本聊天确认完整应用 `e8d4136215ec92aa155e0cfd697d1b22716cfd56`／`2026.11.17.5` 发布至 production／ai.shui.click，包含本次 GitHub production 环境审核。本批从 `f51ff05b5f3e1998287bc391a0959a431b66c3af` 升级，纳入 [PR #542](https://github.com/zdaiwmm/shui-IM/pull/542) 的已确认视频原附件复用、配额失败重试恢复与失败标签居中；家庭站不在范围。原生 Safari／物理 iPhone 及用户原视频播放崩溃仍未验收。

风险 full，源 `20e5c8002ec3fa0fb684ca7100889a64e54fe461` 与应用 main 同树，本地构建、1,359 项单测及 99／99 浏览器入口通过；[精确 main CI 44113680099](https://github.com/zdaiwmm/shui-IM/actions/runs/44113680099) attempt 1 全部成功。PR 首轮既有回应 FLIP 断言失败、同提交第二轮成功的记录保留。无新增依赖、数据库迁移、Compose 或 helper 变更，没有提高配额或清理服务端附件。

[云端只读预检 44131613842](https://github.com/zdaiwmm/shui-IM/actions/runs/44131613842) 取得 PREFLIGHT_OK。随后 [44131968590](https://github.com/zdaiwmm/shui-IM/actions/runs/44131968590) 与一次有界重试 [44132856299](https://github.com/zdaiwmm/shui-IM/actions/runs/44132856299) 均在 GitHub CLI 步骤退出；两份回执只有成功的只读 preflight 调用，未提交 deploy 命令。旧版独立回读通过后，改用仓库支持的 `node scripts/publish.mjs --environment production --sha <同一完整SHA>`。该固定入口完成精确 CI、隔离克隆和镜像校验，仅执行一次服务器部署，取得 DEPLOY_VERIFIED。

北京时间 **2026-11-18 01:20:00** 同 SHA 独立 READBACK_OK（3100ms）。批次 `20261117T171334Z`，应用与备份 running／healthy，TURN running／探针 none，维护门 absent；SHA、镜像、HTTPS／数据库／存储、公开与容器资源及新 WebSocket 均通过。公开 `/release.json` 另核对为 HTTP 200／no-cache、ID `2026.11.17.5`。

采用同轮 linux/amd64 产物 `14341124422`，镜像 `sha256:70ff548483f550cb16e781176818500c826c82fa0fe424a565ea84031faa3fe8`，归档 195130359 字节、SHA-256 `6103f3bc821d3705eee9be3805ef545d9b4c5273bf7fb4fc700d6c948c0cbba6`。本机固定入口总耗时 659271ms，镜像获取校验 246780ms，服务器冷备份 211000ms；没有跳过备份或缩减门禁。脱敏候选、两份切换前失败回执、镜像、精确成功回执与独立回读保存在公共 Git 目录 `quiet-room-deliveries/evidence/verified-video-resend-production-20261118/`。文档对账在第二独立工作树完成，不触发再次发布。

## 窄窗发送与视频重发：主站已切换并独立回读（2026-11-17）
<a id="release-narrow-safari-resend-20261117"></a>

用户在本聊天看到完整提交、版本、目标、CI 与未验证项后回复「确认」，授权 `f51ff05b5f3e1998287bc391a0959a431b66c3af`／`2026.11.17.4` 发布至 production／ai.shui.click，并批准本次预检及同提交发布的既有 GitHub production 审核。本批从 `467e6957985f45f90bb3c862895a5a180583e7ff` 升级，纳入 [PR #540](https://github.com/zdaiwmm/shui-IM/pull/540) 的窄桌面多行发送回弹与已发送本机视频再次发送。长视频原生 Safari 崩溃没有宣称修复；家庭站不在本次范围。

风险 full，源 `87e822174af0293df2f28a1c3910eccc321f403e` 与应用 main 同树，本地构建、1,359 项单测及 98／98 浏览器入口通过。[精确 main CI 44083438208](https://github.com/zdaiwmm/shui-IM/actions/runs/44083438208/attempts/2) attempt 2 完整通过。首轮在既有 frontend-lifecycle 回应 FLIP 动画断言失败，同树本地与 PR 已通过，保留失败后整轮原样重跑，没有修改代码或断言。无新增依赖、服务端数据库迁移、Compose 或 helper 变更。

[云端只读预检 44088721197](https://github.com/zdaiwmm/shui-IM/actions/runs/44088721197) 取得 PREFLIGHT_OK。[正式云端运行 44092109333](https://github.com/zdaiwmm/shui-IM/actions/runs/44092109333) 只提交一次部署命令，随后 aliyun 结果查询返回 `CLOUD_COMMAND_FAILED`／`serviceCode=unavailable`，工作流失败，外层没有取得 DEPLOY_VERIFIED。失败回执仍为命令已提交，不能据此判定服务器命令已停止。首次独立回读捕获维护中的旧元数据；确认原发布进程结束后，仅重跑同 SHA 的只读回读，于北京时间 **21:32:18** 取得 READBACK_OK（3270ms），确认服务器已完成切换。没有派发第二次部署，也没有恢复旧数据。

线上批次为 `20261117T132422Z`。应用与备份 running／healthy，TURN running／探针 none，维护门 absent；精确 SHA、镜像、HTTPS／数据库／存储、公开及容器资源摘要与新 WebSocket 均通过。公开 `/release.json` 另核对为 HTTP 200／no-cache、ID `2026.11.17.4`。主站采用同轮 linux/amd64 产物 `14330570447`，镜像为 `sha256:bdf082bb67256b91fbc867a2f0fddfa52190af23adcdccf233bcbb7a13f61baa`，归档 195133433 字节、SHA-256 `24cda43b44cccd355958152a12799c1822b54e8c04bf9997355d82098a71e192`。

生产状态已由独立回读确认，云端原调用结果与外层发布回执仍未恢复；后续只核对原调用或维护轮询，不能为补回执重发本提交。授权、预检、首轮失败、同轮镜像与独立回读的脱敏证据保存在公共 Git 目录 `quiet-room-deliveries/evidence/narrow-safari-resend-production-20261117/`。本次没有新增物理 iPhone、原生 Safari 或用户原视频验收。对账在第二个不含部署配置的工作树完成，文档提交不触发再次发布。

## 11 月 17 日完整批次：主站已发布并独立回读（2026-11-17）
<a id="release-production-batch-20261117"></a>

用户要求发布最新分支并排查当天漏发，随后确认完整提交 `467e6957985f45f90bb3c862895a5a180583e7ff`／`2026.11.17.3` 发布至 production／ai.shui.click。本批从已运行的 `2200684c7818f7e7c5f384a7140b16abb4b353b7` 升级，补发 [PR #535](https://github.com/zdaiwmm/shui-IM/pull/535) 的 Safari 大视频重建与发送偏移修复，以及 [PR #536](https://github.com/zdaiwmm/shui-IM/pull/536) 的 24 小时本地媒体传输清理。[PR #537](https://github.com/zdaiwmm/shui-IM/pull/537) 的通话中继配置此前已在主站生效，其维护记录也包含在本批；#532 已在前版运行，没有重复合并。当天没有仍待合并的修复 PR，旧无关 PR 不纳入。

[发布准备 PR #538](https://github.com/zdaiwmm/shui-IM/pull/538) 补齐更新说明，冻结源 `8ef041f386355a6b0807664735db6654d9570324` 与应用 main 同树。PR 首轮既有邀请页 WebKit 请求异常及原断言复验由该 PR 留证；最终 [精确 main full CI 44055787979](https://github.com/zdaiwmm/shui-IM/actions/runs/44055787979) attempt 1 全部成功，含全部浏览器分片、通话／TURN、依赖审计及双架构镜像。没有新增依赖、数据库迁移、Compose 或 root helper 变更。

[固定云端只读预检 44057785220](https://github.com/zdaiwmm/shui-IM/actions/runs/44057785220) 返回 PREFLIGHT_OK。确认后仅执行一次[固定云端发布 44059786962](https://github.com/zdaiwmm/shui-IM/actions/runs/44059786962)，取得 DEPLOY_VERIFIED，批次 `20261117T095527Z`；北京时间 **18:00:53** 独立取得 READBACK_OK（3380ms）。应用与备份均 running／healthy，TURN running／探针 none，维护门 absent，提交／镜像、HTTPS、数据库／存储、六个公开与容器资源摘要及新建 WebSocket 均匹配。公开 `/release.json` 另核对为 HTTP 200／no-cache、ID `2026.11.17.3`。固定发布耗时 414297ms，自动接续独立回读后合计 417768ms。

主站使用同轮 linux/amd64 产物 `14315642719`，运行镜像为 `sha256:c12e64361935a5439c3105ef354751066a3689cfbe792a0f4079a9b6158ef910`，传输归档 SHA-256 为 `5e5427778d1929c1d74158a9127cd8c547d45dbcc70f2edc0ee05a3aade0829f`。发布后只读核对 #537 的保护服务 active、三份安装文件摘要与获批值一致，Docker Requires／After 依赖保留；没有重装保护或修改防火墙。

本轮仅发布主站，没有操作家庭站；家庭站沿用下方此前网络阻塞记录，本轮未重新核验。没有新增物理 iPhone、系统 Safari、用户原视频或长通话验收。更新后的接收端仍是超过 256 MiB 视频原件的兼容前提。

授权、盘点、CI／镜像、脱敏发布及独立回读、公开版本和保护配置证据保存在公共 Git 目录 `quiet-room-deliveries/evidence/production-batch-20261117/`。对账使用第二个不含部署配置的工作树，文档提交不替换线上应用 SHA，不再次部署。任务依赖、构建缓存与 Git 回执按保留规则处理，其他任务资源不纳入清理。

## 视频发送与版本更新体验：主站已回读，家庭站切换前受阻（2026-11-17）
<a id="release-video-update-20261117"></a>

用户在本聊天要求「发布至两个环境」，本批固定应用 `2200684c7818f7e7c5f384a7140b16abb4b353b7`／`2026.11.17.1`，目标为 production／ai.shui.click 与 home-frp／mijiu.cloud，按主站发布及独立回读通过后再发布家庭站的顺序执行。[PR #532](https://github.com/zdaiwmm/shui-IM/pull/532) 修复视频占位与结果大卡、多行回复发送回弹、移动前台版本发现及更新说明；[精确 main full CI 44019654136](https://github.com/zdaiwmm/shui-IM/actions/runs/44019654136) attempt 1 成功，复用同轮 linux/amd64 镜像。

主站从 `52686c2399be01f98e22b543d0c688ea56330e1b` 经[固定云端发布 44021533811](https://github.com/zdaiwmm/shui-IM/actions/runs/44021533811)取得 DEPLOY_VERIFIED，批次 `20261117T050646Z`。北京时间 **13:11:08** 独立取得 READBACK_OK（3431ms），应用与备份 healthy、维护门 absent，提交／镜像、HTTPS、数据库／存储、公开与容器资源及新建 WebSocket 均匹配。另核对公开 `/release.json` 为 HTTP 200、`Cache-Control: no-cache`，版本 ID 为 `2026.11.17.1`。主站已成功切换，不因家庭站或文档收尾重发。

家庭站固定入口已导入本批镜像，但公网 HTTPS 健康预检返回 HTTP 502，发布在进入维护／切换前停止。只读核验仍运行 `a591e8fa163aa4b104614811c548d5586cf90920`，应用与备份 healthy，本机网关健康正常；没有本批 DEPLOY_VERIFIED 或独立 READBACK_OK，不记为两站新版完成。家庭站采用同一已校验 CI 镜像：产物 `14301110577`，归档 195126769 字节，配置镜像 ID `sha256:9c7b599c4723972b2bb06bf3d31586dccd6c18b6d33367bfd41e529b77a18dbf`，归档 SHA-256 `fb9d2b70fc1e717965715c9590035c928e88222a8cafa29533ae5c96846eacd7`。服务器传输、切换与独立回读各自留证，不能由主站成功代替。

家庭公网出口与东京 `27445/TCP` 的单一 `/32` 来源许可不再匹配，FRP 链路受阻。用户随后明确授权精确替换并继续发布；重新实测出口后，东京 UFW 已替换该专用单地址规则，并核对其余规则不变。公网仍返回 502，Lightsail 当前规则尚未独立回读或修改。本机 CLI 无可用云凭据，原生控制台连接在用户确认解锁后仍报告锁定；已通过内置浏览器交接 AWS 登录。待取得现有账号会话后核对并完成必要的 Lightsail 精确替换，再核实公网健康与实际应用状态，续接同一提交的固定发布流程。

累计范围无新增数据库迁移、依赖、Compose 或 root helper 变更；家庭站发布完成后将同时获得此前已在主站运行的源密钥缓冲区交接修复。本批 1356 项本地单测、相关双引擎及完整 CI 证据由[需求记录](docs/requirements/2026-11-17-video-update-regressions/README.md)持有。超过 256 MiB 的原件仍需旧接收端更新；没有绕过接收验证或更改视频原件。未新增物理 iPhone 验收。

脱敏授权、镜像、发布与独立回读证据保存在应用任务 Git 公共目录 `quiet-room-deliveries/evidence/video-update-release-20261117/`。对账使用第二个不含部署配置的工作树；文档提交不替换线上应用 SHA。家庭站尚未完成本批发布／回读，资源清理门禁未通过，任务资源保留。

## 视频两站发布与 iPhone 验收接续（2026-11-16）
<a id="release-video-transfer-20261116"></a>

本轮用户精确确认 `52686c2399be01f98e22b543d0c688ea56330e1b`／`2026.11.16.2` 依次发布至 production 与 home-frp。主站[固定云端发布 43878496501](https://github.com/zdaiwmm/shui-IM/actions/runs/43878496501) 取得 DEPLOY_VERIFIED，批次 20261116T134447Z；北京时间 21:49:08 独立 READBACK_OK（3237ms），应用与备份 healthy、维护门解除，提交／镜像、HTTPS、数据库／存储、公开与容器产物及新 WebSocket 均通过。固定发布及自动接续独立回读合计 351299ms。线上新后台能力与合成不存在任务的源密钥交接在 Chromium／WebKit 均通过，没有真实视频请求或聊天写入。家庭站已在主站独立回读成功后更新本批精确镜像许可。首轮固定发布在镜像流式导入末段 SSH 断连，总耗时 5884945ms；只读核验仍为 a591e8fa、维护门 absent，原发布进程已退出，公网健康正常，没有切换业务。同一固定入口复用经认证的镜像缓存续跑，预检确认旧版后进入导入，仍因 SSH 断连停止（263379ms），没有进入维护阶段；两次均无 DEPLOY_VERIFIED。家庭仍待网络恢复后续发及独立回读，不能写成两站新版完成。 23:43:38 的维护通道只读核验确认家庭仍为 a591e8fa，应用和备份 healthy、维护门 absent、发布锁空闲。对旧 SHA 的追加固定回读在 server-state 阶段以 server-inspection 失败（6602ms），不把补充维护核验冒记为新的 READBACK_OK。

此前用户精确确认 `a591e8fa163aa4b104614811c548d5586cf90920`／`2026.11.16.1` 依次发布至 production（ai.shui.click）和 home-frp（mijiu.cloud）。[完整 main CI 43825060064](https://github.com/zdaiwmm/shui-IM/actions/runs/43825060064/attempts/2) attempt 2 成功，两站采用同轮 amd64 产物 14206717631；首轮既有回应动画失败记录保留，整轮重试保证镜像与验证同轮。主站[固定云端发布 43830192262](https://github.com/zdaiwmm/shui-IM/actions/runs/43830192262) 取得 DEPLOY_VERIFIED，批次 20261116T082203Z，并于北京时间 16:26:30 独立 READBACK_OK（3509ms）。随后家庭站固定入口取得 DEPLOY_VERIFIED，批次 20261116T083233Z，于 16:41:29 独立 READBACK_OK（7488ms）。两站应用／备份健康、维护门解除，提交／镜像、HTTPS、数据库／存储、公开与容器产物及新 WebSocket 均通过；成功提交未重发。

此前 297fce13 主站回读受 mac-pull 备份过期阻塞，按原已确认的 reserve 容量策略完成真实备份校验后，对同一提交续跑回读成功。主站 SSH 单一维护来源及家庭 FRP 专用单一 /32 来源分别按本次单独授权替换，其他规则核对不变。PR #528 修正后台升级等待与 Worker 来源策略；PR #529 修正 Docker 29 归档配置摘要导出，原产物消费门禁保留严格。东京旧应用保持停用。

此前 a591e8fa 的基础设施回读成功未解决用户的链接视频验收：当时真实 iPhone Safari 能确认后台准备，但携带 CryptoKey 的源任务没有 ACK。[修复 PR #530](https://github.com/zdaiwmm/shui-IM/pull/530) 已合并为 `52686c2399be01f98e22b543d0c688ea56330e1b`／`2026.11.16.2`，与冻结源 555545c2 同树。修复源任务缓冲区交接并还原 V3；本地构建、分阶段单测覆盖及 97／97 浏览器脚本、[精确 PR full CI](https://github.com/zdaiwmm/shui-IM/actions/runs/43853651905) 首轮通过。本地原 check:full 的三个清理夹具 5 秒超时保留，其整组 26 项在独立 15 秒 CLI 预算下原样通过，不把原命令伪记成功。

同一 iPhone16,1／iOS 27.3 的可信本机 HTTPS 合成验收两模式各两视频通过、原字节一致，发送仅交测试回调；不等于真实外部视频源、生产聊天发送、触摸或键盘验收。最终 UI 另有 20 组双引擎尺寸／实际明暗主题检查。[精确 main CI](https://github.com/zdaiwmm/shui-IM/actions/runs/43859421322) attempt 1 完整通过，同轮 amd64 产物 14222653395 已下载并校验；主站[云端只读预检](https://github.com/zdaiwmm/shui-IM/actions/runs/43861676522) 取得 PREFLIGHT_OK，家庭站只读 doctor 通过。本次新提交与两目标已另获用户“确认”，主站已发布并独立回读，家庭站受镜像导入链路中断阻塞。发布后 USB iPhone 已断开，真实链接操作的用户反馈待回收，不将桌面线上握手检查写成新增真机验收。

脱敏发布／回读、备份与网络恢复、真机、截图、原失败及续跑证据位于公共 Git 目录 `quiet-room-deliveries/evidence/video-release-20261116`。对账在第二个不含部署配置的工作树进行，明确保存主站完成与家庭受阻的不同状态；文档提交不替换线上应用。家庭尚无本批发布回执与独立 READBACK_OK，不能将清理门禁标记为通过，任务资源继续保留。

## 聊天顶栏 A 方案发布（2026-11-10）
<a id="release-chat-notice-rail-20261110"></a>

本次双站批准提交为 `39a01b2f7d901960828c9e5db11fd975cc1f2779`，应用版本 `2026.11.10.1`。聊天顶栏提示和深色气泡渐变来自 [PR #522](https://github.com/zdaiwmm/shui-IM/pull/522)。[精确主线 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/42756348651) 第一次运行通过完整应用验证，两站选用同轮 linux/amd64 镜像。版本包含家庭 Compose 和跨设备发布工具合并后的主线历史。

主站 `production`（ai.shui.click）从 `2d90066527fc8967237901d9988206a7dd80fa15` 更新到获批提交。固定入口取得 DEPLOY_VERIFIED，批次 20261110T045620Z。北京时间 13:01:36 独立 READBACK_OK，核对应用及备份容器 healthy、维护门已解除、HTTPS 健康、前端资源和新建 WebSocket。发布耗时 534050ms，独立回读 14137ms，应用镜像 ID 为 `sha256:efd12ca27fc2cced9407cea23da50f94b7325b311fec13d2d8b56ffe8aa2afc2`。

家庭环境 `home-frp`（mijiu.cloud）已从同一前版升级，固定入口返回 `DEPLOY_VERIFIED`，批次 `20261110T063958Z`。北京时间 15:59:20 独立取得 `READBACK_OK`，家庭应用与备份运行正常，两个容器的镜像清单摘要同为 `9591c714…`，其配置摘要与主站 CI 镜像一致，维护门已解除。公网首页和健康接口都返回 HTTP 200，数据库与存储正常。公网更新脚本 `/sw.js` 返回版本 `2026.11.10.1`。独立回读核对了 6 个公开文件与运行容器的内容摘要，并成功建立新的 WebSocket。电脑通过物理网卡从另一网络确认 HTTPS 首页、健康接口、公开版本号与 WebSocket。电脑所在网络的大文件下载超过固定回读时限，完整摘要核对通过家庭网络访问公网域名完成。家庭站这次成功发布耗时 2459154ms，独立回读耗时 3512ms。

家庭 SSH 发布许可先更新为本批精确提交、镜像及归档摘要。首次成功导入镜像后，公网预检遇到 HTTP 502，发布在关闭流量前停止，独立回读确认仍运行前版。家庭公网出口变更后，东京主机防火墙和 Lightsail 的专用 27445/TCP 均已更新为同一个实测家庭来源（单一 /32），其余规则核对一致。公网恢复后，获取隔离副本和 SSH 预检曾超时。另一次镜像传输中断后，独立回读确认前版仍在线、维护门未开启，应用与备份均健康。重新建立家庭发布专用 SSH 连接后，经同一固定入口完成切换。此次未做物理手机体验验收。

## mijiu.cloud 已切换到家庭服务器（2026-11-09）
<a id="release-home-frp-20261109"></a>

北京时间 20:55:58，东京 Nginx 将 mijiu.cloud 转到专用 FRP 后的家庭 Ubuntu。家庭端以独立 Compose 项目和空库启用应用及备份。应用沿用东京已上线的 `2d90066527fc8967237901d9988206a7dd80fa15`（2026.11.06.4），运行镜像的配置摘要与原 [CI](https://github.com/zdaiwmm/shui-IM/actions/runs/42304406923) 一致。迁移工具来自 [PR #520](https://github.com/zdaiwmm/shui-IM/pull/520)，合并提交为 `81d21ee4e5d89e01f968bd4d39098c79370aed07`。

固定发布入口对 `home-frp` 返回 DEPLOY_VERIFIED。20:56:24 独立回读取得 READBACK_OK，核对了应用版本、容器健康、HTTPS、数据库与存储、公开前端资源摘要和新建 WebSocket。两个网络上的测试端经东京 TURN 双向收发通过。实体手机摄像头和麦克风通话、24 小时连续运行均未验收。

东京保留域名入口、证书续期、TURN、Xray 和 FRP。旧应用与备份进程已停止，旧数据保留在东京。该站后续发布目标为 `home-frp`。家庭端首份备份已完成异机校验。切换后 Lead 六个相关服务的进程及重启计数与切换前一致，公网入口正常。家庭宿主重启后需从保管恢复密钥的 Mac 解锁专用加密卷；家庭公网出口地址变更时需更新东京入口的来源白名单。

## 四项审计整改：两个环境已发布并独立回读（2026-11-07）
<a id="release-audit-remediation-20261107"></a>

用户看到精确提交、版本、目标、完整CI与预检后回复「确认，发布两个环境」。production（ai.shui.click）与tokyo-public（mijiu.cloud）均由 `d45348902cc140739f79caea39485ed9fb8eb281` 升级为 `2d90066527fc8967237901d9988206a7dd80fa15`／`2026.11.06.4`，各一次成功切换、无失败重发，固定入口各取得精确 `DEPLOY_VERIFIED`，随后各自独立 `READBACK_OK`。

应用由 [PR517](https://github.com/zdaiwmm/shui-IM/pull/517) 合并，包含A接收事务/有界存量修复、B依赖更新、C增量投影/长列表窗口与节点释放、D未读SQL/索引；其余累计变化为审计探针和运维记录。风险full。最终源 `ff94cd89054fbc74b5177c8228fb8cc3ae1e8d5e` 与应用main文件树相同（`d2d4fd4b37c8d78928b900e3a9041c480fa9c834`），本地1310项和95/95浏览器入口通过，耗时1967.408秒。[精确PR CI42292118116](https://github.com/zdaiwmm/shui-IM/actions/runs/42292118116) 与 [精确应用main CI42304406923](https://github.com/zdaiwmm/shui-IM/actions/runs/42304406923) 均attempt1完整成功，包含原生通话及双架构镜像。

| 环境 | 发布批次（UTC） | 独立回读完成（北京时间，11月7日） | 固定入口／独立回读耗时 |
| --- | --- | --- | --- |
| ai.shui.click | 20261106T224736Z | 06:52:39 | 524419ms／3452ms |
| mijiu.cloud | 20261106T225352Z | 07:03:31 | 616193ms／9925ms |

两站切换前冷备份校验均通过，主站154000ms、东京10000ms；服务器发布阶段分别282000ms／555000ms。两站使用同轮amd64产物13545781965，原始ZIP SHA-256为 `0bfc41eaac87f05cffa559c096798bc3b99d9edac88395ada315c0cf99cafd93`。主站首次下载并校验187352ms，东京命中缓存并重新校验7137ms；东京服务器镜像导入等待包含在发布计时中，没有重复触发切换。两站运行镜像均为 `sha256:8c49214313a66e52f830336a2fbf2be58626a835b06f10ca0832a3bed6b2d882`。

独立回读确认应用和备份均running／healthy、维护门absent、HTTPS的ok/database/storage均true、公开与容器资源摘要一致、新WebSocket成功；TURN running、探针none。主站后台开、东京后台关，两环境通话开。本次未修改服务器helper或生产配置。

最终45组渲染、45组补收、六个独立浏览器设备以及30分钟混合/备份收敛/异室恢复全部通过；万条首窗中位数25–27ms、10万条冷未读查询P95约3.35ms。长测两端1428事件一致，自动完整备份追平1428，异室恢复750条可见消息及10个原件逐字节一致。口径、节点滞留的发现与修复、历次失败和最终源复验由[整改需求](docs/requirements/2026-11-07-audit-remediation/README.md#最终冻结验证与双环境交付2026-11-07)持有。物理iPhone按用户安排延期，模拟验证与生产回读不代表真机或独立安全审计通过。

双环境脱敏回执、计时和精确CI证据保存在公共Git目录 `quiet-room-deliveries/evidence/audit-remediation-20261107`。对账仅在第二个不含部署配置的工作树修改既有允许文档，文档main不再次部署。本批A/B/C/D/组合树均含忽略的诊断证据和依赖，原样保留；原型服务已停止，当前对账树保留为本会话现场，其他任务及服务器备份不纳入清理。

## 多设备消息同步性能 V2：两个环境已发布并独立回读（2026-11-06）
<a id="release-chat-sync-v2-20261106"></a>

用户在本聊天明确确认将 `d45348902cc140739f79caea39485ed9fb8eb281`／`2026.11.06.1` 发布到 production（ai.shui.click）与 tokyo-public（mijiu.cloud）。两个环境现均运行该应用，固定入口分别取得精确 `DEPLOY_VERIFIED`，随后各自取得独立 `READBACK_OK`。应用来自 [PR #510](https://github.com/zdaiwmm/shui-IM/pull/510)，与最终冻结源 `fd2bd3d518df60bd6321afcc6b66117ce358aeac` 文件树一致；后续验证与发布记录不改变线上应用 SHA。

本地 1304 项及 93／93 浏览器入口通过，[PR 完整 CI 42187019965](https://github.com/zdaiwmm/shui-IM/actions/runs/42187019965) attempt 2 成功；[精确应用 main CI 42193042270](https://github.com/zdaiwmm/shui-IM/actions/runs/42193042270) attempt 1 完整成功，同轮双架构镜像已生成。影响加密存储、备份与补收，风险 full。两环境从 `47cfcea64ad0c269dc086db2d9a40edf4147c6c3` 升级，其至候选的其他累计差异仅为既有发布记录。

| 环境 | 成功发布批次（UTC） | 独立回读完成（北京时间） | 成功入口／独立回读耗时 |
| --- | --- | --- | --- |
| ai.shui.click | 20261106T105457Z | 19:00:28 | 407698ms／3560ms |
| mijiu.cloud | 20261106T110210Z | 19:10:51 | 565779ms／22276ms |

两环境各自的成功切换前冷备份校验通过，维护门已移除，应用与备份容器均 running／healthy；TURN running、探针 none，不将其写成 healthy。实际镜像均为 `sha256:1f7aa0433f1ad71f6d5ba166a54e3091489530b803bc7797a04c1fc7625db153`，与同轮 amd64 CI 产物一致。HTTPS `ok/database/storage=true`，公开与容器资源摘要一致，新建 WebSocket 通过。主站后台开、东京后台关，两环境通话开，未修改这些配置。

本次失败与恢复历史保留如下，不以最终成功覆盖：

- 主站首次固定入口下载／校验镜像 820600ms，进入批次 `20261106T095551Z-d45348902cc1`。切换前冷备份校验成功（154000ms），新容器启动后，在维护门仍关闭的 `validate-gated-service` 阶段出现 `curl: Could not resolve host: ai.shui.click`。原 helper 保存并校验失败切换归档、恢复切换前备份并重新开放旧版，返回 `ROLLBACK_OK`（280000ms）。该次入口失败，总计 1519304ms；北京时间 **18:06:12** 对旧版独立 `READBACK_OK`（11203ms），随后服务器 DNS／HTTPS 检查通过。
- 同一应用的一次准备重试止于镜像下载超时（907501ms），未进入服务器阶段。随后复用首次已验证的完整镜像文件及 GitHub 连接工具取得的 ZIP 头尾，恢复原始 ZIP：大小 `212624677` 字节、SHA-256 `f520111a764972f6e0e0e7465282c8f155034555a08a61fd410393ad8c0a28e4` 与认证的 GitHub 产物元数据完全一致后，才存入既有私有缓存。连接工具全量下载、续传超时及临时链接过期也保留；没有用未完成文件发布。
- 使用已校验缓存继续固定入口时，主站 SSH 被关闭，止于只读预检（18919ms）；主站与东京复查均被关闭，当时东京公开 HTTPS/TLS 检查也从本机失败。用户随后明确表示刚切换过网络／VPN并已切回。两环境重新预检成功后接续同一获批 SHA，不将此前本机连接失败判定为服务器故障，也不据此修改服务器访问规则。
- 网络恢复后的两次固定入口均命中同一缓存产物 `13491530336`，重新完成 CI、原始 ZIP、镜像与环境校验；主站／东京镜像验证为 10050／7494ms，服务器阶段为 315000／489000ms，成功切换前冷备份为 150000／1000ms。主站本批共一次失败并回滚、一次成功实际切换；东京一次成功实际切换。其余准备失败没有切换。未修改发布代码、helper、门禁或生产配置。

脱敏证据保存在公共 Git 目录 `quiet-room-deliveries/evidence/chat-sync-performance-v2-20261106`，包括完整 CI、镜像来源、各次阶段摘要、旧版回滚回读及两环境最终独立回读。切换前与失败切换的服务器归档均保留。性能对照、完整测试失败历史及恢复覆盖见[需求 V2](docs/requirements/2026-11-06-chat-sync-performance/README.md)。实体 iPhone 按用户指示稍后，PC／手机模拟和生产回读不代表真机验收。文档在第二个不含部署配置的工作树对账，文档 main 不再次部署。

## 链接视频 V2 与首屏性能修复已发布至两站（2026-11-04）
<a id="release-link-video-v2-47cf"></a>

用户确认应用提交 `47cfcea64ad0c269dc086db2d9a40edf4147c6c3`、版本 `2026.11.04.4` 发布到主站与东京。两站由 `306f0b22` / `2026.11.04.2` 升级，包含[聊天首屏按需读取大视频 #507](https://github.com/zdaiwmm/shui-IM/pull/507)和[链接视频 V2 #508](https://github.com/zdaiwmm/shui-IM/pull/508)。精确合并提交与本地候选文件树一致，1,303 项测试及 93 个浏览器场景通过。PR 首轮浏览器访问夹具中断，同一提交重跑失败组通过。[精确应用主线 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/41833609381) 首轮通过，amd64 产物为 13324572360。

| 环境 | 发布批次（UTC） | 独立回读完成（北京时间） |
| --- | --- | --- |
| ai.shui.click | 20261104T131528Z | 21:19:55 |
| mijiu.cloud | 20261104T132056Z | 21:29:17 |

两个环境分别完成一次切换、冷备份校验、精确 DEPLOY_VERIFIED 和独立 READBACK_OK。服务、备份、维护门、公开资源与新建 WebSocket 均通过对应回读门禁。脱敏回执保存在公共 Git 目录 quiet-room-deliveries/evidence/link-video-v2-47cf。真实 X 链接识别与 589 MiB 合成视频的加密发送及逐字节比对为本地证据。未使用真实线上会话发送，未验收实体 iPhone。

## X 视频直下本机与加密发送已发布至两站（2026-11-04）
<a id="release-x-video-dual-20261104"></a>

用户确认将应用提交 `306f0b22eaa7d5699fcb3bf3964c7b45a94147fb` 发布到主站与东京站。版本为 `2026.11.04.2`。[应用 PR #505](https://github.com/zdaiwmm/shui-IM/pull/505) 与合并提交文件树一致，候选通过 1,303 项单元及集成测试和 93 项本地浏览器回归。两站从 `2026.11.03.6` 升级，累计包含[视频缓存与大视频 #504](https://github.com/zdaiwmm/shui-IM/pull/504) 和链接视频。超过 256 MiB 的视频须设备具备大视频能力，发送上限 2 GiB。[精确主线 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/41818320681) 第一次运行完整通过，两站使用同轮 amd64 镜像产物 13316265965。

| 环境 | 发布批次（UTC） | 独立回读完成（北京时间） |
| --- | --- | --- |
| production / ai.shui.click | 20261104T112900Z | 19:33:34 |
| tokyo-public / mijiu.cloud | 20261104T113506Z | 19:43:36 |

两站各执行一次生产切换，冷备份成功，取得精确 DEPLOY_VERIFIED 和独立 READBACK_OK。运行镜像、应用和备份健康、维护门解除、HTTPS、数据库、存储、公开资源及新建 WebSocket 均通过。两站首页返回 200，公开安全策略允许设备连接 X 视频与识别域名。589 MiB 文件加密发送及解密比对属于本地测试，未使用真实线上会话发送，未做 iPhone 真机验收。主站首次独立预检的 Git 读取超时，在正式入口使用已有的 HTTPS 凭据重新核验成功。脱敏回执位于公共 Git 目录 quiet-room-deliveries/evidence/x-video-local-album-20261104。

## 聊天首条未读、输入性能和东京访客统计（2026-11-03）
<a id="release-chat-unread-dual-20261103"></a>

用户确认将 `2026.11.03.6`、`b56e277e61f7403d0ea9178d3c7aa42ff7a1ffcd` 发布至两个环境。[未读定位 PR #497](https://github.com/zdaiwmm/shui-IM/pull/497) 的候选与合并提交树一致。最终本地构建、1,279 项测试和 92 个浏览器脚本通过。[主线 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/41644846028/attempts/2) 第二轮完整通过，首轮在消息回应动画专项失败。

| 环境 | 上一版 | 发布批次（UTC） | 独立回读完成（北京时间） |
| --- | --- | --- | --- |
| production / ai.shui.click | 2026.11.03.3 | 20261103T141009Z | 22:14:28 |
| tokyo-public / mijiu.cloud | 2026.11.03.3 | 20261103T141535Z | 22:22:39 |

两站各执行一次固定入口并校验冷备份，均获得 DEPLOY_VERIFIED 和独立 READBACK_OK。线上 SHA 相同，使用同轮 amd64 镜像产物 13235932264。应用及备份健康、维护门解除，HTTPS、数据库、存储、公开资源和新建 WebSocket 均通过。脱敏回执保存在公共 Git 目录 `quiet-room-deliveries/evidence/chat-entry-first-unread-20261103/`。

两站从 .3 直升 .6，同时纳入 [iPhone 输入与发送响应 #495](https://github.com/zdaiwmm/shui-IM/pull/495)、[按站点隔离访客统计 #496](https://github.com/zdaiwmm/shui-IM/pull/496) 和首条未读。东京已设置两个专属安装值。以隔离浏览器打开线上访客页，主站运行时接口返回空脚本、SDK 请求为零；东京运行时和 SDK 各加载一次，观测到一次 PageView 请求，测试请求在发出前拦截。未验证 Lead 后台收数或 iPhone 真机体验。

按 GitHub 合并日期核对 10 月 28 日至 11 月 3 日的 54 个 PR，合并提交全部属于本次发布的历史。11 月 2–3 日核查的 18 个近期任务工作树均干净。旧 #460 的离线续发修复由 #465 交付，#463 为历史文档。后台双域名迁移仍待单独运维验收。此次主站后台开启、东京后台关闭，admin.shui.click 在核验端无法解析，admin.mijiu.cloud HTTPS 返回 200。

## 故障编号与用户反馈已发布到两个环境（2026-11-03）
<a id="release-fault-feedback-20261103"></a>

用户在本聊天确认将 `60882de7a9eb2c6572784b28c2f52ff0a44ff6b2` 发布到 ai.shui.click 和 mijiu.cloud。版本为 `2026.11.03.3`。[应用 PR #493](https://github.com/zdaiwmm/shui-IM/pull/493) 已合并，[精确主线 CI 41621486153](https://github.com/zdaiwmm/shui-IM/actions/runs/41621486153) 首轮完整通过。

| 环境 | 发布批次（UTC） | 独立回读完成（UTC） | 合成编号查询 |
| --- | --- | --- | --- |
| production / ai.shui.click | 20261103T114034Z | 11:44:49.659 | 本站 3/3 命中，东京编号 0/3 命中 |
| tokyo-public / mijiu.cloud | 20261103T114733Z | 11:55:05.493 | 本站 3/3 命中，主站编号 0/3 命中 |

主站首轮下载 CI 镜像时连接重置，尚未进入服务器切换。分段下载的认证产物 13224381095 共 212561714 字节，完整 SHA-256 与 GitHub 摘要一致。两站通过固定入口分别校验相同镜像，各完成一次实际切换、冷备份校验并取得精确 DEPLOY_VERIFIED。独立 READBACK_OK 核对线上提交、镜像、维护门、容器、HTTPS、数据库、存储、公开资源与新建 WebSocket。

专项通过各站公网同源接口提交三条合成浏览器故障，再从各站运行中的容器使用只读运维入口按编号核对。两站均返回读取本机设置、写入本机加密待发箱、读取所选文件这三个具体步骤，原因码及前后端版本一致。交叉查询的六次结果均为 FAULT_NOT_FOUND。生产专项未触发真实用户故障或额外重启，真实业务入口注入故障及重启持久性证据见[需求记录](docs/requirements/2026-11-03-fault-feedback/README.md)。脱敏回执存于公共 Git 目录的 quiet-room-deliveries/evidence/fault-feedback-20261103/release.json。

## 本人设备加入中断后的发送恢复（两环境，2026-11-03）
<a id="release-device-add-send-recovery"></a>

用户在本聊天确认将 `2026.11.03.2`（`ff60bc63846b8fdd2b1540db80ec667019f81541`）发布到两个环境。[应用 PR #492](https://github.com/zdaiwmm/shui-IM/pull/492) 对应的[精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/41614714885) 在 attempt 1 通过。两个环境分别执行一次固定入口发布，各自完成冷备份校验并取得精确 DEPLOY_VERIFIED。主站下载 CI 产物 13221072050，东京复用经校验的同一镜像。

| 环境 | 发布批次（UTC） | 独立 READBACK_OK（UTC） |
| --- | --- | --- |
| production / ai.shui.click | 20261103T102011Z | 10:24:18.711 |
| tokyo-public / mijiu.cloud | 20261103T102456Z | 10:32:04.864 |

两次独立回读均核实目标 SHA、运行镜像、公开资源、HTTPS／数据库／存储及新建 WebSocket。应用与备份均为 healthy，维护门已解除。脱敏回执位于公共 Git 目录 `quiet-room-deliveries/evidence/device-add-send-recovery-20261103/`。[需求与自动恢复验收](docs/requirements/2026-11-03-device-add-send-recovery/README.md) 区分测试设备结果和真实用户状态。

## 多设备聊天进入与桌面回复已发布到两环境（2026-11-03）

2026.11.03.1 对应应用提交 `1b4fdf9113c793bfc9e8be704363cf9b1d1375a0`。用户在本聊天确认“发布到两个环境”。[精确主线完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/41577532838) 首轮通过。production（ai.shui.click）和 tokyo-public（mijiu.cloud）各执行一次固定入口切换，均获得 DEPLOY_VERIFIED。独立 READBACK_OK 分别于 04:52:39 UTC 和 05:00:32 UTC 取得。脱敏证据位于公共 Git 目录 quiet-room-deliveries/evidence/chat-entry-reply-20261103。

<a id="release-old-device-catchup-both-20261102"></a>
## Safari 存储恢复、媒体加载与引用语音：两环境已发布，东京独立回读待完成（2026-11-02）
<a id="release-safari-storage-media-both-20261102"></a>

- 用户在交付本批精确应用`54c104fb24149683e8392ae7e306bbab072bb904`／2026.11.02.3后明确「确认发布」，并答复「两个环境都发布」；目标为production／https://ai.shui.click与tokyo-public／https://mijiu.cloud。后续文档main不纳入应用。本批包含Safari连接获取／纯读取有限恢复、中央媒体胶囊固定尺寸并跳过已完成阶段、引用语音时间锚点修复；实际iPhone后台故障未复现，不认定连接失效为唯一根因。
- 应用[PR #486](https://github.com/zdaiwmm/shui-IM/pull/486)及交付记录[PR #487](https://github.com/zdaiwmm/shui-IM/pull/487)已合并。精确应用[main CI41432875130](https://github.com/zdaiwmm/shui-IM/actions/runs/41432875130) attempt1完整成功，五个浏览器分片、通话／TURN、依赖审计、凭据扫描、verify及双架构镜像通过。159文件／1272项、本地91个浏览器入口覆盖和首次完整命令失败、唯一原样定向复验及49项接续的边界由[需求记录](docs/requirements/2026-11-02-safari-storage-media-loading/README.md)保留，不将原完整命令改写为通过。
- 两环境只读预检通过，前版均为`18275d5d4b7cb47dcb2ef357c42ded37f7e012a2`／2026.11.02.2。主站准备先后在GitHub SSH连接（36739ms）、CI API TLS（19491ms）、隔离克隆（616605ms，克隆600017ms）与镜像整包连接重置（260027ms，下载179983ms）处停止；这些失败均未调用server-deploy、未开维护门或切换服务器。仅对本次进程使用现有GitHub HTTPS认证与只读Git对象缓存，未修改全局／仓库配置、发布器、超时、helper或服务器网络。
- 经同一GitHub认证接口分段取得ZIP；首轮保留172/203片段，降低并发后保留201/203，两个剩余片段再拆为8个256KiB范围一次补齐，30818ms。每次要求准确206／Content-Range；最终212551719字节及SHA-256`b8d44617bbff1cb0289458e58b1cdbc33890e37eb721354fbd8da84a8c26ef4f`与重新读取的认证元数据一致，不导出令牌或保存签名URL。续发仍由固定入口重新核验精确CI、缓存、manifest及归档。
- linux/amd64镜像`sha256:3f0470ac84037c180d7be63e7b1621af9325e4c118010d0d31cdc0c81894e4a8`，归档212551157字节、SHA-256`627259c0608b78eaad8c8ab9fdb65b65672b537e4bb3cca55b995c7eca1964b9`，绑定CI41432875130／attempt1／产物13134918755。两环境复用经核验的下载缓存，实际导入、备份、切换和独立回读分别取证。
- production：固定入口核对精确DEPLOY_VERIFIED，819971ms，其中服务器发布772199ms、镜像导入650000ms、冷备份80000ms；这是本环境唯一实际切换。批次`20261102T120444Z`，目录`/opt/quiet-room/git-releases/20261102T120444Z-54c104fb2414`，冷备份校验通过。独立READBACK_OK于`2026-11-02T12:17:51.347Z`完成，8643ms；应用与备份running／healthy、TURN running／探针none、维护门absent，精确SHA／镜像、HTTPS／数据库／存储、公开与容器资源及新WebSocket完整通过，管理员和通话均开启。
- tokyo-public：固定入口核对精确DEPLOY_VERIFIED，1941276ms，其中服务器发布1881603ms、镜像导入1858000ms、冷备份0ms（原计时粒度）；这是本环境唯一实际切换。批次`20261102T121901Z`，目录`/opt/quiet-room/git-releases/20261102T121901Z-54c104fb2414`，冷备份校验通过。独立固定回读及唯一一次同SHA只读重试均在public-artifacts阶段失败，总17401ms／16146ms、该阶段11675ms／10762ms，保持READBACK_REQUIRED。耗时与既有下载超时现象相符，本批具体失败请求与底层原因未单独取证。两轮服务器SHA／来源／镜像、应用和备份running／healthy、TURN running／探针none、维护门absent、HTTPS／数据库／存储均通过；管理员关闭、通话开启。独立公开与容器资源比较、新WebSocket未执行，不用发布器内置检查替代独立完整回读，不改变每响应10000ms上限。
- 脱敏授权、准备失败、认证ZIP／镜像、两个精确发布回执、主站成功回读及东京两次失败保存在公共Git目录`quiet-room-deliveries/evidence/safari-storage-media-loading-20261102/`。第二个不含部署配置的`docs/safari-storage-media-production-20261102`工作树对账，基线为f812cd378e67de5d954b8e3b95dbb8fbd4b5371e；文档提交不替换线上应用。东京独立回读成功门禁未满足，保留本批资源，不将readbackVerified填写为true或执行清理；具体资源见[需求记录](docs/requirements/2026-11-02-safari-storage-media-loading/README.md)。iPhone 15 Pro实际后台故障与独立安全审阅仍无新增证据。

## 旧设备大量消息补拉修复：两环境已发布，东京独立回读待完成（2026-11-02）

- 用户在本聊天明确确认「确认，将 2026.11.02.2（18275d5d）发布到两个环境」，完整应用固定为 `18275d5d4b7cb47dcb2ef357c42ded37f7e012a2`，目标为 production／`https://ai.shui.click` 和 tokyo-public／`https://mijiu.cloud`。没有独立消息 permalink；后续文档 main 不替换本次获批应用。
- 应用由 [PR #484](https://github.com/zdaiwmm/shui-IM/pull/484) 合并，交付记录由 [PR #485](https://github.com/zdaiwmm/shui-IM/pull/485) 保存。干净源 bffaaea2 的本地159文件／1272项、91/91浏览器及独立通话专项通过；[精确应用 main CI41421734394](https://github.com/zdaiwmm/shui-IM/actions/runs/41421734394/attempts/2) attempt2完整成功，Full application verification、同轮双架构镜像和现有精确CI核验器通过。首次入口清单、PR重发次数与主线动画断言失败及有界原样复验由[需求记录](docs/requirements/2026-11-02-old-device-catchup/README.md)保留。
- 两环境只读预检均通过，预检前版均为 `bd251525cc385084db9261e7bedde0015abe596a`／2026.11.02.1。production首轮固定入口的独立克隆耗时508798ms，随后在ci-image下载超时退出，906212ms，外层总1453696ms；没有调用server-deploy、没有维护门或服务器切换，也没有DEPLOY_VERIFIED。
- 随后经同一GitHub认证接口分段取得精确ZIP，全部Range／总字节212537445及SHA-256 `340850bc082cf138ee88bab746789df848fe9723e6c4732393ba03104b355b3c`与重新读取的认证元数据一致，764175ms；没有导出令牌、改变下载器超时、发布器、helper或网络配置。续发仍从固定publish入口重验缓存、CI、manifest和归档。
- linux/amd64镜像清单为 `sha256:6894dfa4950728f289d493ce914ba4830b9a9f37615bc4172dddf5b5f6e40dd3`，归档212536883字节，SHA-256 `55e169900f4a8543e8ebf2aba12ab26fa6b7eabb369733e1824edb2cbc13b79c`，绑定CI41421734394／attempt2／产物13130433219。此为认证镜像准备证据，实际发布与独立回读分别取证。
- production：续发固定入口核对精确DEPLOY_VERIFIED，655593ms，其中独立克隆390298ms、服务器发布228000ms、镜像导入113000ms、冷备份76000ms；这是本环境唯一实际切换。批次`20261102T103934Z`，目录`/opt/quiet-room/git-releases/20261102T103934Z-18275d5d4b7c`，冷备份校验通过。独立READBACK_OK于`2026-11-02T10:43:39.775Z`完成，3163ms；应用和备份running／healthy、TURN running／探针none、维护门absent，精确SHA／镜像、HTTPS／数据库／存储、公开和容器资源、新WebSocket全部通过，管理员及通话保持开启。
- tokyo-public：固定入口取得精确DEPLOY_VERIFIED，1609989ms，其中独立克隆202725ms、服务器发布1354000ms、镜像导入1337000ms、冷备份1000ms；这是本环境唯一实际切换。批次`20261102T104802Z`，目录`/opt/quiet-room/git-releases/20261102T104802Z-18275d5d4b7c`，冷备份校验通过。独立固定回读及唯一一次同SHA只读重试均在public-artifacts下载超时，分别14561ms／28322ms，最后结束于`2026-11-02T11:12:43.324Z`，分类public-artifact，保持READBACK_REQUIRED。两轮服务器SHA／来源／镜像、应用与备份running／healthy、TURN running／探针none、维护门absent、HTTPS／数据库／存储均通过；管理员关闭、通话开启。独立公开与容器资源比较、新WebSocket未执行，不用发布器内置检查代替独立完整回读。
- 东京追加一次限时30秒公开主脚本下载诊断，30007ms仍超时；没有取得完整字节或摘要，补充检查不算READBACK_OK。没有可用的本机环境或系统代理；未改网络配置、helper、发布器或固定回读超时，不重复生产切换，也不自动开始第三轮固定回读。
- 脱敏准备失败、授权、认证缓存、两次发布回执、主站成功回读及东京两次失败和补充诊断保存在公共Git目录 `quiet-room-deliveries/evidence/old-device-catchup-20261102/`。在独立、不含部署配置的`docs/old-device-catchup-production-20261102`工作树对账；对账时实时main已前进为`3733af5ceb840737ce5eb1e87f5bbac0cc6277fc`，规则与原5ffd0fc9相同，后续2026.11.02.3代码不纳入本批应用。东京未满足独立回读成功门禁，本批资源保留，未执行清理或把readbackVerified填成true；具体资源见[需求记录](docs/requirements/2026-11-02-old-device-catchup/README.md)。不发布文档提交或清理其他任务。真实旧端及既有误跳过历史的恢复仍未验证。

<a id="release-media-feedback-both-20261102"></a>
## 媒体胶囊与反馈占位文字：双环境发布记录（2026-11-02）

- 用户在本聊天确认“确认，把媒体胶囊和反馈占位文字的修复发布到生产。”本轮明确完整应用提交`bd251525cc385084db9261e7bedde0015abe596a`／版本`2026.11.02.1`及production／`https://ai.shui.click`；用户随后追加“东京环境也要发布”，授权同一批次至tokyo-public／`https://mijiu.cloud`。无独立消息permalink。后续文档main不替换获批应用。
- [PR #481](https://github.com/zdaiwmm/shui-IM/pull/481)已合并；最终源e2b62a04的159文件／1268项与受影响Chromium／WebKit媒体、视频、语言反馈及Safari交互专项通过。精确[应用main CI41402998712](https://github.com/zdaiwmm/shui-IM/actions/runs/41402998712)attempt1完整成功，Full application verification成功，固定发布器重验最新run／attempt。范围、原断言失败与一次原样失败分组复验由[本次需求](docs/requirements/2026-11-02-media-capsule-feedback/README.md)保留。
- production首轮固定隔离入口在ci-image下载超时退出，904595ms，外层1021784ms；未调用server-deploy，未进入维护门或切换，没有DEPLOY_VERIFIED。随后仅将同一GitHub认证ZIP分段下载至私有缓存，完整212531277字节及SHA-256`7fc8519bb59ec69aed3a0e212589dbb71b86f79962a22abcb06bbec45356361e`与实时认证元数据一致；没有改发布器、超时、网络配置或helper。续发仍由固定入口重验缓存、CI、镜像manifest及归档摘要，不凭本机manifest自证来源。
- `production`／`https://ai.shui.click`：续发固定入口核对精确DEPLOY_VERIFIED，333133ms，服务器220000ms，其中镜像导入99000ms、冷备份79000ms；这是本环境唯一实际服务器切换。前版`3ed5f8a907e7c73be7aa05c7a53b8fc039900014`，批次`20261102T074955Z`，发布目录`/opt/quiet-room/git-releases/20261102T074955Z-bd251525cc38`，冷备份校验通过。独立同SHA回读于`2026-11-02T07:53:51.687Z`首次取得READBACK_OK，14403ms，含既有备份starting只读等待；没有再次切换。
- `tokyo-public`／`https://mijiu.cloud`：固定隔离入口首次核对精确DEPLOY_VERIFIED，934228ms，独立副本准备349818ms，服务器536000ms，其中镜像导入520000ms。前版同为3ed5f8a9，批次`20261102T080037Z`，发布目录`/opt/quiet-room/git-releases/20261102T080037Z-bd251525cc38`；冷备份校验成功，计时低于1秒精度记0ms，不代表没有备份。这是本环境唯一实际切换。独立固定回读两次分别在public-artifacts阶段超时，15680ms／14236ms，均为public-artifact；尚无READBACK_OK。两次服务器SHA／来源／镜像、容器与HTTPS健康通过，维护门absent，不把已完成的实际发布写成旧版，也不再次切换。
- linux/amd64镜像`sha256:4ff3d9f1d7299ba49364ec8e9f4e613a557d81d58e600bf3cc661ee4913cacc6`，归档212530715字节，SHA-256`c5acd060b65fc69c7608772b55e413d93661abb4ab298f2db9dbf66963a98c17`，绑定精确main CI41402998712／attempt1／产物13122557042。缓存只复用镜像下载，各环境依次单独传输、导入、备份、切换和回读。
- 两环境应用与备份running／healthy，TURN running／探针none，维护门absent，精确SHA／镜像和HTTPS的ok／database／storage通过。主站公开与容器产物及新WebSocket完整通过；东京公开主脚本2715779字节实测一次完整响应21636ms，超过固定回读每响应10000ms上限，首页和SW摘要与主站一致，但固定独立回读仍待完成，不把补充检查冒记为READBACK_OK。管理员主站开启／东京关闭，通话均启用；未做后台域名迁移或真实用户消息／通行密钥操作。物理iPhone及用户本人Safari网页App的实际通行密钥／加入尚未新增证据。
- 脱敏授权、首次下载失败、认证ZIP／镜像、两个精确发布、主站成功回读及东京两次失败回读保存在公共Git目录`quiet-room-deliveries/evidence/media-capsule-feedback-20261102/`。第二个不含部署配置的工作树对账，仅纳入发布记录、状态和本次需求，走文档检查、PR／CI及合并，不再次部署文档提交。东京保持READBACK_REQUIRED，只续同环境／同SHA只读回读；无完整回读前不填清理门禁true。本批调用树含忽略的dist／node_modules且head9cb8为应用后的接续记录，当前对账树仍活动，任务资源保留，不强制清理。

<a id="release-pc-day-batch-both-20261030"></a>
## PC适配与10月29日修复批次：两个环境已发布并回读（2026-10-30）

- 用户在完整应用SHA、版本、双环境、CI／预检与未验证项展示后明确回复「确认，发布生产，并且要保证今天处理的问题都发布」，随后要求继续。固定应用为`3ed5f8a907e7c73be7aa05c7a53b8fc039900014`／`2026.10.29.5`；无独立消息permalink。此处“今天”指已确认的10月29日批次，实际完成时间为10月30日。后续文档main不替换获批应用。
- [PR #477](https://github.com/zdaiwmm/shui-IM/pull/477)及原#405已合并；干净验证源ed9e388d与应用完整树均为`679ccf885266a974f9971c5fac724a1d449ee8b8`。本地159文件／1268项、90/90浏览器通过；[精确PR CI40878438586](https://github.com/zdaiwmm/shui-IM/actions/runs/40878438586)和[精确main CI40883165466](https://github.com/zdaiwmm/shui-IM/actions/runs/40883165466)均attempt1完整成功，Full application verification成功。历史失败及内容页取舍由[PC需求记录](docs/requirements/2026-10-25-pc-ui/README.md)保留。
- 逐项祖先核验确认本应用包含应用锁／首次聊天／双方媒体时间规格（63992025）、Safari原生工具栏收起后键盘重开（1ae60192）、钉钉入口白屏（cc52b30f）、旧PC增量（4d72486a）、后台仅动态码（f94997b9）和交付效率（dd67eead）。没有把旧#460／#463或其他历史开放PR默认纳入。PC保留已上线#418的设置内容页；自动覆盖不代表新增物理iPhone、Windows或钉钉原生验收。
- `production`／`https://ai.shui.click`：固定隔离入口执行一次并核对精确DEPLOY_VERIFIED，287281ms；服务器204000ms，其中镜像导入85000ms、冷备份78000ms。批次`20261030T000254Z`，发布目录`/opt/quiet-room/git-releases/20261030T000254Z-3ed5f8a907e7`；切换前冷备份校验通过。独立同SHA回读于`2026-10-30T00:06:32.268Z`首次取得READBACK_OK，14134ms，包含备份starting的既有只读等待，没有重发。
- `tokyo-public`／`https://mijiu.cloud`：随后固定隔离入口执行一次并核对精确DEPLOY_VERIFIED，452919ms；服务器366000ms，其中镜像流式导入347000ms、冷备份3000ms。批次`20261030T000806Z`，发布目录`/opt/quiet-room/git-releases/20261030T000806Z-3ed5f8a907e7`；冷备份校验通过。独立同SHA回读于`2026-10-30T00:14:49.619Z`首次取得READBACK_OK，15453ms。两个环境前版均为`4dd34c7df8bcae76d246bca2df86d7e7ac34a693`；批次标识不是完成时间。
- 两环境应用与备份均running／healthy，TURN running／探针none，维护门absent；精确SHA／镜像、HTTPS的ok／database／storage、公开与容器产物及新WebSocket全部一致，通话均启用。共同linux/amd64镜像`sha256:11e4b4a1a4faf044b59e5b9e145092c2d262070a0d37754a83a483f2c770f32f`，归档212530878字节、SHA-256`622e026bf4035a6ba9aa9c7736d1367a762ee4eb806724443e4fcec791699a91`，绑定上述main CI／attempt1／产物12902016282。两次显式缓存命中仍重验GitHub认证摘要、CI归属和镜像；不复用服务器切换或回读。
- 后台动态码代码已发布，域名迁移尚未完成：production保持原`admin.mijiu.cloud`和既有v1绑定，东京后台仍关闭，配置未安装；发布后独立核对原生产JSON／admin.env的权限与摘要保持，东京两文件仍不存在。`admin.shui.click`及迁往东京的`admin.mijiu.cloud`仍待DNS、证书、显式来源与首次启用验收。已在两个服务器部署锁内仅准备HTTP证书引导站点，nginx检查／重载通过，审计目录分别为`/opt/quiet-room/deploy-state/admin-maintenance-20261029T234317Z`和`/opt/quiet-room/deploy-state/admin-maintenance-20261029T234323Z`；未改DNS、申请证书或迁移凭据。阿里云网页登录仅影响后续DNS维护，Mac锁屏不阻塞既有SSH应用发布。不得改发旧后台版本4来补域名配置。
- 脱敏发布、独立回读、覆盖、镜像、后台前后元数据与HTTP准备证据保存在公共Git目录`quiet-room-deliveries/evidence/pc-ui-unblock-20261029/`。第二个不含部署配置的工作树对账，仅检查文档并走PR／CI，不再次部署；资源按固定入口逐项核验，活动目录、忽略证据及待域名维护资源保留。

<a id="release-inapp-media-keyboard-both-20261029"></a>
## 应用锁、聊天键盘与媒体回执：两个环境已发布并回读（2026-10-29）

- 用户在完整SHA、版本、两个目标、CI／预检及未验证项展示后明确回复「确认，按这个提交发布到两个环境。」本批应用固定 `4dd34c7df8bcae76d246bca2df86d7e7ac34a693`／`2026.10.29.2`，无独立消息permalink。包含PR #470的应用锁能力分流、首次聊天节点保留和双方媒体回执规格，以及PR #471的Safari原生工具栏失焦恢复；[需求记录](docs/requirements/2026-10-29-inapp-media-keyboard/README.md)拥有边界与历史失败。
- [精确应用main CI40859735589](https://github.com/zdaiwmm/shui-IM/actions/runs/40859735589) attempt1完整成功，Full application verification、全部浏览器、原生通话、文档、扫描及同轮双架构镜像通过；固定精确核验器确认最新run／attempt。干净源1ae60192的158文件／1248项、89/89浏览器入口全部通过，合并树相同。后续纯文档main不替换该应用。
- `production`／`https://ai.shui.click`：固定隔离入口仅执行一次，核对精确DEPLOY_VERIFIED，725006ms；本机镜像准备440642ms，服务器总计218000ms，其中导入104000ms、冷备份73000ms。前版c1b3a9a2815bf36206f6e39cdb50fcd68e255b07；批次20261029T110904Z，发布目录`/opt/quiet-room/git-releases/20261029T110904Z-4dd34c7df8bc`，切换前冷备份校验通过。独立同SHA回读于`2026-10-29T11:12:53.346Z`首次取得READBACK_OK，3945ms。
- `tokyo-public`／`https://mijiu.cloud`：固定隔离入口仅执行一次，核对精确DEPLOY_VERIFIED，845589ms；本机镜像准备326684ms，服务器总计458000ms，其中导入441000ms。前版同为c1b3a9a；批次20261029T111941Z，发布目录`/opt/quiet-room/git-releases/20261029T111941Z-4dd34c7df8bc`，切换前冷备份校验通过。独立同SHA回读于`2026-10-29T11:28:32.381Z`首次取得READBACK_OK，12120ms。批次标识是发布开始时间，不是上线完成时间。
- 两环境应用与备份均running且healthy，TURN running但健康探针none，维护门absent；精确SHA／实际镜像、HTTPS的ok／database／storage、公开与容器产物及新WebSocket均一致。production管理员启用、东京关闭，通话均启用。两个独立来源、配置与数据保持；无初始化、helper安装、配置迁移、失败重发或回滚。
- 两环境共同linux/amd64镜像`sha256:f799e4154d2a3032306e41a7498e12fdfd99fa67bd9c4e903920d830f5b8ebdf`，归档SHA-256 `78db17516387f1ad098386c432d25f46922a70bcef05e5b5fb6286b1e9b3da8d`、212530104字节，均绑定上述main CI／attempt1。外层固定发布核对成功和独立回读分别留证，不用子程序退出码替代精确回执。
- Safari键盘的物理iPhone／iOS27.2本机实际组件验收保持有效；本次未新增Telegram原生应用锁、真实双设备公网通话或独立外审证据。脱敏授权、发布、镜像、回读及开发门禁摘要保存在公共Git目录`quiet-room-deliveries/evidence/inapp-media-keyboard-20261029/`。对账在第二个不含部署配置的工作树进行，文档提交不再次部署；资源依固定工具核验，保留项与证据另存同一任务载体。

<a id="release-chat-link-preview-both-20261028"></a>
## 网页预览与续发修复：两个环境已回读（2026-10-28）

- 用户在本聊天要求发布、指定两个环境，并在完整应用SHA、版本、来源、CI／预检及未验证项已展示后回复「确认，两个环境都发布」。应用固定 `c1b3a9a2815bf36206f6e39cdb50fcd68e255b07`／`2026.10.28.8`；无独立消息permalink。包含[PR #465](https://github.com/zdaiwmm/shui-IM/pull/465)的输入链接预览、加密卡片、新标签及续发修复，以及此前已合并更新；范围与历史验证由[需求记录](docs/requirements/2026-10-28-chat-link-preview/README.md)拥有。
- [精确应用main CI40693257651](https://github.com/zdaiwmm/shui-IM/actions/runs/40693257651) attempt1完整成功，含全部浏览器、1246项测试、真实认证TURN／通话、双架构镜像和Full application verification。源码未变化，复用本地1246项与完整88入口的既有证据。后续文档SHA不替换本次应用。
- `production`／`https://ai.shui.click` 的[只读云预检40697118253](https://github.com/zdaiwmm/shui-IM/actions/runs/40697118253)取得PREFLIGHT_OK，103052ms，前版 `11ecacf422e794a102e958ec810ad31afe38c16c`。唯一[正式云运行40698001179](https://github.com/zdaiwmm/shui-IM/actions/runs/40698001179)请求 `08eeb867-6d3a-458a-8278-c6ffdb4b743e` 经现有production审核放行，提交部署命令 `t-wh071eomwqinlds` 后aliyun状态查询失败；外层230673ms退出1，**没有外层DEPLOY_VERIFIED回执**。原工作流失败保持，不伪造绿色或重复派发。
- 首次只读回读采样到仍在切换的维护门和已停止旧容器，未通过；随后只读核对原云代理日志，原命令于13:41:22 UTC退出0、最终上报Success，精确DEPLOY_OK及STREAM_VERIFIED均匹配目标。独立同SHA回读于13:41:41.777 UTC取得READBACK_OK，3129ms，确认实际生产已完成切换。批次 `20261028T133814Z`；发布目录 `/opt/quiet-room/git-releases/20261028T133814Z-c1b3a9a2815b`。这是原命令成功和独立线上回读的恢复证据，不把失败外层改写为成功，也不把实际生产继续写成旧版。
- `tokyo-public`／`https://mijiu.cloud` 的固定doctor、容量、来源、前版正向祖先和同轮镜像元数据预检通过；实际前版 `054d868eff8bfc6575721a5e4cd16145864d1362`／`2026.10.28.2`，与旧知识库首发记录不同，已由实时预检核实。唯一固定隔离发布取得精确DEPLOY_VERIFIED，587770ms，其中镜像准备227322ms、服务器导入276000ms。批次 `20261028T134736Z`，发布目录 `/opt/quiet-room/git-releases/20261028T134736Z-c1b3a9a2815b`；冷备份校验成功。独立同SHA回读于13:52:49.674 UTC首次取得READBACK_OK，9789ms；发布与回读合计597559ms，约9分58秒，不外推为固定耗时。
- 两环境实际应用及备份均running且healthy，TURN running但探针none，维护门absent；精确SHA／镜像、HTTPS／数据库／存储、公开与容器资源摘要及新WebSocket一致。production管理员启用，东京管理员关闭，通话均启用；本轮回读不证明真实双设备公网通话或物理iPhone／原生标签偏好。共同linux/amd64镜像 `sha256:fd9000777526c0a1ba7c4c4f8051e25aff8d8304e6ebd82a5b296d080ef79889`，归档SHA-256 `2c1e590a519b643eb7aecc447925ce4277b3c8c290f7b1871c2528d79ec031d4`、212507505字节，均绑定上述CI／attempt1。
- 两环境依次更新，各自来源、配置及数据保持独立；未安装helper或调整云权限。脱敏预检、原云失败、原命令恢复、切换中失败及两个成功回读保存在公共Git目录 `quiet-room-deliveries/evidence/chat-link-preview-both-20261028/`。第二个不含部署配置的工作树对账，文档提交不再次发布。资源按固定清理规则核验；活动目录、忽略材料及专属证据按机械结果保留，原生真机和独立外审没有新增结论。

<a id="release-aws-tokyo-mijiu-20261028"></a>
## 东京独立对外环境首次发布（2026-10-28）

- 目标仅为命名环境 `tokyo-public`／`https://mijiu.cloud`，东京 Lightsail 24 美元套餐；原自用 `production`／`https://ai.shui.click` 未执行发布、配置、数据或 DNS 变更。根域名来源确认及采购边界见[本需求 V1.1](docs/requirements/2026-10-27-aws-tokyo-public/README.md)。
- 用户在本聊天精确确认版本 `2026.10.27.4`、提交 `39af219c330b9348aa7b0d2162e5c7c5336340db` 首发至新来源，回答「确认发布这个版本」；无独立消息 permalink。精确 main [CI 40632891528](https://github.com/zdaiwmm/shui-IM/actions/runs/40632891528) attempt 1 完整成功，包括全部浏览器、通话及同轮双架构镜像。新主机 helper 来自同一提交，安装后三方校验 SHA-256 为 `f88adfedfc7af4b4c014526ff1133e4fc6d4d0fcd893447ad1ea3d110ead3f44`。
- 第一次固定入口在镜像 ID 比对时失败关闭，尚未启动项目容器、建立数据卷或写入初始化标记。Docker 29 新装的 containerd 存储后端返回 OCI manifest ID `sha256:1eb37f1a8b6c71ad61588926f48258644c157ee84bafb018292daf6087839679`，与 CI 记录的 config ID 不同；归档、版本标签和平台匹配。核验真实空状态后，在部署锁内将失败源保留至 `/opt/quiet-room/failed-initializations/20261028T061747Z-39af219c330b`，仅新空主机切换经典 `overlay2` 并验证配置／重启 Docker。未减弱镜像检查，未删除业务数据；有数据主机不能照搬此恢复步骤。
- 同一获批 SHA 的一次针对性重试经固定 `publish.mjs --environment tokyo-public --initialize --sha <上述完整SHA>` 取得 `DEPLOY_VERIFIED`。批次 `20261028T063740Z` 是切换前生成的批次标识，容器实际于约 `06:45:48Z` 启动；不是把批次时间当作上线完成时间。AMD64 镜像 ID `sha256:f2f556fcd31e7b20a1383435166239cd6663f419fff729de5fed0b9a5deb5304`，归档 SHA-256 `369c42aabf8c6e771ba1d98889e9d2d18d9af43360905656f49d72606b976a8a`、210172090 字节。首发无前版备份／回滚，不宣称 `ROLLBACK_OK`。
- 独立 `deploy:readback -- --environment tokyo-public --sha <上述完整SHA>` 于 `2026-10-28T06:52:29.431Z` 取得 `READBACK_OK`，22573ms。实际 SHA、来源、镜像、公开及容器资源一致，应用／备份 running 且 healthy，TURN running（无健康探针），维护门 absent，HTTPS／数据库／存储及新 WebSocket 通过。管理员关闭，通话开启；TURN 运行不等于媒体已验收。此后不再初始化、切换或还原线上数据库。
- 首份 `2026-10-28T06:45:56.624Z` 快照已复制至维护 Mac 的独立新环境目录，校验校验和与 SQLite 后，在空目录恢复并再次校验成功（`06:55:06.828Z`）。这是一次已验证的离机副本，不能称为自动复制、不可变存储或整站 RTO。新服务器本地备份继续每天运行、保留三个 UTC 日期；原 Mac 备份任务未改。容量与备份新鲜度定时检查、保守产物保留定时器已启用，监督清理实际删除零项，容量检查无问题；未配置外部告警送达渠道。
- `06:58Z` 的[真实站点 HTTPS 采样](https://api.globalping.io/v1/measurements/272mX3XIfRW2BD5IN00021Ol8)实际 14 个探针（大陆三网 8、海外 6）均为 HTTP 200、证书可信和健康字段通过。大陆 TCP 72–189ms／中位92ms，海外6–259ms／中位174ms；一次采样不证明长期稳定。后台浏览器首页加载成功，未创建真实房间或取得设备媒体权限。
- 公网强制中继的合成原生媒体测试 UDP、TCP、TLS 均失败；独立认证分配成功，CREATE_PERMISSION 返回403。隔离回归复现 `denied-peer-ip=::` 被 coturn 当作任意地址范围：删除该重复项后公网地址允许，内网／回环／元数据／未指定地址仍拒绝。正在独立修复并补充不受实验室白名单掩盖的回归；当前线上仍为上述获批 SHA，不能把修复草稿写成已上线。真实双设备／跨网络验收与外审仍缺证据。
- 脱敏回执摘要保存在公共 Git 目录 `quiet-room-deliveries/evidence/aws-tokyo-public-20261028/production-summary.json`，原始独立回读在发布工作树 Git 元数据的 `quiet-room-readback/20261028T065206854Z-39af219c330b-success.json`。本记录使用第二个不含部署配置的工作树维护，文档提交不替换线上应用 SHA。

<a id="release-deploy-efficiency-v1-20261027"></a>
## 部署效率 V1：已发布（2026-10-27 20:19）

- 用户在本会话针对已明确的候选 `11ecacf` 回复「确认，发布」，执行前展开并核对完整应用 SHA `11ecacf422e794a102e958ec810ad31afe38c16c`，无独立消息 permalink。两批实现见 [PR #439](https://github.com/zdaiwmm/shui-IM/pull/439)、[PR #440](https://github.com/zdaiwmm/shui-IM/pull/440)及[需求记录](docs/requirements/2026-10-27-deploy-efficiency-v1/README.md)。实际前版 `7516e8e49959f7b24a5bfb305e5aa820191c4931`；内部运维改进沿用版本 `2026.10.27.4`，未改前台版本说明。
- [精确应用 main CI40499312268](https://github.com/zdaiwmm/shui-IM/actions/runs/40499312268) attempt 1 完整成功，固定精确核验器通过，同轮双架构镜像有效。固定只读 doctor 通过，5925ms；复用既有成功 CI，没有再开同代码验证。规则与发布工作流来源为 `464322d6e76ad4eb665338530a928184171e0595`，与应用 SHA 分别绑定；相关发布代码与应用提交相同。
- 唯一固定 `publish.mjs --cloud --with-readback --environment production --sha <上述完整SHA>` 请求 `eb95c678-cd59-422d-b2bb-688789ff3820`，经既有 production 保护正常审批。[正式发布40502197172](https://github.com/zdaiwmm/shui-IM/actions/runs/40502197172) attempt 1 取得精确 DEPLOY_VERIFIED；preflight `t-wh071awtq2agkxs`、deploy `t-wh071awuyoy5fk0`、postflight `t-wh071ax3vq1d0qo` 均 success。云回执 `2026-10-27T12:15:26.378Z` 至 `12:18:45.942Z`，实际云发布199564ms；外层 cloud-publish283415ms（含派发、正常审批及回执接续）。未重复派发、重试部署或绕过保护。
- 批次 `20261027T121607Z`，目录 `/opt/quiet-room/git-releases/20261027T121607Z-11ecacf422e7`；linux/amd64 镜像 `sha256:2d7dc5d3899a16779226cf68ea9b71ad90b211beea9a823259276039d3808f48`，归档 SHA-256 `64c966976e89a551372dcb5083884d7a8b83b41eeca4673d21e8460db38d2542`、210163319字节，绑定上述 main CI／attempt 1。
- 首次独立回读于 `2026-10-27T12:19:05.160Z` 至 `12:19:08.249Z` 取得 READBACK_OK，内部3087ms。应用／备份 running 且 healthy，TURN running（探针 none），维护门 absent；完整 SHA／镜像、公开与容器资源摘要一致，HTTPS／数据库／存储及新 WebSocket 均通过，管理员与通话启用。未出现 READBACK_WAIT，也未续跑或重启。
- 实际备份容器于 `12:18:31.407994344Z` 启动，首次真实探针在10.007秒后执行且 exit 0。独立只读核验实装 `start_interval=10s`；原稳态间隔300秒、启动宽限300秒、超时10秒、失败阈值1、原备份健康脚本及36小时有效期保持。固定发布入口与独立回读合计286599ms（约4分47秒）；这是一轮实际测量，不承诺固定提速比例，也不包含后续文档对账时间。
- 脱敏生产证据保存至公共 Git 目录 `quiet-room-deliveries/evidence/deploy-efficiency-v1-20261027/production-evidence.json`，独立无部署配置工作树更新本记录、状态与需求；文档合并不替换线上应用 SHA。资源按固定清理入口核验，缓存、专属回执及活动文档目录按结果保留。此前代理配置继续生效，本次未安装 helper 或改云权限；真机、独立外审和外部告警／不可变存储没有新增结论。

<a id="release-audit-remediation-20261027"></a>
## 审计整改两批 V1：已发布（2026-10-27 19:28）

- 用户在本任务会话明确要求「将这两批审计整改发布到生产，目标提交 7516e8e49959f7b24a5bfb305e5aa820191c4931，并完成代理配置安装和实际链路验收。」无独立消息 permalink。实际应用为该完整 SHA／`2026.10.27.4`；纳入 [PR #436](https://github.com/zdaiwmm/shui-IM/pull/436) 与 [PR #437](https://github.com/zdaiwmm/shui-IM/pull/437)，实际前版 `e6dfcedccedd8b8adcea9a97224478c23fd59578`。
- [精确应用 main CI40490796677](https://github.com/zdaiwmm/shui-IM/actions/runs/40490796677) attempt 1 完整通过；两批本地、精确 PR 及原空间恢复超时的证据由[第一批](docs/requirements/2026-10-27-audit-abuse-hardening/README.md)和[第二批](docs/requirements/2026-10-27-audit-backup-safety/README.md)需求记录拥有。[只读预检40493800787](https://github.com/zdaiwmm/shui-IM/actions/runs/40493800787)取得 PREFLIGHT_OK，238178ms；请求 `11d1d02f-c5fd-432e-9028-71253bbb0ff4`，云调用 `t-wh071ar384b4xkw`。
- 在原部署锁内安装精确获批 nginx 文件，四处 XFF 覆盖为 `$remote_addr`。旧 SHA-256 `27569ec216f771655e1d24bb64bdcb6c673b8c6a0c35e386c8c1f96737a889b5` → 新 `16c8ff4adaee5f2d8e4a9b91f106c2b20a30bdcf6031e024bec2f1ced905c01b`；实测直连代理 peer 为 `10.255.2.1`，生产配置限定 `TRUSTED_PROXY_ADDRESSES=127.0.0.1,::1,10.255.2.1`，新容器已独立核对生效。未启用通用 real-IP header 或扩大可信网段。
- 安装于 `2026-10-27T11:14:17.659065Z`，服务器 `nginx -t`、平滑重载与公开健康通过。原 nginx 和环境文件保存在服务器私有目录 `/opt/quiet-room/deploy-state/nginx-backups/20261027T111417Z-audit-remediation-7516e8e`；未复制环境文件到仓库。后台 nginx 原已覆盖 XFF，其实装摘要独立复核一致。
- 唯一[正式发布40494694818](https://github.com/zdaiwmm/shui-IM/actions/runs/40494694818)取得精确 DEPLOY_VERIFIED；请求 `3584b93a-e124-411b-a80e-a5c1b017f1f3` 只派发一次，工作流来源／规则 main `26a1dfc7e905823eeaf0408fef67617aaf810646`。云调用 preflight `t-wh071arsyzk9zwg`、deploy `t-wh071artzqdi96o`、postflight `t-wh071as3w0658u8` 均 success；外层发布487548ms，包含正常生产环境审批等待，未绕过保护。
- 批次 `20261027T111947Z`；linux/amd64 镜像 `sha256:da9be21ac1fc0590d8f87fbbf45bc31976e1d5ac4bb846b62e550420d0c0c31a`，归档 SHA-256 `1105046db09bd673c826e82c306f4195260903153310b82e1e2496a564448af8`、210157916字节，绑定精确 main CI40490796677／attempt 1。
- 两次独立回读分别于11:22:58及11:27:22 UTC启动，均仅因备份 still starting 停止；第二次距容器既有5分钟首次探针仍差约9秒。窗口后只续同 SHA readback-only，于 `2026-10-27T11:28:01.568Z` 取得 READBACK_OK，3266ms。应用／备份均 healthy、TURN running（无健康探针）、维护门 absent；SHA／镜像／公开与容器资源及新 WebSocket 一致。回读续跑没有重启、改配置或再次切换。
- 主站公网经真实 TLS nginx：随机不存在的房间与无效 bearer，约8请求／秒；同来源245次且每次更换伪造 XFF，240次401、从第241次起共5次429／RATE_LIMITED，首个 Retry-After 31秒。同期服务器 loopback 经同一 TLS nginx 仍401，本机来源继续429；两者是本机公网来源与服务器回环来源，不是两地公网客户端。后台相同方法用无效合成验证因素，8次401后第9次起429，另一实际来源仍401。两者自然窗口后均恢复401；没有真实凭据、TOTP消费、认证写入或用户内容读取。
- 脱敏授权、预检／发布／全部回读与主站／后台实测证据位于公共 Git 目录 `quiet-room-deliveries/evidence/audit-remediation-production-20261027/`。第二个无部署配置工作树对账；文档提交不替换线上应用 SHA。资源按固定清理入口逐项核验，活动目录、忽略缓存／专属证据及晚于应用的文档分支按结果保留。
- 用户指定外部告警渠道／独立不可变存储另定，仍未建立；隔离演练不代表生产恢复时间。真机、独立外审及公开高安全门槛未新增结论。

<a id="release-expired-invite-20261027"></a>
## 失效邀请创建修复已发布（2026-10-27 18:03）

- 用户原先批准 `520f2f7`，其精确 main CI 两轮失败，未执行发布；在测试取样／冷启动验证修正经 [PR #435](https://github.com/zdaiwmm/shui-IM/pull/435) 合并并完整验证后，用户在本会话的确认问题中明确选择「确认改发 e6dfced」，精确授权 `e6dfcedccedd8b8adcea9a97224478c23fd59578`／`2026.10.27.3`。无独立消息 permalink。初次产品修复见 [PR #434](https://github.com/zdaiwmm/shui-IM/pull/434)；失败分类、验证修正与授权由[原需求记录](docs/requirements/2026-10-27-expired-invite-create/README.md)持有。
- 失效短邀请清理目标后复用正常入口：可正常创建，已有密室仍使用原应用锁，锁定／隐藏后的迟到结果不能覆盖新入口。发布应用的产品、服务端、依赖和版本文件与原 `520f2f7` 相同；后续差异仅两个测试文件与需求记录，保留完整存储／隐私断言。
- 原冻结源本地149文件／1127项、86/86浏览器入口通过；验证续修的本地 Chromium 一轮／WebKit 三轮专项通过。[精确 PR CI 40480620282](https://github.com/zdaiwmm/shui-IM/actions/runs/40480620282)与[精确 main CI 40482174872](https://github.com/zdaiwmm/shui-IM/actions/runs/40482174872)均 attempt 1 完整通过，Full application verification、通话／TURN及同轮双架构镜像已核对。应用与 PR head `89b328ff2fee58484ec7a1606ff2d54863175a54` 完整文件树同为 `c197bbf3c6e29d631e9f8cf9d25f9490c2b87940`；所有前轮失败继续保留。
- 固定只读 doctor 验证生产连接、环境／helper、GitHub 与 CI 读取，实际前版为 `75b01af61eb26ba1cbe5896881c3c354ead3a443`。唯一[正式发布 40484081401](https://github.com/zdaiwmm/shui-IM/actions/runs/40484081401)由固定 `publish.mjs --cloud --with-readback --environment production --sha <上述完整SHA>` 核对 DEPLOY_VERIFIED；唯一请求 `bedc4b79-5a7d-41b4-8052-37b0e1c30414` 为 deploy，经既有 production reviewer 权限正常批准，未改变环境保护或云权限。工作流来源与应用均为获批 SHA；云回执2026-10-27T09:53:42.710Z至09:57:35.727Z，外层cloud-publish337778ms含审核等待。
- 批次 `20261027T095419Z`；linux/amd64 镜像 `sha256:dae2bc3c0c20092914bb0dfd65ebd294860b5de12f471044e7c0013a33f8ae25`，归档 SHA-256 `fd87cbdc97026be74d67ee9d79e00c6fabc168ea77ef3f7136c7c0d16f78982e`、210158113字节，绑定 main CI40482174872／attempt1。原入口核对了完整镜像、标签和精确成功回执。
- 首次独立回读09:57:52.973Z至09:57:53.957Z，983ms，仅备份starting使validate-state未通过；应用healthy、SHA／镜像一致、维护门absent。核对原5分钟探针／启动期并等待后，只续同SHA的readback-only，最终2026-10-27T10:03:11.500Z至10:03:16.062Z取得READBACK_OK，4559ms；应用与备份running且healthy、TURN运行（探针none），HTTPS／数据库／存储、公开与容器产物及新WebSocket全部一致，管理员与通话启用。回读续跑未额外重启、切换或变更运维配置。
- 脱敏组合证据位于公共Git目录 `quiet-room-deliveries/evidence/expired-invite-20261027/production-summary.json`，包含两个原main CI失败的定位、唯一发布及首次失败／最终成功回读。此独立记录树不含部署配置；对账文档提交不替换线上应用SHA，也不触发再次发布。资源按固定脚本核验，活动目录、缓存／专属回执及未知未跟踪内容按实际结果保留；清理回执与本机交接记录持有结果。真实iPhone／iOS27／Safari及独立外审没有新增证据。

<a id="release-call-reliability-20261027"></a>
## 实时视频与语音通话修复已发布（2026-10-27 14:41）

- 展示完整应用SHA、版本、验证及预检后，用户在本会话回复「确认发布，并告诉我这次具体优化修复了什么问题」，精确授权 `75b01af61eb26ba1cbe5896881c3c354ead3a443`／`2026.10.27.2`；无独立消息permalink。[PR #431](https://github.com/zdaiwmm/shui-IM/pull/431)已合并，完整文件树与冻结源 `264142d4cc50be1767340ae1e3256bb8f6dbe14d` 同为 `0689fe3e9a66abc8e8ce2ed8cb3c43754c26dbc1`。
- 修复未选设备锁定误挂、设备级邀请错误传播与接听竞争、接听准备中取消、待挂载摄像头清理；原加密与数据格式、TURN及运维配置保持。完整范围、失败分类和真机边界由[通话修复V1](docs/requirements/2026-10-27-call-reliability/README.md)拥有。
- 干净源完整本地149文件／1127单元集成、86/86浏览器入口通过，0失败／0未运行，1668151ms；原生通话、视图及20弱网场景另通过，109012ms。[精确PR CI40453010499](https://github.com/zdaiwmm/shui-IM/actions/runs/40453010499/attempts/2) attempt2与[精确应用main CI40457899410](https://github.com/zdaiwmm/shui-IM/actions/runs/40457899410) attempt1完整成功，含Full application verification、真实TURN UDP／TCP及双架构镜像。PR首轮未定位WebKit未读Fetch诊断与一次原样复验的实际完整执行链保留于需求记录，不以绿色抹去失败。
- 唯一[固定只读预检40459706774](https://github.com/zdaiwmm/shui-IM/actions/runs/40459706774)取得精确PREFLIGHT_OK，528212ms含production审核等待；请求 `342a557f-d6da-4a9e-a75e-e3014ee9cdfc` 为doctor且仅派发一次。元数据绑定产物12713512874／main CI40457899410／attempt1，到期2026-11-03T05:58:32Z；实际前版为 `608dfea1e11ba20ddf2456fe380e38ea01230134`。
- 唯一[正式发布40461354285](https://github.com/zdaiwmm/shui-IM/actions/runs/40461354285)由固定 `publish.mjs --cloud --with-readback --environment production --sha <上述完整SHA>` 核对精确DEPLOY_VERIFIED；请求 `6853f46d-b4b9-4f7a-9711-d91c3c41b405` 为deploy且只派发一次，经既有production审核，不改环境保护或云权限。云工作流来源 `9bed60b536996d462330105dc62b7268bf3e7db3`，应用始终固定获批SHA；云回执2026-10-27T06:30:16.400Z至06:35:18.485Z，外层cloud-publish407328ms含审核等待。
- 批次 `20261027T063102Z`；linux/amd64镜像 `sha256:3b2bc5b9c4e66fddbb84fe46d2b5aac7f513b44d09c2cfec5e0c7bbbd90e6f20`，归档SHA-256 `fa7375685966e88711ee33ef76335ba6fb69e35972acbf8762eb55a36fdb69ce`、210152038字节，绑定精确main CI40457899410／attempt1，已校验完整镜像与标签。
- 首次独立回读06:35:40.112Z至06:35:41.075Z，962ms，仅备份starting使validate-state未通过；应用healthy、SHA／镜像一致、维护门absent。核对既有5分钟探针及启动期并等待后，只续同SHA的readback-only；最终2026-10-27T06:41:03.280Z至06:41:06.647Z取得READBACK_OK，3366ms：应用与备份running且healthy，TURN运行且探针none，HTTPS／数据库／存储、公开与容器产物摘要及新WebSocket均一致，管理员与通话启用，维护门absent。没有重启、再次切换或运维配置变更。
- 脱敏组合证据位于公共Git目录 `quiet-room-deliveries/evidence/call-reliability-20261027/production-summary.json`，保留首次失败与最终成功回执；独立记录树不含部署配置，文档提交不替换线上应用SHA或触发再次发布。资源清理仅限本批并遵守缓存／专属证据等保留边界。真实iPhone、macOS采集、公网长通话／网络切换和独立安全审阅没有新增证据。

<a id="release-cancelled-send-20261027"></a>
## 待发取消与迟到回传修复已发布（2026-10-27 11:33）

- 用户在小范围合成验证确认同步阻断后，明确授权按已确认范围修复、验证、合并并请求发布生产；展示完整应用 SHA、版本、CI 与预检后，用户回复「确认，发布生产」，精确授权 `608dfea1e11ba20ddf2456fe380e38ea01230134`／`2026.10.27.1`。来源为本会话，无独立消息 permalink。
- [PR #428](https://github.com/zdaiwmm/shui-IM/pull/428)已合并；应用与最终源 `d4b6087ea664788751f6b9f99abffcaaf3e9399a` 的完整文件树同为 `b95960439839f830cfae89d9dbe1195cc94da8f5`。取消原子移除待发，并保留独立加密的本人回传核验材料；该材料不进入发送队列，正常历史落盘时原子退役，本机隐藏保持。无数据库版本、协议、后端、页面或基础设施变化。
- 最终干净源完整本地 check:full 通过：148 文件／1114 单元、86/86 浏览器入口，0 失败／0 未运行，1667475ms。新专项两引擎共 10 个正常续接及 2 个预期冲突拒绝，覆盖取消／接收事务中断、陈旧写入者、迟到回传、刷新／重连、无重发与材料退役；前次失败与边界由[需求 V2](docs/requirements/2026-10-27-cancel-accepted-validation/README.md)保存。
- [精确 PR CI 40438327515](https://github.com/zdaiwmm/shui-IM/actions/runs/40438327515)及[精确应用 main CI 40441136003](https://github.com/zdaiwmm/shui-IM/actions/runs/40441136003)均 attempt 1 成功，Full application verification 及同轮双架构镜像通过。
- 唯一[固定只读预检 40442557633](https://github.com/zdaiwmm/shui-IM/actions/runs/40442557633)经既有 production 正常审核取得精确 PREFLIGHT_OK，请求 `fd1f586e-6950-475d-9b99-3ff1ba3f9e62` 明确为 doctor，仅派发一次。工作流来源与应用均为上述 `608dfea`；外层 296727ms 含审核等待。预检绑定镜像产物 12706382128／main CI 40441136003／attempt 1，到期 `2026-11-03T02:59:56Z`；正式发布已核对完整镜像字节与标签。实际前版为 `926a786e3e20c9148c8df805643c62fdd9edb9c7`。
- 唯一[正式发布 40443816396](https://github.com/zdaiwmm/shui-IM/actions/runs/40443816396)经既有 production 正常审核，固定 publish.mjs 核对精确 DEPLOY_VERIFIED；请求 `8a74e7eb-10c8-4a91-a20a-93ebe3f67cea` 为 deploy 且仅派发一次。工作流来源 `e6a3c66a1a31fd08bb1b373acdb612c42b4d1c77`，应用始终为获批 SHA；云回执开始 `2026-10-27T03:24:45.529Z`，外层 cloud-publish 355023ms 含审核等待，连首次回读总计 356144ms。
- 批次 `20261027T032526Z`；linux/amd64 镜像 `sha256:779d1651deecfc1c15a753222780dd9977ed5653c7625d9e2e72469cf1a0f0fd`，归档 SHA-256 `06205f368e273476ab7d0b81e944bb4fca3f528cc1226119fdfeb9904624f7ff`、210149170 字节，绑定精确 main CI 40441136003／attempt 1。
- 首次独立回读 `03:28:29.132Z` 至 `03:28:30.156Z` 仅备份 starting 未通过，1023ms；应用 healthy、SHA／镜像一致、维护门 absent。核对既有 5 分钟探针及启动期并等待后，仅续同 SHA readback-only；最终 `2026-10-27T03:33:48.597Z` 至 `03:33:51.832Z` 取得 READBACK_OK，3234ms。应用与备份 running 且 healthy，TURN 运行且探针 none；精确 SHA／镜像、HTTPS／数据库／存储、公开及容器资源摘要、新 WebSocket 全部通过，维护门 absent，管理员与通话启用。没有重启、再次切换或运维配置变更。
- 脱敏组合证据位于公共 Git 目录 `quiet-room-deliveries/evidence/cancelled-send-20261027/production-summary.json`，保留准备、首次失败及最终成功回执；本机证据不自动跨电脑同步，远端由 PR／CI／发布链接定位。独立记录树只对账，不替换线上应用 SHA；随后按固定入口核验本批资源，活动记录树与含缓存／专属证据的资源按实际检查保留，不清理其他任务。
- 旧客户端不会将核验记录补发，但不能自行处理该记录的迟到回传；旧版已删除的核验材料不能保证补回。真实 iPhone／iOS 27／Safari 与独立安全审阅仍未验证。记录工作树仅对账，不改产品版本，也不以文档 SHA 替换上述应用目标。

<a id="release-restore-original-cleanup-20261027"></a>
## 恢复失败原件清理 R2 已发布（2026-10-27 08:54）

- 用户在小范围验证确认残留会阻挡恢复后，明确要求修复、合并及发布；[需求R2](docs/requirements/2026-10-27-restore-failure-validation/README.md)保存范围、失败历史和证据边界。展示完整SHA、版本和验证结果后，用户回复「确认，发布生产」，精确授权应用`926a786e3e20c9148c8df805643c62fdd9edb9c7`／`2026.10.26.3`；本会话无独立消息permalink。
- [PR #425](https://github.com/zdaiwmm/shui-IM/pull/425)已合并，完整文件树`9f26f1a60bdf18ee5696f6316292332efb940767`与最终源`9246fe5f585e426f2d166f5d3417868c7ff5e82f`一致。采用单份原件、独立run／来源范围与小型归属见证，验证后原子发布消息、原件引用及目录；取消与失败清理本次未发布原件，保留已有副本、其修复及并发写入。密码格式、权限、数据库版本、页面、备份调度与运维保持。
- 最终干净源完整本地门禁通过：148文件／1114单元、85/85浏览器入口，0失败／0未运行，1558905ms；含25恢复用例、两引擎各7类清理保护、无锁并发取消与旧版兼容。原生持久8MiB完整恢复通过，5MiB大失败回收及后续一次小恢复通过；旧候选内存配额诊断与跨库复制失败不被后续绿色抹去。
- [精确PR完整CI 40421681687](https://github.com/zdaiwmm/shui-IM/actions/runs/40421681687)及[精确应用main完整CI 40424742449](https://github.com/zdaiwmm/shui-IM/actions/runs/40424742449)均attempt 1成功，Full application verification及双架构镜像构建通过。纯记录提交不替代应用提交，不以文档CI发布应用。
- 唯一[只读预检40426096627](https://github.com/zdaiwmm/shui-IM/actions/runs/40426096627)经既有production正常审核取得精确PREFLIGHT_OK；请求`66c71ca1-c9ed-4ba0-a4da-780bb1f67cf8`为doctor，工作流来源与应用均为`926a786`，外层120197ms含审核等待。预检绑定产物12699591161／main CI 40424742449／attempt 1，到期2026-11-03T00:16:13Z；正式发布随后完成镜像字节与标签校验。预检与正式回执读到的前版均为`9cf771de91598370bc77c1e73128ef5889b8a092`。
- 唯一[正式发布40427980206](https://github.com/zdaiwmm/shui-IM/actions/runs/40427980206)经既有production正常审核，固定publish.mjs核对精确DEPLOY_VERIFIED；请求`29da2dc7-b675-4d5e-b86b-420cf48fc8fa`仅派发一次。云工作流来源`ad6c938c8037de39e530105bcb123ca32474e4e9`，应用始终固定获批SHA；云回执2026-10-27T00:42:09.035Z至00:45:27.493Z，外层cloud-publish266990ms含审核等待。
- 批次`20261027T004247Z`；linux/amd64镜像`sha256:3c3cb90db42aada1357d28efc613ce305ce40430782b2b96a00404c35ee96fe1`，镜像归档SHA-256`82ddb74fd3276e1153a700fbecdff8d7fcd7967d0dfdd2f0986e8b4ff7022c5c`、210174904字节，绑定精确main CI40424742449／attempt1。
- 首次独立回读00:45:43.931Z至00:45:48.959Z及唯一即时只读重试00:46:15.383Z至00:46:20.447Z均在server-state阶段以connectivity失败，原有SSH连接被关闭，不能据此判断容器故障。00:47:31.097Z公开健康三项、六份资源与获批树构建摘要及新WebSocket另行通过，但不替代完整回读。
- 用户随后报告「防火墙ip已改，继续完成发布」；仅续跑同SHA的固定readback-only，于2026-10-27T00:54:49.047Z至00:54:52.395Z取得READBACK_OK，3346ms。应用与备份running且healthy，TURN运行且探针none；精确SHA／镜像、HTTPS／数据库／存储、公开及容器产物摘要、新WebSocket全部一致，维护门absent，管理员与通话启用。Agent未修改访问控制、重启或再次切换。
- 脱敏组合证据位于公共Git目录`quiet-room-deliveries/evidence/restore-original-cleanup-20261027/production-summary.json`，保留准备、两次连接失败及最终成功回执；本机证据不自动跨电脑同步，PR／CI／发布链接为远端定位。独立记录树只对账，不改变线上应用SHA；随后按固定入口核验本批资源，活动记录树及未知材料保留。浏览器底层回收不保证即时，真机、触控取消、物理磁盘耗尽与外审未验证，WebKit配额为受控事务故障。


<a id="release-room-runtime-archive-20261027"></a>
## 房间运行与归档 V1 已发布（2026-10-27 02:33）

- 展示完整目标、CI与预检后，用户明确回复「确认，发布生产，并输出下一阶段优化方案」；仅授权应用`9cf771de91598370bc77c1e73128ef5889b8a092`/`2026.10.26.2`。范围及全部失败历史由[需求V1](docs/requirements/2026-10-27-room-runtime-archive-v1/README.md)拥有；下一阶段仅输出方案，未纳入本批实施。
- 应用经[PR #422](https://github.com/zdaiwmm/shui-IM/pull/422)合并，完整文件树与最终源`1768145`一致；本地148文件/1114项、85/85浏览器入口和通话专项通过。[精确PR CI 40368042830](https://github.com/zdaiwmm/shui-IM/actions/runs/40368042830) attempt 1及[精确main完整CI 40372398641](https://github.com/zdaiwmm/shui-IM/actions/runs/40372398641/attempts/3) attempt 3成功，Full application verification和同轮镜像已核对。main首轮未定位WebKit诊断、局部attempt取消及完整原样复验保留，不宣称根因已修复。
- [只读预检40375941485](https://github.com/zdaiwmm/shui-IM/actions/runs/40375941485)取得PREFLIGHT_OK。唯一[正式发布40376981116](https://github.com/zdaiwmm/shui-IM/actions/runs/40376981116)经既有production正常审核取得精确DEPLOY_VERIFIED，请求`18bafe71-2cbe-4c39-b384-9bf4851e1bbf`仅派发一次。实际前版`460c57d06081d05419226c5d39f3afb659e1abca`，云工作流来源`188c0869dec4358eccfd5fdf00da03761012ad87`；云回执为2026-10-26 18:22:43.327Z至18:27:38.623Z，外层cloud-publish 401622ms。
- 批次`20261026T182333Z`；linux/amd64镜像`sha256:1bd725ba36c1d560c6f4ff652dce5b42312f13ad3fcc6f66b4ce671394d13414`，归档摘要`18e1a0cce6f62b1a9a26193ac8344583451a8bf05d3ed42fbde7d96fea7d8abf`、210166618字节，绑定main CI 40372398641/attempt 3。
- 首次独立回读18:27:52.993Z至18:27:53.918Z仅备份starting而未通过；应用healthy、SHA/镜像一致、维护门absent。核对既有5分钟interval/start_period并等待后，仅续跑同SHA readback-only；最终2026-10-26 18:33:12.985Z至18:33:16.148Z取得READBACK_OK，3162ms。应用与备份running且healthy，TURN运行且探针none，SHA/镜像、HTTPS、数据库、存储、公开及容器产物摘要、新WebSocket均通过，维护门absent；管理员与通话启用。没有重启或再次切换。
- 脱敏组合证据位于公共Git目录`quiet-room-deliveries/evidence/room-runtime-archive-v1-20261027/production-summary.json`，原始生成回执按本批归档保留。第二独立文档树对账不改变线上应用SHA，也不再次发布；资源清理仅覆盖本批已集成且无使用者的资源。真机与外审仍未验证，公开高安全门槛保持开放。

<a id="release-pc-eight-macos-20261026"></a>
## PC 八项修复与 macOS V1 已发布（2026-10-26 13:11）

- 用户确认[本批 V1](docs/requirements/2026-10-26-pc-eight-macos/README.md)免原型实施，追加更多按钮间距与居中；交付 [PR #418](https://github.com/zdaiwmm/shui-IM/pull/418)后回复「确认，发布生产」。本轮固定应用 `460c57d06081d05419226c5d39f3afb659e1abca`／`2026.10.26.1`，派发前已展示完整目标。实际前版为预检读到的 `530ddf51a03c592959b5db6a765eccc4f2006a51`；规则与云工作流来源 `6b2bc2bbf244b92ac54ebc32cf826f3e6d80f877`，文档提交不替换应用提交。
- 修复 PC 输入背景、返回位置、设置转场、遮蔽页、列表顶部、冗余按钮及更多按钮 8px 间距和居中；本人目录发现的密室可直接申请，原设备在对应密室系统卡中验证并授权。三端限制和新设备历史边界由 PRODUCT／SECURITY／NEW_ROOM_ARCHIVES 拥有。macOS 独立包加载正式站点，网页修复已随本次发布可用。
- 干净源 `91b7fae2fcad0f032b5380d6ba271bad42399af3` 与应用完整文件树同为 `5f1dba9815082148dd9ccbb17dac688aef9c223b`；本地完整验收 145 文件／1100 项、82/82 浏览器入口通过。[PR CI 40268466936](https://github.com/zdaiwmm/shui-IM/actions/runs/40268466936)及[应用 main CI 40270491736](https://github.com/zdaiwmm/shui-IM/actions/runs/40270491736)均 attempt 1 成功，含 Full application verification；本轮再次核对精确 main CI 与镜像身份，未重复产品套件。
- 固定[预检 40272025281](https://github.com/zdaiwmm/shui-IM/actions/runs/40272025281)取得 PREFLIGHT_OK，67717ms；唯一[生产发布 40272152233](https://github.com/zdaiwmm/shui-IM/actions/runs/40272152233)经既有 production 审核取得精确 DEPLOY_VERIFIED。请求 `132bb10b-a5ea-4b2f-a3dc-652a88a52dd5` 只派发一次；云回执 `2026-10-26T05:03:12.992Z` 至 `05:06:33.893Z`，外层 cloud-publish 249640ms。环境保护、云权限、helper 和健康门槛未修改。
- 批次 `20261026T050355Z`；linux/amd64 镜像 `sha256:f2d182e48c714a68afca052168f72e9a57c18494cd2d42e1de950316f539e261`，归档摘要 `bddf3549928e9ab3dc675191b96a8f6a961a1831cb44ad271f5a86075657c86c`、210145811 字节，绑定 main CI 40270491736／attempt 1。
- 首次独立回读 `05:06:49.620Z` 至 `05:06:50.553Z` 仅备份 starting，应用 healthy、精确 SHA／镜像一致、维护门 absent。只读核实备份启动 `05:06:21.572155178Z` 及原 5 分钟 interval／startPeriod 后，仅等待并续跑同 SHA readback-only。最终 `2026-10-26T05:11:33.853Z` 至 `05:11:36.822Z` 取得 READBACK_OK，2967ms：应用与备份 running 且 healthy，TURN 运行且探针 none；HTTPS／数据库／存储、公开及容器产物摘要、新 WebSocket 全通过，维护门 absent，管理员与通话启用。没有重启或再次切换。
- 脱敏组合证据在公共 Git 元数据 `quiet-room-deliveries/evidence/pc-eight-macos-20261026/production-summary.json`；第二记录树不含部署配置，对账不再次发布。macOS 包没有 Developer ID／公证，Intel 运行、摄像头／通话、旧 macOS 与真实 iPhone 验收仍未验证，独立安全审阅门槛保留。本批资源按固定清理入口核验，安装包、截图、证据及当前使用的记录树保留，不清理其他任务。

<a id="release-project-governance-20261026"></a>
## 项目治理与历史记录优化：已切换，后由新版接续（2026-10-26 07:03）

- 用户确认全部六批治理并授权实施；范围、测量及保留条件由[治理需求](docs/requirements/2026-10-25-project-governance/README.md)拥有。展示完整应用、版本、完整 CI 和只读预检后，用户回复「确认，发布生产」，授权应用 `530ddf51a03c592959b5db6a765eccc4f2006a51`／`2026.10.25.2`，无独立消息 permalink。实际前版为 `24c89baa25865fd4bb256851597351e421ce7190`。
- 治理代码经 [PR #415](https://github.com/zdaiwmm/shui-IM/pull/415) 合并；[版本准备 PR #417](https://github.com/zdaiwmm/shui-IM/pull/417) 的源 `23c1897` 与应用完整树同为 `983c6da5ebddc9abbe2ba28722ccd13f37f77f04`。本地版本准备的 145 文件／1098 单元及更新提示专项通过；[PR 完整 CI 40208422866](https://github.com/zdaiwmm/shui-IM/actions/runs/40208422866) 与[精确应用 main CI 40209205163](https://github.com/zdaiwmm/shui-IM/actions/runs/40209205163) 均 attempt 1 成功，含 82/82 浏览器入口、通话、双架构及 Full application verification。此前治理源的完整门禁和未定位诊断保留于需求记录，不据后续绿色抹去原失败。
- 固定[只读预检 40209988578](https://github.com/zdaiwmm/shui-IM/actions/runs/40209988578)取得 PREFLIGHT_OK；本地跟踪等待期间连接中断后，只恢复同一 Run 并核对回执，没有另派预检。唯一[生产发布 40235626485](https://github.com/zdaiwmm/shui-IM/actions/runs/40235626485)经既有 production 审核取得精确 DEPLOY_VERIFIED，请求 `4278caf1-463d-4691-b3a2-c53c339ce32c` 只派发一次。云回执 `2026-10-25T23:00:28.725Z` 至 `23:03:54.153Z`；linux/amd64 镜像 `sha256:cb72d4c09001aeb19acaa884634897a45a27868d21797179ce32926613ac738a`，归档 SHA-256 `8f8d0b860e107ef46ed4acc2aec208d25cba4a4749646ced1da22548019ee33b`、210124005 字节，绑定 main CI 40209205163／attempt 1。外层耗时包含人工审核等待，不作为实际切换耗时。
- 本应用独立回读没有取得 READBACK_OK：首次 `2026-10-25T23:04:17.048Z` 至 `23:04:22.177Z` 在 server-state 阶段以 connectivity 失败；公开首页／健康接口及新 WebSocket 另行检查正常，不等同于完整回读。现有受信 Workbench 只读确认 sshd active，本项目健康探针来源不在当时 SSH 白名单。用户另行批准临时单地址 TCP 22 规则；精确范围新增后，固定 readback-only 于 `2026-10-26T12:52:44.788Z` 仍在同阶段连接失败。新增规则随后删除，界面核验恢复原有 9 条；未扩大来源范围、修改原规则或再次发布。
- 续接时核实主线已由[后续 PC 批次](#release-pc-eight-macos-20261026)发布应用 `460c57d06081d05419226c5d39f3afb659e1abca`／`2026.10.26.1`，该应用包含本批提交；时间线模块与其单测和本批应用相同，调用仍在。后续版本的独立 READBACK_OK 由对应记录拥有，不移用为 `530ddf5` 的回读成功，不回退当前版本补发旧应用。
- 本批授权、精确云回执、两次连接失败及临时规则新增／撤销证据保存在公共 Git 元数据 `quiet-room-deliveries/evidence/governance-release-20261025/`。本次在第二独立工作树补记历史事实，保持最近已验证生产为后续应用；本批资源因原应用完整回读条件未满足、忽略文件和活动对账继续保留。真机、外审、证书续期及灾备边界仍见治理需求和 OPERATIONS。

<a id="release-experience-reliability-20261025"></a>
## 媒体、桌面与本人设备目录 V1 已发布（2026-10-25 12:59）

- 用户确认[前9项V1](docs/requirements/2026-10-25-experience-reliability/README.md)，免本批原型直接实施、合并；第10、11项网络症状由用户撤回。收到完整提交及验证结果后回复「确认，发布生产」。[PR #413](https://github.com/zdaiwmm/shui-IM/pull/413)合并为实际应用`24c89baa25865fd4bb256851597351e421ce7190`／2026.10.25.1，与最终源`a7593549cfabae781534b66c84d7944fcf9465c9`文件树同为`ac1230b5d00a9d556d6f86da8d6045c84865134e`；前一生产`cd8bf37ebc64618834ff4046beb75529a506374e`／2026.10.24.6。
- 视频下拖、表情状态、认证加密预览复用、桌面抽屉和工具面板、设置上下背景、设备卡片及详情字段落实于P1 V1.34。本人已授权设备的目录只同步允许的元数据；发现不授予成员身份或旧历史，列表移除保留原有记录。产品、安全和视觉契约由PRODUCT、NEW_ROOM_ARCHIVES、SECURITY、DESIGN及D-079拥有。
- 本机初次完整构建通过，1075单元通过、11项被既有BACKUP_CAPACITY_LOW门槛阻断，未降低容量策略。原浏览器门禁73通过、图片隐私夹具失败、8未运行；修正真实像素就绪和明确缓存未命中前提后，时间线及图片隐私两引擎专项、最后8入口顺序补跑通过。原失败继续保留，不把组合覆盖表述为一次本机全套成功。最终[PR完整CI40161655093](https://github.com/zdaiwmm/shui-IM/actions/runs/40161655093)及[精确main完整CI40162315313](https://github.com/zdaiwmm/shui-IM/actions/runs/40162315313)均attempt1全部成功，含143文件／1086单元、82浏览器入口、通话、双架构及Full application verification；此前未确认的WebKit原生unread诊断不据复验通过宣称已定位修复。
- 固定[只读预检40162916329](https://github.com/zdaiwmm/shui-IM/actions/runs/40162916329)取得PREFLIGHT_OK；唯一[生产发布40163290907](https://github.com/zdaiwmm/shui-IM/actions/runs/40163290907)通过既有环境审核，固定入口核对精确DEPLOY_VERIFIED，请求`c9337ff4-53ca-4631-a0e9-5cc48cd50bb7`只派发一次。回执`2026-10-25T04:50:43.501Z`至`04:53:59.499Z`，外层cloud-publish294063ms；应用镜像`sha256:521681a2a8da9e0a8fe71515aa7a33ac5280716e14251802df8d484330faff4b`，归档SHA-256`1b3a119ab1a578e202dcc8bb07b4aba30448f53738f80ffeea1f1c7a853428dd`、210133442字节，绑定main CI40162315313／attempt1。未修改环境保护、云权限、helper或健康门槛。
- 首次独立回读仅备份starting；只读核对实际启动`04:53:45.426417945Z`及原5分钟健康检查／启动期后，仅续跑同SHA只读回读，未重启或再次切换。最终`2026-10-25T04:59:22.036Z`至`04:59:25.307Z`取得READBACK_OK，3270ms：应用／备份running且healthy，TURN运行且探针none，精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物摘要和新WebSocket一致，维护门absent。
- 白名单汇总位于公共Git元数据`quiet-room-deliveries/evidence/experience-reliability-20261025/reviewed-summary.json`。独立对账树不含部署配置，文档SHA不替代线上应用；本批资源按固定入口核验，保留原因另存机械结果，不处理其他任务。真实iPhone／iOS27／Safari锁屏卡片及原生工具栏未验证，当前无可用USB iPhone；独立安全审阅与公开高安全声明门槛保持。

<a id="release-admin-v1-20261025"></a>
## 后台管理工作区 V1 已发布（2026-10-25 04:10）

- 用户确认[后台V1](docs/requirements/2026-10-25-admin-v1/README.md)，明确免原型直接实施，要求功能与视觉交互一并交付；随后对完整应用SHA明确回复「确认该提交，授权本批预检及发布审批」，无独立消息permalink。[PR #408](https://github.com/zdaiwmm/shui-IM/pull/408)合并为实际应用`cd8bf37ebc64618834ff4046beb75529a506374e`／2026.10.24.6，与最终源`9093036326ca305fb53902fe5266fccda61577de`完整文件树同为`d66bfe841ba468c767113bb62dd497535a4ae1b9`；前一生产b9afc40／2026.10.24.3。本批包含主线已确认的九主题与进入／表情状态修复，未纳入其他未合并任务。
- 后台重组为总览、密室管理、归档与备份、表情资源、运维诊断、安全与审计六入口，落实九主题、桌面侧栏、手机导航、筛选、详情、焦点及危险操作范围确认。新版本人归档、旧版备份与服务器灾备分别表达；来源密室删除后独立归档保留，接口仅投影必要元数据。灾备状态经独立只读状态卷传递有界白名单摘要；原认证、来源、CSRF、新因素及密码学边界由SECURITY、NEW_ROOM_ARCHIVES与需求记录拥有。
- 最终源干净树本地完整浏览器82/82通过，0失败／0未运行，runner 1332.14秒；当前后台Chromium与本机HTTPS桌面WebKit专项通过，九主题明暗同时验证真实配色和4.5对比度。此前组合94860c0构建通过、1070项单元通过、11项因本机96%磁盘容量门槛阻塞，并记录备份临时目录ENOTEMPTY；没有降低容量策略。原导航过渡4.0829对比度失败通过同步文字／底色及更强配色断言修正，早期候选、主动中断及其他失败保留于需求记录，不冒用其结果。
- [精确PR完整CI40124097710](https://github.com/zdaiwmm/shui-IM/actions/runs/40124097710)与[精确main完整CI40125845098](https://github.com/zdaiwmm/shui-IM/actions/runs/40125845098)均attempt1全部成功，含全部单元／集成、浏览器分片、真实通话、双架构镜像、凭据扫描和Full application verification。九主题与进入修复原批次的WebKit／视频失败原因未定，历史继续保留；本批成功不表示那些旧失败已被定位修复。
- 固定[只读预检40126602588](https://github.com/zdaiwmm/shui-IM/actions/runs/40126602588)原先停在production必需审核；用户授权后正常批准同一运行并续跑，取得PREFLIGHT_OK，未重派预检。唯一[正式云发布40127938112](https://github.com/zdaiwmm/shui-IM/actions/runs/40127938112)正常通过本批已有环境审批，固定入口核对精确DEPLOY_VERIFIED；请求`857e4b92-d1c7-46c0-99f7-377b5e9cde5d`仅派发一次。环境保护、云权限及root helper未修改。
- 发布回执开始`2026-10-24T20:02:15.481Z`、完成`20:05:31.487Z`，批次`20261024T200253Z`；外层cloud-publish 251028ms含正常审核等待。工作流来源与应用均为获批SHA，linux/amd64镜像`sha256:419cb01ef7d517b6eca146e667d6b2264765c3070baf240d32e2b015d8b8afc5`，归档摘要`db9e24f4b8d1467beb4b4d233b555122da69c8c5edfc0044d381816aca535be4`、210107627字节，绑定精确main CI40125845098／attempt1。
- 首次独立回读`2026-10-24T20:05:48.777Z`仅备份starting，应用healthy、精确SHA／镜像一致、维护门absent；只读核实备份启动`20:05:18.499252707Z`及既有五分钟探针／启动期后，待healthy仅续跑同SHA readback-only。最终`20:10:53.824Z`至`20:10:57.015Z`取得READBACK_OK，3190ms：应用／备份running且healthy，TURN运行且探针none；SHA／镜像、HTTPS／数据库／存储、公开及容器资源、新WebSocket一致，管理员及通话启用，维护门absent。没有二次切换。
- 用户另明确授权重设管理员随机密码并保留原TOTP。受信任维护完成保护配置替换，由本次新进程启用；真实HTTPS的新密码／原动态码、会话和退出均通过，验证会话已注销。线上后台releaseId为2026.10.24.6，新增状态通道available，读取mac-pull模式及有效回执；此证据不代表每台设备最新内容已备份。密码、种子及会话材料不进入仓库或发布证据。
- 白名单证据保存于公共Git元数据`quiet-room-deliveries/evidence/admin-v1-20261025/reviewed-summary.json`。独立文档树不含部署配置，知识库提交不替代线上应用SHA；资源按固定清理入口逐项核验，保留项另存机械结果，其他任务不处理。真实iPhone／iOS27／Safari与独立安全审阅尚未验证，公开高安全声明仍受既有门禁约束。

<a id="release-ui-13-fixes-20261025"></a>
## 贴纸、设备接入与十三项体验修复已发布（2026-10-25 00:30）

- 用户确认[十三项V1](docs/requirements/2026-10-24-ui-13-fixes/README.md)，明确免本次原型和流程图；收到完整应用SHA、版本、CI与预检结果后回复「确认，发布生产」，无独立消息permalink。[产品PR #401](https://github.com/zdaiwmm/shui-IM/pull/401)及[测试补修PR #402](https://github.com/zdaiwmm/shui-IM/pull/402)已合并，实际应用固定`b9afc40a53d0cdf594f33d17df526f5af5a03abc`／2026.10.24.3，与补修源`946efdaca25279012044dbe1bafdc9697009f009`完整文件树同为`8171d64cb9db6c5d6589c964bd69f3a1cb4c0817`；前一生产d6c4a84／2026.10.24.2。
- V1.31修复贴纸目录、Fluent重复加载、深色设置下沿与底部入口、历史loading、创建动效、在线样式选中圈、本人设备链接、待发删除取消、图片详情关闭、表情状态过渡、chamberN命名与改名同步、未读favicon。取消待发原子移除持久队列且不回退MLS；本人设备接入及新设备历史边界保持。长期语义由PRODUCT、SECURITY、MEMES、DESIGN及D-078拥有。
- 产品源b7416f8的干净构建与本地80/80浏览器单次完整通过，0失败／0未运行，1354.68秒；完整本地单元1064项通过、11项受既有BACKUP_CAPACITY_LOW阻塞，未降低门槛。补修只改测试与记录，完整主聊天专项通过；新文件树不冒用原80项本地证据。原main CI40108062739的阅读器即时文案断言失败后改为等待真实状态再执行原断言，确切触发时序未记录，未改产品代码、期望或默认超时；更早夹具与失败由需求记录保留。
- [补修PR完整CI40108765789](https://github.com/zdaiwmm/shui-IM/actions/runs/40108765789)与[精确main完整CI40109543492](https://github.com/zdaiwmm/shui-IM/actions/runs/40109543492)均attempt1全部成功，含140文件／1075项单元、全部浏览器分组、通话、审计、凭据扫描、双架构镜像及Full application verification。
- 固定[只读云预检40110723449](https://github.com/zdaiwmm/shui-IM/actions/runs/40110723449)取得PREFLIGHT_OK，155783ms。用户精确确认后，唯一[正式云发布40111067279](https://github.com/zdaiwmm/shui-IM/actions/runs/40111067279)经既有production正常审核取得精确DEPLOY_VERIFIED；请求`16378f4f-ba33-4801-a3a2-1e42fe5b2040`只派发一次，批次`20261024T162124Z`，工作流来源与应用均为获批SHA。未修改环境保护、helper、云权限或健康门槛。
- 云回执开始`2026-10-24T16:20:44.036Z`、完成`16:25:29.990Z`，外层cloud-publish356821ms含正常审核等待。linux/amd64实际镜像`sha256:be8d5ddcc40644cd375aedeba5c476769c00edf0dac1775c91b4fc05e29d40a7`，归档摘要`5d4de0890693e76d6be9600acad313efa84c32a27f1c61d70c54a3f8b9d64da6`、210068654字节，绑定精确main CI40109543492／attempt1。
- 首次独立回读`16:25:57.539Z`至`16:25:58.543Z`仅备份starting未通过，996ms；应用healthy、精确SHA／镜像一致、维护门absent。核实备份启动`16:25:15.07512793Z`及既有五分钟探针／启动期后，只等待并续跑同SHA readback-only，未重启或再次切换。最终回读`2026-10-24T16:30:53.166Z`至`16:30:56.279Z`取得READBACK_OK，3111ms：应用／备份running且healthy，TURN运行且探针none；精确SHA／镜像、HTTPS／数据库／存储、公开及容器资源摘要、新WebSocket一致，维护门absent，管理员及通话启用。公开Service Worker另核对版本2026.10.24.3。
- 白名单脱敏授权、CI、预检／发布及首次／最终回读保存在公共Git元数据`quiet-room-deliveries/evidence/ui-13-fixes-20261025/reviewed-summary.json`。一次证据保存的权限审核超时未执行，受控重试一次成功，生产不受影响。第二个无部署配置工作树仅对账，文档提交不替代线上应用；本批资源按固定清理入口核验，忽略文件、专属元数据及活动目录保留，其他任务不处理。真实iPhone／iOS27／Safari及独立安全审阅未验证，上线回读不替代高安全公开声明门槛。下方均为此前批次历史证据。

<a id="release-ui-consistency-backup-20261024"></a>
## 界面一致性与自动备份控制已发布（2026-10-24 21:43）

- 用户确认[界面V1及自动备份S1](docs/requirements/2026-10-24-ui-consistency-backup/README.md)，本次免交互原型和流程图，直接实施、合并；收到完整应用SHA、版本与CI／预检结果后回复「确认，发布这个提交」，无独立消息permalink。[PR #399](https://github.com/zdaiwmm/shui-IM/pull/399)已合并，实际应用固定`d6c4a84b0811c4b5419e23b87616d4c8bcaaab2c`／2026.10.24.2，与最终源`dfa721e50fe86e2c01ca0e7ea04ceb1869770686`完整文件树同为`8250e28feb38e8bf70e71d37641db7dd254a15ac`；前一生产975c766／2026.10.24.1。
- 统一媒体加载居中、回执位置、在线胶囊连接、设置来源静止及抽屉遮罩／下沿；视频默认应用内最大化并共享图片退出手势；书籍目录／阅读设置及创建密室反馈沿用P1 V1.30。凭证页新增独立自动备份卡，仅控制本浏览器当前密室；关闭保留已备份密文与待传ID，重开续传。五类统计只计成功提交且校验的记录，旧归档通过认证批次链补建，失败显示暂不可用；偏好与计数保存在本机加密保险库，安全边界由NEW_ROOM_ARCHIVES与SECURITY拥有。
- 最终源构建、文档与差异格式检查通过；完整本机浏览器最终原样重跑80/80通过，0失败／0未运行，1327.38秒。首轮通话摄像头升级超时原因未定，未改通话代码、断言或时限；原失败保留。完整单元本机138文件／1064项通过、2文件／11项受既有BACKUP_CAPACITY_LOW门槛阻塞，一次定向复核仍为容量失败，未降低策略。最初完整命令因测试产生未跟踪Python字节码被记为clean=false，已仅删除该自有缓存；最终浏览器记录clean=true。语音和归档的Chromium／桌面WebKit专项，以及视频、设置、阅读器和开关／统计专项通过。
- [精确PR完整CI40095468569](https://github.com/zdaiwmm/shui-IM/actions/runs/40095468569)与[精确main完整CI40097559581](https://github.com/zdaiwmm/shui-IM/actions/runs/40097559581)均attempt1全部成功，含140文件／1075项单元、全部浏览器分组、通话、审计、凭据扫描、双架构镜像及Full application verification。main等待器一次读取注释的网络错误仅接续原run，未重新派发或重跑CI。
- 固定[只读云预检40098486877](https://github.com/zdaiwmm/shui-IM/actions/runs/40098486877)取得PREFLIGHT_OK，122909ms。用户精确确认后，唯一[正式云发布40098694845](https://github.com/zdaiwmm/shui-IM/actions/runs/40098694845)正常通过既有production审核，固定入口核对精确DEPLOY_VERIFIED；请求`1cdff6ed-4b8a-41b1-b130-ba8950bb8091`只派发一次，批次`20261024T133529Z`，工作流来源与应用均为获批SHA。没有修改环境保护、helper、云权限或健康门槛。
- 云回执开始`2026-10-24T13:34:50.149Z`、完成`13:38:11.765Z`，外层cloud-publish274296ms含正常审核等待，工作流执行3分35秒。linux/amd64实际镜像`sha256:9f944f9911aaab0f43ee7a1232ea59ae76b3454f472720262072208f45ed68a4`，归档摘要`3586adaabf161001c205f63e289b11c936ecfbbb92e19cb24ce9725e7a7b25fa`、210069571字节，绑定精确main CI40097559581／attempt1。
- 首次独立回读`13:38:37.369Z`至`13:38:38.533Z`仅备份starting未通过，1157ms；应用healthy、精确SHA／镜像一致、维护门absent。只读核实备份启动`13:37:57.679619225Z`及原5分钟探针／启动期后，仅等待并续跑同SHA readback-only，未重启或再次切换。最终回读`2026-10-24T13:43:26.728Z`至`13:43:30.065Z`取得READBACK_OK，3336ms：应用／备份running且healthy，TURN运行且探针none；精确SHA／实际镜像、HTTPS／数据库／存储、公开及容器资源摘要与新WebSocket一致，维护门absent，管理员及通话启用。额外公开Service Worker核对版本2026.10.24.2。
- 脱敏授权、预检／发布及首次／最终回读、验证摘要保存于公共Git元数据`quiet-room-deliveries/evidence/ui-consistency-backup-20261024/`。第二个无部署配置工作树只做文档对账，文档SHA不替代线上应用；本批资源在对账后按固定清理入口逐项核验，活动目录、忽略缓存及专属回执按规则保留，机械结果另存公共Git元数据，不处理其他任务。真实iPhone／iOS27／Safari及独立安全审阅未验证，上线回读不替代高安全公开声明门槛。下方均为此前批次历史证据。

<a id="release-voice-bubble-integrated-20261024"></a>
## 紧凑语音气泡已发布（2026-10-24 10:01）

- 用户确认[静态V2.3及实施范围](docs/requirements/2026-10-24-voice-bubble-integrated/README.md)，实施中要求收窄最大长度；收到完整应用SHA与验证结果后回复「确认，发布生产」，无独立消息permalink。[PR #397](https://github.com/zdaiwmm/shui-IM/pull/397)已合并，实际应用固定`975c766a2048d1cdd52240a310a4de28f5f2cecb`／2026.10.24.1，与最终源`70aa3cfccc21a3221c78617f04b0b7b5cdf611ce`完整文件树同为`ab4cf2d766fdfce98804e92486ab0139078b7494`；前一生产c87c3ba／2026.10.23.7。
- 语音采用现有消息主题与分组圆角，声波／秒数和时间／原回执同排、右侧元数据略下移；普通字号完整气泡含长引用最多220px，大字按可读空间适配，保留44px点按区域。正常暂停／准备不显示过程文字，真实失败及重试保留；录音、编解码、加密与回执含义未改变。
- 最终干净源构建及80/80本机浏览器入口单次完整通过，0失败／0未运行，1303.568秒；Chromium和桌面WebKit语音／时间线专项通过，含四配色、明暗、200%文字、强制色、长引用、原生播放、错误与重试。初始本机单元1064项通过、11项受94%磁盘触发既有80%容量门槛阻塞，未降低门槛；独立CI完整单元通过。[精确PR完整CI40048868932](https://github.com/zdaiwmm/shui-IM/actions/runs/40048868932) attempt2与[精确main完整CI40050684047](https://github.com/zdaiwmm/shui-IM/actions/runs/40050684047) attempt1成功，包含Full application verification。PR首轮未修改的server字节分页用例触及原5秒时限，仅失败单元任务重跑一次通过，根因未确认；更早选择器修订和主动中断记录保留于需求记录及PR，未放宽断言。
- 固定[只读云预检40051367079](https://github.com/zdaiwmm/shui-IM/actions/runs/40051367079)取得PREFLIGHT_OK，外层216076ms含确认等待。初次放行production审核被自动审批因缺少本次精确SHA确认而拒绝；用户确认后仅接续原run。唯一[正式云发布40051698189](https://github.com/zdaiwmm/shui-IM/actions/runs/40051698189)正常通过既有环境审核，固定publish.mjs核对精确DEPLOY_VERIFIED，请求`6891d6c8-d792-4110-b0a6-54ce72cdbdc8`只派发一次，批次`20261024T015338Z`，工作流来源和应用均为获批SHA；未修改保护、helper、云权限或健康门槛。
- 云回执开始`2026-10-24T01:52:57.348Z`、完成`01:56:14.667Z`；外层cloud-publish284799ms含正常审核等待，工作流执行3分31秒。linux/amd64实际镜像`sha256:332068d9c0fa0c97b8d4a9838f036142ef2fc63690871bd4baa40765c2dcad26`，归档SHA-256`8218689dd090f609953e97b74825ccc6fbfe60e2b8a9673d1ae98ded53a847c9`、210070604字节，绑定精确main CI40050684047／attempt1。
- 首次独立回读`01:56:34.608Z`至`01:56:41.074Z`仅备份starting未通过，6465ms；应用healthy、精确SHA及镜像一致、维护门absent。只读核实备份启动`01:56:01.395919152Z`与原5分钟探针／启动期后，仅等待并续跑同SHA readback-only，不重启或再次切换。最终回读`2026-10-24T02:01:34.063Z`至`02:01:58.161Z`取得READBACK_OK，24097ms：应用／备份running且healthy，TURN运行且探针none；精确SHA／实际镜像、HTTPS／数据库／存储、公开及容器资源摘要和新WebSocket一致，维护门absent，管理员及通话启用。
- 脱敏预检／发布及首次／最终回读、验证摘要保存于公共Git元数据`quiet-room-deliveries/evidence/voice-bubble-release-20261024/`。第二个无部署配置工作树只做文档对账，文档SHA不替代线上应用；本批源树含忽略缓存与专属回执，对账树仍在使用，按规则保留，最终机械核验结果另存公共Git清理回执，其他任务不处理。真实iPhone／iOS27／Safari及独立安全审阅仍未验证，上线回读不替代高安全公开声明门槛。

<a id="release-ui-22-20261024"></a>
## 22项界面与交互修复已发布（2026-10-24 06:43）

- 用户在本聊天确认V1、免交互原型及流程图直接实施、合并和发布，随后多次要求继续生产发布并不再因重复授权中断。[22项V1](docs/requirements/2026-10-24-ui-22-refinements/README.md)拥有范围与确认；原产品[PR #393](https://github.com/zdaiwmm/shui-IM/pull/393)与发布阻塞续修[PR #395](https://github.com/zdaiwmm/shui-IM/pull/395)均已合并。实际应用固定`c87c3ba65f121bec9c3841c8556b6c1a41aea541`／2026.10.23.7，源`0c2028c276aa42c877f6917fc113df1a1e80b069`与其完整文件树均为`bf3b85cba08993a07ddfa7be1276e90156e8adbc`；前一生产c3fa076／2026.10.23.6。
- 页面进退与设置位置、设备／凭证布局、toast／输入背景锁定、在线及媒体状态、弱网立即显示和表情返回恢复由V1验收映射拥有。首轮main CI40000861350的相册返回失败经确定性复现定位：退出动画中的迟到回执刷新旧聊天，提前消耗返回位置意图。仅活跃且不在退出层内的列表渲染，模型、密文与原子持久化不变；原严格断言及失败历史保留。
- 最终干净源构建与80浏览器单次完整通过，0失败／0未运行，1291.18秒。完整单元本机138文件／1064项通过，2文件／11项受既有磁盘容量门槛阻塞，未降低门槛；独立CI全部140文件／1075项通过。[精确PR完整CI40031955493](https://github.com/zdaiwmm/shui-IM/actions/runs/40031955493)与[精确main完整CI40033087998](https://github.com/zdaiwmm/shui-IM/actions/runs/40033087998)均attempt1成功，含全部分组、通话／TURN、审计、双架构镜像及Full application verification。新迟到回执／临时交互遮挡用例在Chromium和WebKit定向通过；可选完整WebKit旧键盘间距11.5px／12px差异及首轮输入高度时序失败由需求证据保留，未放宽断言；真机未验证。
- 固定[只读云预检40034094110](https://github.com/zdaiwmm/shui-IM/actions/runs/40034094110)取得PREFLIGHT_OK，84605ms。唯一[正式云发布40034460194](https://github.com/zdaiwmm/shui-IM/actions/runs/40034460194)正常通过既有production审核，固定publish.mjs核对精确DEPLOY_VERIFIED；请求`be3a0878-1b88-4a0b-a700-9d5259f4f2c5`只派发一次，批次`20261023T223521Z`，工作流来源与应用均为本批SHA。没有修改环境保护、helper、云权限或健康门槛。
- 云回执开始`2026-10-23T22:34:45.104Z`、完成`22:38:01.929Z`；外层cloud-publish242475ms含正常审核等待。linux/amd64实际镜像`sha256:34494a45f12da06666b1e8e62309d3370abdce78fecbcb28d736fa45a3f60c3d`，归档摘要`cc3f263d78d0452a481bbb257fd740143920696bc68b90777679e45d57617122`、210062182字节，绑定精确main CI40033087998／attempt1。
- 初次独立回读`22:38:14.768Z`开始、`22:38:20.510Z`结束，仅备份starting未通过，5740ms；应用healthy、精确SHA及实际镜像一致，维护门absent。核对compose既有5分钟探针及启动期后，只等待并续做同SHA readback-only，不重启、不降低检查、不再次切换。最终仅执行同SHA readback-only，于`2026-10-23T22:43:09.378Z`开始、`22:43:32.048Z`完成，22669ms取得READBACK_OK：应用／备份running且healthy，TURN运行且探针none；精确提交及实际镜像、HTTPS／数据库／存储、公开及容器资源摘要和新WebSocket一致，维护门absent。额外公网Service Worker核对版本2026.10.23.7，管理员及通话启用。
- 脱敏预检／发布及首次／最终回读回执、确定性复现与最终验证摘要保存在公共Git元数据quiet-room-deliveries/evidence/ui-22-release-20261024/。第二个无部署配置工作树只对账，不部署文档SHA；源树仍用于本次发布／回读并有忽略缓存与专属回执，当前对账树在用，按固定清理入口核验并保留，其他任务不处理。真实iPhone／iOS27／Safari及独立安全审阅仍未验证，上线检查不替代高安全公开声明门槛。


<a id="release-media-status-compact-20261023"></a>
## 附件紧凑状态与主线组合已发布（2026-10-23 20:44）

- 用户在本聊天确认合并版本c3fa076／2026.10.23.6后回复「确认，发布生产」；本轮固定完整应用`c3fa0761fa7b97005e4515568333493759cd7243`，未改变目标。应用与最终源`e190bb777db3a9381555c3184858e833597958ce`的完整文件树均为`f9408e97186ad033211fe272df7b68e0c773bb5c`，由[PR #388](https://github.com/zdaiwmm/shui-IM/pull/388)合并。本批包含已合入主线的语音#385、设置#386、查看器#387及倍速#390；产品／安全取舍分别由各需求记录拥有，不纳入未合并分支。
- [附件V1](docs/requirements/2026-10-23-media-status-compact/README.md)统一24px过程／失败、20px完成与至少44px重试热区，修复下载重试反馈结构、上传进度串用、提交失败复用及状态提示，固定接收回执位置；附件原件、消息身份、遮蔽及已读条件保持原契约。
- 最终干净源本地check:full单次通过140文件／1,075项、80/80浏览器入口，0失败／0未运行，浏览器1,249.80秒。[精确PR完整CI39950049081](https://github.com/zdaiwmm/shui-IM/actions/runs/39950049081) attempt2成功、[精确main完整CI39952747000](https://github.com/zdaiwmm/shui-IM/actions/runs/39952747000) attempt1成功，Full application verification均通过。PR首轮恢复批准面板退场超时，一次原样失败任务复验通过，原因未定；更早夹具及CI异常由需求记录／PR保留，未放宽断言或限时。
- 固定[只读云预检39954073168](https://github.com/zdaiwmm/shui-IM/actions/runs/39954073168)取得PREFLIGHT_OK，117,012ms；随后固定入口publish.mjs --cloud --with-readback --environment production按既有production审核登记本次用户授权，唯一[正式云发布39954370227](https://github.com/zdaiwmm/shui-IM/actions/runs/39954370227)取得精确DEPLOY_VERIFIED。请求7472b2d3-d378-4e82-8796-f850a6ed5002仅派发一次，从`76583015b4c9d7d404e0f5bf66d12974065aba7d`切换，批次20261023T123550Z；工作流来源与应用均为获批SHA，未修改保护、helper、云权限或健康门槛。
- 云回执开始2026-10-23T12:35:08.564Z、完成12:38:30.399Z；外层cloud-publish 250,186ms含审核等待，工作流执行3分35秒。linux/amd64镜像`sha256:ce88dbc1b5808233acb25fa46d956eb5cf859a0e293e720cbddbabce50abee90`，归档SHA-256 `cf04d6f3e8633854dcbb3688a7953a990fab55f266e14d5250595d620377e825`、210,066,178字节，绑定精确main CI39952747000／attempt1。
- 首次独立回读12:38:50.749Z仅因backup starting未通过；应用healthy、目标SHA／镜像一致、维护门absent。核实compose既有5分钟启动期和探针间隔后，只续跑同SHA的readback-only，未再次切换、重启或调整检查。最终回读2026-10-23T12:44:10.144Z启动、12:44:13.352Z完成，3,207ms取得READBACK_OK：应用／备份running且healthy，TURN运行且探针none；精确提交、实际镜像、HTTPS／数据库／存储、公开及容器产物和新WebSocket一致，维护门absent；管理员及通话启用。额外公网Service Worker核对版本2026.10.23.6。
- 脱敏预检／发布及初次／最终回读证据保存在公共Git元数据quiet-room-deliveries/evidence/media-status-release-20261023/。第二个无部署配置工作树仅对账，不部署文档提交；本任务源树仍有活动原型、忽略缓存与专属回执，对账树仍被当前会话使用，按清理门禁保留，其他任务不处理。iPhone／iOS27／Safari真机及独立安全审阅未验证；上线回读不替代既有高安全声明门槛。

<a id="release-system-audit-fixes-20261023"></a>
## 系统审计四项修复已发布（2026-10-23 09:42）

- 用户在完整审计交付后要求「修复问题，并合并发布线上」，收到完整应用`76583015b4c9d7d404e0f5bf66d12974065aba7d`／版本2026.10.23.1及验证结果后明确回复「确认发布生产」，无独立消息permalink。[修复V1](docs/requirements/2026-10-23-system-audit-fixes/README.md)拥有四项根因、授权、兼容边界与失败历史；[PR #383](https://github.com/zdaiwmm/shui-IM/pull/383)已合并，源`d629566dd4b00a904bb4aadffbcf81489f4cec02`与应用完整文件树同为`a7a7fafba292dc50236f9436786bca06454c2cd8`。
- 加入及本人归档写事务重核当前授权；新MLS消息先持久保存加密意图，已有密文按发送序列恢复，明确绑定原包的纪元／窗口拒绝才原子重新排队，生命周期取消释放联网等待；数据库备份改在现有备份盘受容量准入约束地暂存，源／Mac接收器共同支持20GiB数据库、32GiB总流。没有数据迁移、身份替换、放宽MLS密钥保留或生产恢复操作。
- 最终干净源固定`delivery:evidence`完整检查通过140文件／1,072项、78/78浏览器，0失败／0未运行，1,211,211ms；通话原生DTLS/视图及20个合成或CDP弱网场景通过，95,025ms。[精确PR完整CI39881535723](https://github.com/zdaiwmm/shui-IM/actions/runs/39881535723)及[精确main完整CI39882511460](https://github.com/zdaiwmm/shui-IM/actions/runs/39882511460)均attempt1全部成功，含Full application verification及双架构镜像。邀请／撤销真实HTTP屏障、33/129条旧混合纪元队列、130条离线跨窗口和超过256MiB合成SQLite的完整备份／空目标恢复由需求记录拥有。
- 固定[只读预检39883429527](https://github.com/zdaiwmm/shui-IM/actions/runs/39883429527)取得PREFLIGHT_OK，266,867ms含正常环境审核等待。Mac固定接收器先原子升级为上述应用SHA九文件包，回读加载成功；plist只变两处runner路径，原环境、strict容量策略、300秒唤醒／12小时快照、目标、日志、旧runner和回滚plist保留。
- 固定入口`publish.mjs --cloud --with-readback --environment production --sha 76583015b4c9d7d404e0f5bf66d12974065aba7d`正常通过既有production审核。唯一[正式云发布39884634179](https://github.com/zdaiwmm/shui-IM/actions/runs/39884634179)核对精确DEPLOY_VERIFIED，请求`8d731c4e-1fee-4e47-8b39-be09693a5171`只派发一次；从`1d7500ff784f2ae14637125876284d1511ccaf60`切换一次，批次`20261023T013446Z`。云回执开始`2026-10-23T01:34:02.914Z`、完成`01:37:23.767Z`，外层cloud-publish 280,246ms含审核等待，工作流执行3分37秒；工作流来源与应用均为获批SHA。未修改保护、helper或云权限。
- linux/amd64实际镜像`sha256:9c9e5f9a72338c087300891d2e13fc75e17baa43aa28d1a1412411dbef6762d2`，镜像归档SHA-256 `d7f486242591c19faf8310db02e9c07f9b67e09bb313d78c8f44435cacca5e5d`、210,027,859字节，绑定上述精确main CI／attempt1。首次独立回读于`01:37:44.702Z`仅因backup starting未通过，应用healthy、精确镜像一致、维护门absent。只读核实备份启动`01:37:10.942732115Z`与既有5分钟探针／启动期后，仅等待并续跑同SHA readback-only，未再次部署、重启或放宽检查。
- 新Mac接收器实际拉取`2026-10-23T01:38:46.846Z`快照，`01:40:39.732Z`完成，113,632ms；独立磁盘复核、持久回执及服务器ACK均通过，总1,198,012,300字节。实际SQLite为217,993,216字节，未越过旧256MiB单文件上限；大数据库边界由本地合成测试证明。自动审批首次误判为向远端上传，经完整数据流及脱敏目标一致性核验后正常重新审核通过，执行原接收动作，无变更传输方向或目标。
- 最终只读回读`2026-10-23T01:42:27.056Z`启动、`01:42:30.079Z`完成，3,021ms取得READBACK_OK：应用／备份running且healthy，TURN运行且探针none；精确SHA／实际镜像、HTTPS／数据库／存储、公开与容器产物及新WebSocket一致，维护门absent；管理员及通话启用。额外公网Service Worker确认2026.10.23.1。脱敏证据及原审计副本保存于公共Git元数据`quiet-room-deliveries/evidence/system-audit-fixes-20261023/`；不包含配置、密钥或备份内容。
- 第二个无部署配置的独立文档树只对账，不部署文档提交。本批资源按固定入口核验，原审计未跟踪材料、源树忽略缓存／专属回执及正在使用的对账目录保留，其他任务不处理。真实iPhone／物理认证器和外部独立密码学审计仍未完成；本轮代码／端到端独立复核不替代既有高安全声明门槛，也不表示系统不存在其他缺陷。

<a id="release-repair-reentry-20261022"></a>
## 同浏览器重新进入续修已发布（2026-10-23 06:26）

- 用户收到完整应用`1d7500ff784f2ae14637125876284d1511ccaf60`、版本`2026.10.22.3`与完整验证／只读预检结果后明确回复「确认，发布生产」，随后回复「继续」，无独立消息permalink。延续[原数据保留及重新进入修复](docs/requirements/2026-10-22-repair-history-scope/README.md#同一故障的重新进入续修2026-10-22)，对应[PR #380](https://github.com/zdaiwmm/shui-IM/pull/380)，完整文件树与最终源9cb9c84相同。正常本机解锁后验证同历史的唯一当前有效接替端；当前活跃身份核验后解除误报；初次认证超时重试。原保险库、历史、原件、草稿与旧身份待发保留，实际撤销仍拒绝，旧待发不重放。
- 最终干净源9cb9c84完整本地检查通过137文件／1063项、76/76浏览器入口，0失败、0未运行，总1182477毫秒。[精确PR完整CI39771529282](https://github.com/zdaiwmm/shui-IM/actions/runs/39771529282)与[精确应用main完整CI39774081400](https://github.com/zdaiwmm/shui-IM/actions/runs/39774081400)均attempt1成功，含Full application verification、全部浏览器分片、通话／TURN、审计及双架构镜像。桌面与合成iPhone双端流程、真实IndexedDB负例由需求记录拥有；用户真机和独立安全审阅未验证。
- 固定[只读预检39775308627](https://github.com/zdaiwmm/shui-IM/actions/runs/39775308627)核对PREFLIGHT_OK，86646毫秒。唯一[正式云发布39776526944](https://github.com/zdaiwmm/shui-IM/actions/runs/39776526944)的请求`962e4acf-8b60-4c2d-9f66-2320544160b6`仅派发一次；暂停期间原run一直停在production环境审核、未切换。用户要求继续后，由现有配置审核账号通过正常审核，未修改保护、云权限或helper。固定入口取得精确DEPLOY_VERIFIED，从`57c0c50a33cafabcf3bb4c1fd5703b4cabcb11e3`实际切换一次，批次`20261022T221835Z`，云回执开始`2026-10-22T22:17:57.808Z`、完成`22:21:09.307Z`；工作流来源d04eef3，应用固定获批1d7500f。
- linux/amd64镜像`sha256:130976889a10e26929eb29335239f5534bb3d5bfe2f59b718ce7a2f1d6450477`，镜像归档SHA-256 `950f946479daf717367860f0cf0022fbe7c20d0aecf0bc48cdd9279b1c8eb2e4`、210012046字节，绑定精确main CI39774081400／attempt1。入口cloud-publish计时36504220毫秒含约10小时环境审核等待，不作为实际切换耗时；云部署步骤192秒，工作流执行3分24秒。分项有嵌套，不相加或冒充无等待总耗时。
- 首次独立回读`2026-10-22T22:21:23.356Z`仅backup starting未通过，828毫秒；应用healthy、SHA／实际镜像一致、维护门absent。只读核对备份启动`2026-10-22T22:20:55.429295226Z`及既有5分钟探针／启动期后，只续跑同SHA readback-only，不重启、不放宽门禁、不再次部署。最终只读回读于`2026-10-22T22:26:16.535Z`启动、`22:26:19.652Z`完成，3116毫秒取得READBACK_OK：应用／备份running且healthy，TURN运行且探针none；精确SHA／实际镜像、HTTPS／数据库／存储、公开与容器资源摘要及新WebSocket一致，维护门absent。额外公开Service Worker确认版本2026.10.22.3；管理员与通话启用。
- 授权、原run接续、精确CI、预检／发布回执、初次／最终回读及探针、公开版本脱敏证据保存在公共Git元数据`quiet-room-deliveries/evidence/repair-reentry-20261022/`，位于两任务树及其专属Git目录之外。第二个无部署配置文档树只对账，不部署文档SHA。本批两树含忽略缓存、专属回执及使用中的对账资源，保留并按固定清理入口记录原因；其他任务不处理。实际用户记录未接入，不能宣称原聊天已找回；保留原浏览器网站数据。

<a id="release-repair-history-scope-20261022"></a>
## 重新接入历史归属修复已发布（2026-10-22 16:05）

- 用户收到完整应用`57c0c50a33cafabcf3bb4c1fd5703b4cabcb11e3`、版本`2026.10.22.2`及完整验证结果后明确回复「确认，发布生产」，无独立消息permalink。[历史归属V1](docs/requirements/2026-10-22-repair-history-scope/README.md)优先保留原密室和聊天记录，对应[PR #377](https://github.com/zdaiwmm/shui-IM/pull/377)；应用完整文件树与最终源141934c相同，交付记录PR #378不替代应用SHA。新本机主密钥使用独立记录范围；正常本机解锁后完整核验原历史所有者，另存当前授权的关联，保留原保险库、出错槽位、聊天密文、原件、草稿及归档，未清理用户数据或放宽撤回校验。
- 干净产品源3824c1b本地完整检查通过137文件／1062项与76/76浏览器入口，1177136毫秒；最终源141934c只增加两行测试等待，产品源码相同，桌面／合成手机完整定向再次通过。[最终PR完整CI39740188666](https://github.com/zdaiwmm/shui-IM/actions/runs/39740188666)及[精确应用main完整CI39741655522](https://github.com/zdaiwmm/shui-IM/actions/runs/39741655522)均attempt 1成功，所有浏览器分片、通话／TURN、审计、双架构镜像及Full application verification通过。首轮夹具确认时序失败由需求记录保留；用户两台真实设备及独立安全审阅未核验。
- 固定[只读预检39743870647](https://github.com/zdaiwmm/shui-IM/actions/runs/39743870647)核对PREFLIGHT_OK，71985毫秒。确认没有其他运行中的发布后，固定入口`publish.mjs --cloud --with-readback --environment production --sha 57c0c50a33cafabcf3bb4c1fd5703b4cabcb11e3`通过既有production审核，唯一[正式云发布39744046759](https://github.com/zdaiwmm/shui-IM/actions/runs/39744046759)成功。请求`11fc2936-b029-4eec-9ccd-5e0c0560a55a`只派发一次，从`e870c819ecf9377c5920bdacf8384abb3335601f`实际切换一次，批次`20261022T075752Z`；回执完成于`2026-10-22T08:00:20.028Z`，工作流来源3955b31，应用始终固定获批SHA。未修改环境保护、helper或云权限。
- 本机初次跟踪因GitHub API连接错误在279909毫秒中止；只读核对原run已success后，通过同run `--resume 39744046759 --with-readback`核对精确DEPLOY_VERIFIED，接续5597毫秒，没有派发第二个工作流或重跑云命令。linux/amd64镜像`sha256:9f63f5f5c0ce07b5b4363c3816cfed8a568cf854249450957449b495162bd1cb`、归档摘要`45463a4329175eab912ef9a3d9ea3b85e3f431a79c1a5ad1509092cb24f4cb4f`、210018886字节，绑定精确main CI／attempt 1。分项计时不冒充无中断总用时。
- 首次独立回读`2026-10-22T08:04:24.295Z`仅因backup starting未通过，应用healthy、SHA／镜像一致、维护门absent。只读核对备份启动`2026-10-22T08:00:08.062110311Z`及既有5分钟探针／启动期后，仅续跑同SHA readback-only，未再次部署、重启或放宽门禁。最终回读于`2026-10-22T08:05:31.879Z`启动、`08:05:35.112Z`完成，3232毫秒取得READBACK_OK：应用／备份running且healthy，TURN运行且探针none；精确SHA／实际镜像、HTTPS／数据库／存储、公开与容器资源摘要及新WebSocket一致，维护门absent。额外公开Service Worker读取确认版本2026.10.22.2，管理员与通话启用。
- 授权、精确CI、预检／发布、跟踪接续、首次及最终回读、备份探针和公开版本脱敏证据保存于公共Git元数据`quiet-room-deliveries/evidence/repair-history-scope-20261022/`，位于两任务树及其专属Git目录之外。第二个不含部署配置的文档树只对账，不发布文档SHA；本批按固定资源清理门禁核验，忽略缓存、专属回执和使用中的文档资源保留，其他任务不处理。上线健康不代表用户原聊天已找回，需在原浏览器刷新、正常解锁后核验，保留网站数据。

<a id="release-vault-archive-size-20261022"></a>
## 自动备份保险库容量修复已发布（2026-10-22 11:48）

- 用户收到完整应用`e870c819ecf9377c5920bdacf8384abb3335601f`、版本`2026.10.22.1`及本地／完整CI通过结果后明确回复「确认，发布生产」，无独立消息permalink。本批仅发布[容量修复V1](docs/requirements/2026-10-22-vault-archive-size/README.md)，对应[PR #374](https://github.com/zdaiwmm/shui-IM/pull/374)，与源82f4493完整文件树相同；交付记录PR #375不替代应用SHA。修复完整附件分块自动备份后保险库可写不可读及由此引起的跨窗口更新误报，保留原应用锁、密钥、认证和有效记录，不清理用户数据。
- 精确[PR完整CI39714894308](https://github.com/zdaiwmm/shui-IM/actions/runs/39714894308)和[应用main完整CI39716597665](https://github.com/zdaiwmm/shui-IM/actions/runs/39716597665)均attempt 1成功，含137文件／1062项、76浏览器入口、通话／TURN、审计、文档／凭据扫描及双架构镜像，Full application verification通过。本地干净源check:full全部通过，1148.875秒；Chromium／WebKit完整分块、中断重开同ID续传及原件逐字节恢复、桌面／合成手机双端备份和设备接替均通过。真实iPhone与用户两端实际记录、独立安全审阅仍未核验。
- 固定[只读预检39717892831](https://github.com/zdaiwmm/shui-IM/actions/runs/39717892831)核对PREFLIGHT_OK，预检耗时67797毫秒；确认没有其他运行中的正式发布后，固定入口`publish.mjs --cloud --with-readback --environment production --sha e870c819ecf9377c5920bdacf8384abb3335601f`正常通过既有production审核。唯一[正式云发布39718034225](https://github.com/zdaiwmm/shui-IM/actions/runs/39718034225)核对精确DEPLOY_VERIFIED，请求`938b70c8-44bc-47a2-98e8-9fb70dd28576`只派发一次，从`d6367caf9dd7b9066d966e0431bc87b7b34d7d49`切换一次，批次`20261022T034039Z`。回执完成于`2026-10-22T03:43:15.859Z`，云发布244231毫秒；工作流来源bffc1d1，应用始终固定获批SHA，没有修改环境保护、helper或云权限。
- linux/amd64镜像`sha256:9bde0480619e17bbc385c3150aa1991339cb09c60f34b85d4cd97cd83c1cea30`，归档摘要`04847b4207ab98fabd3c333071faf5889feeb0fa84fa5cf4cf8b053208152b08`、210012310字节，绑定上述精确main CI／attempt 1。首次独立回读于`2026-10-22T03:43:29.229Z`仅因backup starting未通过，应用healthy、SHA／镜像一致、维护门absent；只读核对备份启动`2026-10-22T03:43:02.336433634Z`及其既有5分钟探针／启动期，等待后只执行同SHA readback-only，没有再次部署或重启。
- 最终独立回读于`2026-10-22T03:48:26.708Z`启动、`03:48:30.709Z`完成，3997毫秒取得READBACK_OK：应用／备份running且healthy，TURN运行且探针none；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物、新WebSocket全部一致，维护门absent。额外公开Service Worker读取确认版本2026.10.22.1。管理员与通话启用；上线健康不等于用户两台真机已恢复。
- 授权、精确CI、预检／部署、首次及最终回读、探针周期与公开版本脱敏证据保存于公共Git元数据`quiet-room-deliveries/evidence/vault-archive-size-20261022/`。独立文档树只对账，不发布文档SHA；本批资源按固定清理门禁核验，忽略缓存、专属回执及使用中的记录资源保留，其他任务不处理。

<a id="release-chamber-24-polish-20261022"></a>
## Chamber 24项精修已发布（2026-10-22 02:39）

- 用户收到完整应用`d6367caf9dd7b9066d966e0431bc87b7b34d7d49`、版本`2026.10.21.4`、完整CI及只读预检结果后明确回复「确认，发布生产」，无独立消息permalink。本批为[24项V1](docs/requirements/2026-10-22-chamber-24-polish/README.md)，包含新版标签页图标；凭证引导仍以导出原图回验成功才显示已设置。[PR #371](https://github.com/zdaiwmm/shui-IM/pull/371)源a861d37与获批应用完整文件树一致；交付记录PR #372仅更新文档，不替代应用候选。
- [PR完整CI39647621013](https://github.com/zdaiwmm/shui-IM/actions/runs/39647621013) attempt 1及[精确main完整CI39649212709](https://github.com/zdaiwmm/shui-IM/actions/runs/39649212709)最新attempt 2成功，137文件／1062项、76浏览器入口、通话／TURN、审计、文档／凭据扫描及双架构镜像通过。main首轮恢复授权超时及表情FLIP断言失败，一次完整原样复验通过，根因未确定；本机有界续修和容量阻断由需求记录保留。原生iPhone／iOS27 Safari、iPhone Chrome键盘与帧率、系统分享及独立安全审阅仍未验证。
- 固定只读[预检39652152441](https://github.com/zdaiwmm/shui-IM/actions/runs/39652152441)核对PREFLIGHT_OK后，确认无其他运行中的正式发布。固定入口`publish.mjs --cloud --with-readback --environment production --sha d6367caf9dd7b9066d966e0431bc87b7b34d7d49`正常通过既有production审核，唯一[正式云发布39653189687](https://github.com/zdaiwmm/shui-IM/actions/runs/39653189687)核对精确DEPLOY_VERIFIED，请求`f46d8fc7-343d-417a-ba75-4462cf9c7e36`只派发一次，从`242270bb56e2992f078cb36cd9f85718986f1351`实际切换一次。批次`20261021T183100Z`，回执完成`2026-10-21T18:33:37.719Z`，云发布262643毫秒。工作流来源为文档主线`682413dbbca425a25510f77fa0b98f2d7c013f31`，应用仍固定为获批SHA；未修改环境保护、helper或云权限。
- linux/amd64镜像`sha256:c59ac394411304d826fa9ff78f854215f91b732550398c1f6ec62f0fbbe551fc`，归档摘要`b08c43ffbaaa1b219a0d608a4d204291844dbb7aae703343f60082a042597cb4`、210032525字节，绑定上述精确main CI／attempt 2。首次独立回读仅backup starting，应用healthy、SHA／镜像一致、维护门absent；只读核对备份启动`2026-10-21T18:33:27.581271338Z`及既有5分钟探针／启动期，等待后仅续跑同SHA readback-only，未再次部署、重启或放宽检查。
- 最终独立回读于`2026-10-21T18:39:07.225Z`启动、`18:39:29.567Z`完成，22342毫秒取得READBACK_OK：应用／备份running且healthy，TURN运行且探针none；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物及新WebSocket一致，维护门absent。额外生产GET核对新版SVG／32px PNG favicon原始字节、MIME和版本化页面引用通过。管理员与通话启用；上线健康不等于真机或独立安全审阅。
- 授权、CI身份、预检／部署、首次及最终回读、探针周期及生产图标脱敏证据保存于公共Git元数据`quiet-room-deliveries/evidence/chamber-24-polish-20261022/`，不随任务工作树删除。独立文档树对账，不发布文档SHA；本批资源按固定清理门禁核验，忽略调试数据／缓存、专属回执与当前协调目录保留，其他任务目录不处理。

<a id="release-device-access-page-20261021"></a>
## 页面恢复与设备接入失效指引已发布（2026-10-21 21:25）

- 用户在收到[PR #368](https://github.com/zdaiwmm/shui-IM/pull/368)已合并及提交242270b后明确回复「确认，发布生产」，本次授权绑定完整应用`242270bb56e2992f078cb36cd9f85718986f1351`、版本`2026.10.21.3`；无独立消息permalink。发布包含PR #365页面／恢复流程、#366／#367的WebKit兼容及退出请求修复、#368独立设备失效页，未纳入其他未合并任务。范围与早期失败见[页面修订](docs/requirements/2026-10-21-chamber-polish/README.md)及[设备失效页V1](docs/requirements/2026-10-21-device-access-page/README.md)。
- [精确main完整CI39604665955](https://github.com/zdaiwmm/shui-IM/actions/runs/39604665955) attempt 1成功，包含完整构建／单元及集成、76浏览器入口、通话／TURN、依赖审计、文档／凭据扫描、双架构镜像及Full application verification。设备页本地完整136文件／1050项及76入口通过；PR最终组合137文件／1059项及完整CI通过。原生iPhone／iOS27／Safari与独立安全审阅未验证。
- 本机只读连接、环境及helper核对通过。发现另一会话已先启动相同SHA的doctor后，撤销本任务尚未执行的重复只读预检39605892274；通过固定`--prepare --resume 39605886930`核对既有[只读预检](https://github.com/zdaiwmm/shui-IM/actions/runs/39605886930)的PREFLIGHT_OK，不重复执行云命令。正式切换前核对没有其他运行中的正式发布。
- 固定入口`publish.mjs --cloud --with-readback --environment production --sha 242270bb56e2992f078cb36cd9f85718986f1351`正常通过既有production审核，唯一[正式云发布39606425821](https://github.com/zdaiwmm/shui-IM/actions/runs/39606425821)于`2026-10-21T13:19:53.906Z`核对DEPLOY_VERIFIED，从`8d6256a7b1d9bb783f11fcc85de57284ce1324a2`实际切换一次。工作流来源与应用均为获批SHA；云发布入口283744毫秒，未修改环境保护、helper或云权限。
- linux/amd64镜像`sha256:9f3d13898e3a44c36e6d980d2bf287e9e873554c9f16e6adfbc0901efd2895c5`，归档摘要`217889d6d8ee6371456c83ff36b9dd9bc841b45f0522b17bb0dd4605838f8706`、209961168字节，绑定上述精确main CI／attempt 1。首次独立回读仅因backup starting未通过；应用healthy、SHA／镜像一致、维护门absent。只读核对备份启动`2026-10-21T13:19:40.274070509Z`及原有5分钟探针／启动期后，仅续跑同SHA readback-only，未再次部署、重启或放宽检查。
- 最终独立回读于`2026-10-21T13:25:03.036Z`启动，3320毫秒取得READBACK_OK：应用／备份running且healthy，TURN运行且探针none；线上SHA、实际镜像、HTTPS／数据库／存储、公开与容器产物及新的WebSocket一致，维护门absent。管理员与通话启用；回读不代表真机或独立安全审阅。
- 授权、CI身份、预检／部署及两次脱敏回读证据已保存到公共Git元数据`quiet-room-deliveries/evidence/device-access-page-20261021/`。第二个不含部署配置的独立文档树只对账；文档提交不替代线上应用或触发再次部署。本批工作树按固定清理门禁核验，活动资源、忽略缓存及专属回执保留，不处理其他任务。

<a id="release-invite-privacy-20261021"></a>
## 邀请、隐私引导与密室名称已发布（2026-10-21 14:01）

- 用户确认V2并免原型直接实施、合并，随后对完整应用`8d6256a7b1d9bb783f11fcc85de57284ce1324a2`、版本`2026.10.21.1`回复“确认，发布生产”，无独立消息permalink。[需求记录](docs/requirements/2026-10-21-invite-privacy/README.md)拥有范围、失败历史及验收。[PR #362](https://github.com/zdaiwmm/shui-IM/pull/362)源`c9a4d988cf7fc0bbd34fc279b973488c99f3aa34`与应用完整文件树`e552491cf073fe5de3f348df24617508e25ece2d`一致。
- [PR完整CI39548764053](https://github.com/zdaiwmm/shui-IM/actions/runs/39548764053)最新attempt 2及[精确main完整CI39550197797](https://github.com/zdaiwmm/shui-IM/actions/runs/39550197797) attempt 1成功，含Full application verification、通话／TURN、依赖审计、凭据扫描及双架构镜像。本机最终构建／135文件1046项通过，74浏览器入口按50+16+1+7逐项对账，初轮失败与有界原样复验保留，不记为单次全套绿色。
- 新密室加入／对方续入／精确旧设备接替均24小时；邀请文案与倒计时、三步真实状态及主题色、恢复凭证直达、应用锁默认30秒闲置与通行密钥自动一次、标准锁控件、本机chamberN及当前私密标题一并上线。恢复PNG与独立口令仍只在本机读取，服务端不获得恢复口令或种子；长期契约由NEW_ROOM_ARCHIVES与移动视觉V1.20拥有。
- 固定[只读预检39550996742](https://github.com/zdaiwmm/shui-IM/actions/runs/39550996742)取得PREFLIGHT_OK。唯一[正式云发布39551555627](https://github.com/zdaiwmm/shui-IM/actions/runs/39551555627)由`publish.mjs --cloud --with-readback --environment production --sha 8d6256a7b1d9bb783f11fcc85de57284ce1324a2`核对DEPLOY_VERIFIED，请求`eb94385a-d955-4f7d-8140-a890e9c0718c`只派发一次，从`1efb1fc2d307d36afdfde7038410e42b4b71c366`切换一次，批次`20261021T055050Z`，回执完成于`2026-10-21T05:56:21.445Z`，外层云发布550142毫秒。工作流来源`cbe2f677a1efe0426d8e0166d57b9006e515a865`与获批应用分开，现有production审核正常完成，未改环境保护或helper。
- linux/amd64镜像`sha256:0d1e92176ec928cb8c5c9e662d15c1bd9c9bfd071fb2e199c25ef82e00d78c0f`，归档摘要`4cf41b5a77ce7876c2a165df621bd4cdce32cf378265e0cd35b341b5627fe104`、209937398字节，绑定精确main CI／attempt 1。首次独立回读仅备份starting；只读核对其启动于`2026-10-21T05:56:08.259056629Z`且既有探针间隔／启动期均5分钟后，只续跑相同SHA的readback-only，未重复切换或放宽门禁。
- 最终独立回读于`2026-10-21T06:01:31.944Z`取得READBACK_OK，耗时3185毫秒：应用／备份running且healthy，TURN运行且探针none；精确SHA／实际镜像、HTTPS／数据库／存储、公开与容器产物摘要及新WebSocket一致，维护门absent，管理员及通话启用。未读取真实消息、附件或备份内容。
- 脱敏授权、CI、发布、首次及最终回读与启动探针证据保存在公共Git元数据`quiet-room-deliveries/evidence/invite-privacy-20261021/`，位于任务树及其专属Git目录之外。第二个无部署配置文档树`invite-privacy-delivery-record-20261021`只对账；文档SHA不替代线上应用。本批两个工作树仍由当前任务使用，源树还有依赖／构建缓存及专属回执，依固定清理门禁保留，不处理其他任务。
- 原生iPhone／iOS27／Safari、物理认证器和独立安全审阅未完成；上线健康不等于真机或安全审计。下方为历史生产快照。

<a id="release-room-archives-20261020"></a>
## 新密室与本人归档已发布（2026-10-20 23:15）

- 用户确认 S2 精简流程、操作反馈统一 toast、仅处理新密室且不做旧数据迁移；本任务合并后回复「确认，发布生产」。本次固定应用为 `1efb1fc2d307d36afdfde7038410e42b4b71c366`、版本 `2026.10.20.1`，无独立消息 permalink；没有纳入后续其他提交。[需求记录](docs/requirements/2026-10-20-room-archive-static/README.md)拥有流程确认与验收，原型未重画。
- [PR #360](https://github.com/zdaiwmm/shui-IM/pull/360)源 `55c07ad3276759a02191526c5439383de5ba82ef` 与应用完整文件树 `a91c4751a9960b0e43553dc0e0cbee94ce5ea9b9` 一致。[精确 PR CI39441095729](https://github.com/zdaiwmm/shui-IM/actions/runs/39441095729)与[精确 main CI39442365387](https://github.com/zdaiwmm/shui-IM/actions/runs/39442365387)均 attempt 1 完整通过，含浏览器、通话／TURN、依赖审计、凭据扫描与双架构镜像。本机最终构建／135 文件 1044 项检查、73／73 浏览器入口分段与 360 个组件呈现组合通过；早期失败与未运行的真机验证保留在实施记录，分段不记为单次全套运行。
- 新创建与一次性短链接、精确同类设备接替、本机密室切换删除、可选应用锁、默认端到端加密归档、长口令保护 PNG 恢复卡及原子私有历史导入一并上线。恢复历史进入当前密室的本人备份，不向对方分享；不迁移或清理旧数据。长期契约与视觉规范分别由 NEW_ROOM_ARCHIVES、D-073 和 V1.19 拥有。
- 固定[只读云预检39445084305](https://github.com/zdaiwmm/shui-IM/actions/runs/39445084305)取得 PREFLIGHT_OK，唯一[正式云发布39445347565](https://github.com/zdaiwmm/shui-IM/actions/runs/39445347565)通过 `publish.mjs --cloud --with-readback --environment production --sha 1efb1fc2d307d36afdfde7038410e42b4b71c366` 核对 DEPLOY_VERIFIED。请求 `0b30adb8-dda1-4dd9-8a74-aee94414a56b` 只派发一次，从 `a639f7bcaa436c21b4efa8ab27a6afa60f5a09c3` 实际切换一次，批次 `20261020T150747Z`，回执完成于 `2026-10-20T15:10:24.691Z`，外层云发布 260625 毫秒。工作流来源与应用 SHA 相同，现有 production 审核正常完成，未修改环境保护或 helper。
- linux/amd64 镜像 `sha256:35ed84d4687885addd59124149c272c30b83957ea2e5b6ac265d0be465b2514c`，归档摘要 `fdca9c93e021c702d51bb722d26e845b1e006fe5e803f232dbd5049b581daf54`、209914907 字节，绑定上述精确 main CI／attempt 1。首次独立回读仅备份 starting，应用 healthy；只读核对备份实际启动 `2026-10-20T15:10:16.311352065Z` 及既有 5 分钟探针／启动期后，只续跑同 SHA readback-only，未重复发布或放宽健康门禁。
- 最终独立回读于 `2026-10-20T15:15:51.226Z` 取得 READBACK_OK，耗时 3256 毫秒：应用／备份 running 且 healthy，TURN 运行且探针 none；精确 SHA／镜像、HTTPS／数据库／存储、公开与容器资源摘要及新 WebSocket 一致，维护门 absent，管理员及通话启用。未读取真实消息、附件或备份内容。
- 脱敏授权、CI、预检、发布、回读及启动探针证据保存于公共 Git 元数据 `quiet-room-deliveries/evidence/room-archives-20261020/`，位于任务树及专属 Git 目录之外。第二个无部署配置文档树 `room-archive-release-record-20261020` 仅对账；文档 SHA 不替代线上应用。原开发树的原型仍在查看，且有截图／构建缓存与专属回执；当前对账树仍在使用，本批资源依固定门禁保留，不处理其他任务。
- 原生 iPhone／iOS 27／Safari、物理认证器和独立安全审阅未完成。旧恢复卡不会因重新导出或改变口令而自动失效；上线健康不等于安全审计。AGENTS、公开高安全门槛及其他长期边界保持；下方为历史生产快照。

<a id="release-mobile-settings-chat-fixes-20261019"></a>
## 聊天与设置修订已发布（2026-10-19 21:14）

- 用户明确免原型、直接实施；展示完整应用`a639f7bcaa436c21b4efa8ab27a6afa60f5a09c3`、版本`2026.10.19.5`、完整CI／预检及真机缺口后，回复「确认，发布生产」。授权仅绑定本次精确应用，无独立消息permalink；范围、实现、验证及早期失败由[需求V1](docs/requirements/2026-10-19-mobile-settings-chat-fixes/README.md)拥有。
- [PR #358](https://github.com/zdaiwmm/shui-IM/pull/358)源`c92dc6d2a7ad2d7dfebc26f67cc2825112ec34ce`与上述应用完整文件树`00a7ef41e65db82673c181b60377329b8d31a70c`一致。本机最终干净源完整通过131文件／1034项、71／71浏览器入口（1057887毫秒）；[精确PR完整CI39252474500](https://github.com/zdaiwmm/shui-IM/actions/runs/39252474500)最新attempt 2及[精确main完整CI39255255231](https://github.com/zdaiwmm/shui-IM/actions/runs/39255255231) attempt 1成功，含通话／TURN、审计、凭据扫描及双架构镜像。PR首轮既有邀请续入20秒超时，仅原样重跑失败作业一次后通过。
- 固定[只读云预检39256519096](https://github.com/zdaiwmm/shui-IM/actions/runs/39256519096)取得PREFLIGHT_OK；更早的39255396615因main CI仍在运行而停止，未切换。唯一[正式云发布39257169305](https://github.com/zdaiwmm/shui-IM/actions/runs/39257169305)由`publish.mjs --cloud --with-readback --environment production --sha a639f7bcaa436c21b4efa8ab27a6afa60f5a09c3`核对DEPLOY_VERIFIED，请求`572e31e4-6d06-45a3-962b-001a10d60df6`只派发一次，从`7d21b371809e69a16f35d6f8930ebcad16809a14`实际切换一次，批次`20261019T130623Z`。回执完成于`2026-10-19T13:09:10.434Z`，外层云发布251616毫秒；工作流来源与应用SHA一致，正常production审核依本次精确用户授权完成，环境保护未修改。
- linux/amd64镜像`sha256:f0a1d0e7b74bc0a0d7fa4066a3fe8c97232baf8313f0d1880614bb583473f859`，归档摘要`20c6bb3a7b2b02637ebab05910d229c6dbe659c29e985e02e09ccbd403cbee50`、209872942字节，绑定上述main CI／attempt 1。首次独立回读于`2026-10-19T13:09:22.178Z`仅备份starting失败，应用healthy；只读核对备份实际启动`2026-10-19T13:08:58.633579861Z`及既有5分钟探针／启动期后，只续跑同SHA readback-only。辅助元数据查询首次因普通用户无Docker权限被拒，随后使用既有回读sudo通道只读核验，未修改权限。
- 最终独立回读于`2026-10-19T13:14:17.730Z`开始，3127毫秒后在`2026-10-19T13:14:20.858Z`取得READBACK_OK：应用／备份running且healthy，TURN运行且探针none；精确SHA／镜像、HTTPS／数据库／存储、公开及容器资源摘要、新WebSocket一致，维护门absent，管理员及通话启用。
- 脱敏授权、CI、预检、发布、两次回读及启动探针证据位于公共Git元数据`quiet-room-deliveries/evidence/mobile-settings-chat-fixes-20261019/`，在任务树及专属Git目录之外。第二个无部署配置文档树`mobile-settings-chat-fixes-release-record-20261019`从获批应用建立，仅对账；文档SHA不替代线上应用。视觉V1.18及overview已同步，无新增长期身份／密码学取舍；AGENTS和安全门槛保持。仅核验本批资源，忽略缓存／专属回执及活动文档树按固定门禁保留。真实iPhone／iOS27／Safari触控、原生键盘及独立安全审阅未完成；下方均为历史生产快照。

<a id="release-chamber-invite-reentry-20261019"></a>
## 原邀请续入与首页地址归一已发布（2026-10-19 19:52）

- 向用户展示完整CI、PREFLIGHT_OK与验证缺口后，用户明确确认`7d21b371809e69a16f35d6f8930ebcad16809a14`（`2026.10.19.4`）发布到生产。授权仅绑定本次精确应用，无独立消息permalink；范围和失败历史由[需求V1](docs/requirements/2026-10-19-chamber-invite-reentry/README.md)拥有。同浏览器原受邀方解锁原保险库、复用原设备和历史，续接未完成加入任务，并以history.replaceState无刷新地整理为首页`/`；无本机凭据的旧邀请不新增访问授权。
- 实现源`02b9c73d0e5e544b6c661b25b0600a5574a0b1b0`由[PR #354](https://github.com/zdaiwmm/shui-IM/pull/354)合并；版本源`5eee40792cb80864a2390c7480f6693047e7975f`由[PR #356](https://github.com/zdaiwmm/shui-IM/pull/356)合并为本次应用，版本源与应用完整文件树一致。发布包仅补版本元数据及记录，运行代码与最终实现一致。
- 最终实现本机构建／131文件1034项与完整70浏览器入口通过；发布包本机check及Chamber定向复核通过，精确[发布PR完整CI39242244680](https://github.com/zdaiwmm/shui-IM/actions/runs/39242244680) attempt 1与[main完整CI39243198868](https://github.com/zdaiwmm/shui-IM/actions/runs/39243198868)最新attempt 3成功，含70入口、通话、依赖审计、凭据扫描、双架构镜像和Full application verification。main首轮新标签页续入20秒超时，失败分片重跑为匹配最新attempt镜像而主动取消，原代码／断言不变的一次完整复验通过；watch API超时仅接续原run。
- 固定[只读云预检39245305548](https://github.com/zdaiwmm/shui-IM/actions/runs/39245305548)取得PREFLIGHT_OK；用户精确确认后，唯一[正式云发布39246479625](https://github.com/zdaiwmm/shui-IM/actions/runs/39246479625)由publish.mjs --cloud --with-readback核对DEPLOY_VERIFIED。请求`e5a59bab-b3a0-4d25-9653-b6b0cb50d119`只派发一次，从`24d5a0f5aab6c5ca561cbd6e9f122170c2b8a501`实际切换一次，批次`20261019T114417Z`，外层云发布344279毫秒（含环境审核等待）。审核通过当前配置的required reviewer账号依本次精确用户授权正常完成，未修改环境保护、helper或云权限。
- linux/amd64镜像`sha256:078c891254d0e01b6808e6f7a4718b427b386e292215bfb60afb6c5f75f4ab36`，归档摘要`2c167f553208c73072bfc7cf5ac3402460eba97376a469005e510c426bf96e8a`、209960377字节，绑定上述main CI／attempt 3。首次独立回读仅备份starting，应用healthy；只读核对备份实际启动`2026-10-19T11:46:44.289496213Z`及既有5分钟探针／启动期后，仅续跑同SHA readback-only，未重发或放宽健康门禁。
- 独立回读于`2026-10-19T11:52:03.011Z`开始并在3251毫秒取得READBACK_OK：应用／备份running且healthy，TURN运行且探针none；SHA／镜像、HTTPS／数据库／存储、公开与容器资源及新WebSocket一致，维护门absent。管理员及通话启用，未读取真实消息、附件或备份内容。
- 脱敏授权、CI、预检、发布、两次回读和备份探针证据位于公共Git元数据`quiet-room-deliveries/evidence/chamber-invite-reentry-20261019/`，在任务树及专属Git目录之外。第二个无部署配置的文档工作树`chamber-invite-reentry-release-record-20261019`从获批应用建立，仅对账；文档提交不替代线上应用。核对D-072、overview、AGENTS与安全门槛，无新增长期取舍；本批资源依既有清理门禁核验，活动、缓存／回执及晚于应用的文档资源按规则保留。WebKit页面退出资源取消诊断单列；原生iPhone／iOS27／Safari和独立安全审阅未完成。

<a id="release-remove-legacy-migration-20261019"></a>
## 旧空间迁移已移除并发布（2026-10-19 18:56）

- 用户明确取消找回并要求移除全部旧空间迁移；展示完整应用`24d5a0f5aab6c5ca561cbd6e9f122170c2b8a501`、版本`2026.10.19.3`、完整CI、只读预检及验证缺口后，回复「确认，发布 2026.10.19.3 到生产。」。授权绑定本次精确应用，无独立消息permalink；范围与失败历史由[需求V1](docs/requirements/2026-10-19-remove-legacy-migration/README.md)拥有。下方旧迁移入口记录仅作历史，不能继续指引用户迁移。
- [PR #352](https://github.com/zdaiwmm/shui-IM/pull/352)源`a994cf08c829f1cfcc301160165815bd56c75271`与上述应用完整文件树`ce5299b8266c04ee663d21eeb0c46ebd0527b079`一致。设置／备份入口、绑定接口、迁移暂存验证、回执与共同切换移除，历史未完成绑定不再启动新版服务；普通旧备份、新密室身份、双人恢复与附件校验保留。未执行用户数据清理或找回，不保证撤下功能可恢复原设备访问。
- 本机`check:full`单次完整通过131文件／1034项和70／70浏览器入口（1041.86秒）；[精确PR完整CI39231427009](https://github.com/zdaiwmm/shui-IM/actions/runs/39231427009) attempt 1与[精确main完整CI39233464616](https://github.com/zdaiwmm/shui-IM/actions/runs/39233464616)最新attempt 2成功，含通话、认证TURN、审计、双架构镜像及Full application verification。main首轮TURN TCP统计断言失败保留，原代码／断言未改，一次完整复验通过；额外WebKit未读Fetch错误门禁未通过，不与注册全套或真机证据混淆。
- 固定[只读云预检39235541353](https://github.com/zdaiwmm/shui-IM/actions/runs/39235541353)取得PREFLIGHT_OK。正常production审核后，唯一[云发布39239776319](https://github.com/zdaiwmm/shui-IM/actions/runs/39239776319)由`publish.mjs --cloud --with-readback --environment production --sha 24d5a0f5aab6c5ca561cbd6e9f122170c2b8a501`核对DEPLOY_VERIFIED，回执完成于`2026-10-19T10:50:37.300Z`。请求`efeefb28-a217-493b-ade0-3a9a80c594aa`只派发一次，从`073fe5f25b6fa1af684d9b9deb1a377bfa897b2b`实际切换一次，批次`20261019T104710Z`，入口云发布308608毫秒。工作流来源`fe26f4f07dbc3acb1fb904b35bbb2942c0e36b25`仅比应用多已合并对账文档，未改发该SHA、helper或环境保护。
- linux/amd64镜像`sha256:ffbab9803b3e473f4e1b770b050dde58af21ce759e0a59810e603b0e70bd35ec`，归档摘要`9621cd0ba357474973d6eefd41c4122cab41e38d5574e35aefd9bc726711c224`、209957502字节，绑定上述main CI／attempt 2。首次独立回读仅backup starting失败；只读核对实际启动`2026-10-19T10:50:24.106421211Z`、既有5分钟探针／启动期后只续跑同SHA回读。第二次容器均健康、HTTPS健康通过，公开产物阶段约10秒超时；直接逐个读取首页、sw及四个版本资源均200，再原样续跑回读成功，未重发或放宽超时／断言。
- 独立READBACK_OK于`2026-10-19T10:56:18.755Z`完成，3291毫秒：应用／备份running且healthy，TURN运行且探针none；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物及新WebSocket一致，维护门absent，管理员及通话启用。本次未读取真实消息、附件或备份内容。
- 脱敏授权、CI、预检、发布和三次回读证据位于公共Git元数据`quiet-room-deliveries/evidence/remove-legacy-chamber-migration-20261019/`，在任务树及其专属Git目录之外。第二个无部署配置的文档树`remove-legacy-migration-release-record-20261019`从核实main fe26f4f建立，仅对账，不再次发布文档SHA。核对overview、D-071、AGENTS与安全门槛，无新增长期取舍；仅核验本批资源，活动、缓存／回执、晚于应用的文档资源及已取消的未提交找回现场依固定门禁保留，不处理其他任务。原生iPhone／iOS27／Safari、额外WebKit完整门禁与独立安全审阅未完成。

<a id="release-chamber-migration-entry-20261019"></a>
## 旧空间迁移入口与返回补修已发布（2026-10-19 16:32）

- 用户明确要求直接补齐正常设置入口、修复返回备份页循环并合并发布；展示完整应用`073fe5f25b6fa1af684d9b9deb1a377bfa897b2b`、版本`2026.10.19.2`、完整CI、PREFLIGHT_OK及未验证项后，回复「确认发布」。授权绑定本次精确应用，无独立消息permalink；范围与失败历史由[需求V1](docs/requirements/2026-10-19-chamber-migration-entry/README.md)拥有。
- [PR #350](https://github.com/zdaiwmm/shui-IM/pull/350)源`265db001f104a435dd314e058cfa217dda611e10`与上述应用完整文件树一致。正常入口为「聊天 → 设置 → 旧空间迁移」，未完成时可继续，成功后收起；兼容备份片段一次消费，返回不循环，桌面关闭设置释放打开标志。沿用原设备、全部可核验历史／附件／草稿／偏好、双方确认及完整性校验，无新增设备验证，不改服务端或密码学协议。
- [精确PR完整CI39215161679](https://github.com/zdaiwmm/shui-IM/actions/runs/39215161679)与[精确main完整CI39217296436](https://github.com/zdaiwmm/shui-IM/actions/runs/39217296436)均attempt 1成功：132文件／1049项、全部70浏览器入口、通话、依赖审计、文档／凭据扫描、双架构镜像和完整verify。本机构建／1049项、原设备迁移及干净源通话／20种合成弱网通过；首轮check:full在未改的spaces直接渲染夹具遇到runtimeAbort为空，35项通过，唯一一次定向复验通过，34项顺序续跑全部通过。70入口为分段覆盖，不写作本机单次完整命令通过或真机证据。
- 固定[只读云预检39218143908](https://github.com/zdaiwmm/shui-IM/actions/runs/39218143908)取得PREFLIGHT_OK。正常production审核后，唯一[云发布39222342683](https://github.com/zdaiwmm/shui-IM/actions/runs/39222342683)由固定入口`publish.mjs --cloud --with-readback --environment production --sha 073fe5f25b6fa1af684d9b9deb1a377bfa897b2b`核对DEPLOY_VERIFIED，成功回执时间`2026-10-19T08:27:06.879Z`；从`5acd37b82b51d0a4363ad4d6a9627ebbc684f2bc`实际切换一次，批次`20261019T082414Z`，云发布入口276527毫秒。未修改helper、云权限或访问控制。
- 生产镜像`sha256:c03749cf163aa2f8df8c0379d03581939cc8b55c8767b83287bf2f70d86b6d9e`，归档摘要`5b7ed688917cb24bf31162991f76e5e2a2636f5defb7f72614a80e6f454c5858`，209968295字节、linux/amd64，绑定上述精确main CI／attempt 1。首次独立回读仅因backup starting失败；只读核对其实际启动为`2026-10-19T08:26:57.403057834Z`，既有探针间隔／启动期均5分钟，等到检查窗口后仅续跑同SHA的readback-only，没有重发。
- 独立READBACK_OK于`2026-10-19T08:32:24.039Z`完成，3432毫秒：应用／备份running且healthy，TURN运行且探针none；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物及新WebSocket一致，维护门absent。管理员及通话启用；原生iPhone／iOS27／Safari、真实公网弱网与独立安全审阅未由此次回读证明。
- 脱敏发布／两次回读及备份探针证据保存于公共Git元数据`quiet-room-deliveries/evidence/chamber-migration-entry-return-20261019/`。第二独立、无部署配置的文档树只对账发布事实，文档提交不替代线上应用、不触发再次部署；仅核验本批开发资源，活动或无法证明已进入本次发布的资源按固定门禁保留。

<a id="release-chamber-local-migration-ui-20261019"></a>
## 原设备完整迁移与 Chamber 十二项界面修订已发布（2026-10-19 13:37）

- 用户确认双方在各自原设备／原浏览器迁移，保留全部可核验历史、双人确认和完整性校验，并明确直接实施、免流程图；展示完整应用`5acd37b82b51d0a4363ad4d6a9627ebbc684f2bc`、版本`2026.10.19.1`、完整CI、PREFLIGHT_OK和真机／独立安全审阅缺口后，回复「确认，发布生产」。授权绑定本次精确应用，无独立消息permalink；范围与失败历史由[需求V2](docs/requirements/2026-10-19-local-migration-ui/README.md)拥有。
- [PR #348](https://github.com/zdaiwmm/shui-IM/pull/348)源`7e4f9f407b302e29c55c052a5557ab45303517a4`与上述应用完整文件树一致。真实云端历史经双方根授权解密到独立加密暂存区，记录／投影／原文件持久回读一致后共同切换；保留原聊天、创建者保险箱、草稿和偏好归属，响应丢失回查接续，不要求额外设备验证。普通新增设备历史权限不扩大。十二项排版、验证码、输入／创建、设置与真实在线爱心动效修订一并纳入，长期边界D-070及视觉V1.17。
- [精确PR完整CI39201969635](https://github.com/zdaiwmm/shui-IM/actions/runs/39201969635) attempt 1和[精确main完整CI39202696922](https://github.com/zdaiwmm/shui-IM/actions/runs/39202696922)最新attempt 3成功：132文件／1049项、全部70浏览器入口、通话及认证TURN UDP／TCP媒体、文档／凭据扫描、依赖审计、双架构构建与Full application verification。main首轮WebKit第二空间新参与者未进入聊天超时，原因未完全定位；原断言本机双引擎与一次云端失败分片复验通过。attempt 2完整汇总成功后，只刷新生产AMD64镜像作业及依赖汇总，取得真实最新attempt 3镜像，不重复浏览器重试、不放宽绑定门禁。一处本机watch网络超时只接续原RunID。
- 本机最终构建／1049项、双原浏览器迁移、实际组件UI及20场景原生通话通过；本机浏览器为多个开发候选累计69／70入口分段，spaces未定位，初始check:full移动调试超时配套Chromium定向复验通过，不能写作冻结SHA本机整套成功或真机证据。前两轮PR旧爱心断言与旧协议密码夹具失败及保留原帮助返回事件的修正详见同一需求记录。
- 提前doctor预检39202899446因main CI未通过而停止；最终固定[云预检39204503851](https://github.com/zdaiwmm/shui-IM/actions/runs/39204503851)取得PREFLIGHT_OK。正常production审核后，唯一[云发布39204765546](https://github.com/zdaiwmm/shui-IM/actions/runs/39204765546)于`2026-10-19T05:32:42.484Z`核对DEPLOY_VERIFIED，工作流与应用均为获批SHA，从`b7a90f4708ffaa3c5599f9e98db4851fd28485c2`实际切换一次，批次`20261019T053009Z`；入口云发布249110毫秒。未修改helper或环境保护。
- linux/amd64镜像`sha256:bfc62b2750f86d8564fa1fd6f5dbbb68380c2ce856479dbd1ac975b407a8cb50`，归档摘要`0aafe1c15c03e0b6260bff8f8d2d65749bc1a0e7eb2f5064e40dac64359131f8`、209969031字节，绑定上述main CI／attempt 3。首次独立回读仅backup starting失败；只读核对实际启动`2026-10-19T05:32:33.797649815Z`及既有五分钟探针／启动期后，只续跑同SHA readback-only，没有再次部署。
- 独立READBACK_OK于`2026-10-19T05:37:59.954Z`完成，3393毫秒：应用／备份running且healthy，TURN运行且探针none；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物、新WebSocket一致，维护门absent，管理员与通话启用。脱敏授权、CI、预检、发布与两次回读保存在公共Git元数据`quiet-room-deliveries/evidence/chamber-local-migration-ui-20261019/`，位于任务树及其专属Git目录之外。
- 第二个无部署配置文档树只对账，文档SHA不部署；本批资源依固定门禁核验，缓存／回执／活动或晚于应用的文档资源保留，不处理其他任务。已核对overview、D-070、AGENTS与安全门槛，无新增长期取舍。原生iPhone／iOS27／Safari与独立安全审阅仍未完成，公开高安全声明继续受[安全门槛](PRODUCTION_SECURITY_GATE.md)约束。下方为历史发布快照。

<a id="release-audit-challenge-join-20261019"></a>
## 个人根挑战与旧加入重放修复已发布（2026-10-19 08:10）

- 用户在获知两项复现与修复、完整应用`b7a90f4708ffaa3c5599f9e98db4851fd28485c2`、版本`2026.10.18.5`、精确main完整CI、PREFLIGHT_OK及本机/真机缺口后回复「确认，发布生产」，授权此精确提交，无独立消息permalink。[需求V1](docs/requirements/2026-10-19-audit-challenge-join-fixes/README.md)拥有IM-SHUI-003/004的前提、最小修复与失败历史；未证明消息明文泄露或已撤销设备重新获得权限。
- [PR #346](https://github.com/zdaiwmm/shui-IM/pull/346)源`253c313002fe883d5f594e3e31aec896b684915c`与应用完整文件树一致。匿名挑战签发不占他人持久额度，专用持久HMAC认证签发，根签名/事务一次消费及升级前挑战兼容保留；旧join重试校验原设备凭据、active及恢复fencing。[PR完整CI39176736736](https://github.com/zdaiwmm/shui-IM/actions/runs/39176736736)和[精确main完整CI39178072775](https://github.com/zdaiwmm/shui-IM/actions/runs/39178072775)均attempt 1成功：130文件/1028项、70浏览器入口、通话/TURN、依赖审计、文档/凭据扫描、双架构镜像及Full application verification。
- 本机定向9文件/41项通过；完整构建及1018项通过，10项既有备份传输被主机93%已用/严格80%容量门禁阻断。69/70浏览器入口分段通过，原合成视口/输入高度动画用例两次超时原因未定位，云端同用例通过；移动调试首次本机Chrome超时后，固定Playwright原断言复验通过。未改无关产品或断言规避，不写成本机全量或真机通过。
- 固定[云预检39178586083](https://github.com/zdaiwmm/shui-IM/actions/runs/39178586083)取得PREFLIGHT_OK。正常production审核后，唯一[云发布39178883752](https://github.com/zdaiwmm/shui-IM/actions/runs/39178883752)核对DEPLOY_VERIFIED于`2026-10-19T00:05:01.133Z`，工作流与应用均为获批SHA，从`618aa5c2e3e59b4bb669949c021d4d0f47dcb635`实际切换一次；批次`20261019T000231Z`。未修改helper或环境保护。
- linux/amd64镜像`sha256:6624d80439bd706eb2f7e0c3d3d097678c6cabc440dce1465e8dde38b0035316`，归档摘要`ff37c2b520c7cbb8334d899b6abee2ec31f8d970036e13eafd72c976bdb20170`、209963453字节，绑定上述精确main CI/attempt 1。首次独立回读仅backup starting失败；只读核对实际启动`2026-10-19T00:04:49.054158389Z`及既有5分钟探针/启动期后，只续跑同SHA readback-only。
- 独立READBACK_OK于`2026-10-19T00:10:18.475Z`（北京时间08:10）完成，3251毫秒：应用/备份running且healthy，TURN运行且探针none；SHA/镜像、HTTPS/数据库/存储、公开与容器产物及新WebSocket一致，维护门absent，管理员与通话启用。脱敏授权、CI、预检、发布及两次回读证据保存于公共Git元数据`quiet-room-deliveries/evidence/audit-challenge-join-fixes-20261019/delivery.json`。
- 第二个无部署配置文档树只对账，文档SHA不发布；本批资源按固定门禁收尾，不处理其他任务。代码批已更新安全契约和测试入口，本轮治理核对overview/decisions/AGENTS/安全门槛，无新增长期产品取舍。原生iPhone/iOS27/Safari与独立安全审阅未完成，公开高安全声明继续受[安全门槛](PRODUCTION_SECURITY_GATE.md)约束。

<a id="release-audit-storage-legacy-20261019"></a>
## 附件回收与旧协议重试修复已发布（2026-10-19 01:06）

- 用户在获知两项修复、完整应用`618aa5c2e3e59b4bb669949c021d4d0f47dcb635`、版本`2026.10.18.4`、完整CI、云预检和验证缺口后回复「确认，发布生产」，授权本次精确提交，无独立消息permalink。[需求V1](docs/requirements/2026-10-18-audit-storage-legacy-fixes/README.md)拥有审计复现、范围和失败历史；历史无索引孤立文件另行盘点，不自动删除。
- [PR #344](https://github.com/zdaiwmm/shui-IM/pull/344)源`cf077d54fd3a64c3312403f5e945fc71e71ef26b`与上述应用完整文件树一致。普通、目录签名、TTL和管理员删除持久登记文件清理，成功清理后才释放全局额度；legacy-v1发送前持久化信封，普通重试和重开复用同字节。[PR完整CI39143316572](https://github.com/zdaiwmm/shui-IM/actions/runs/39143316572) attempt 1和[精确main完整CI39145033773](https://github.com/zdaiwmm/shui-IM/actions/runs/39145033773) attempt 2均通过128文件／1019项、全部70浏览器入口、通话／TURN、文档／凭据扫描、依赖审计、双架构镜像及完整应用verify。首轮main WebKit第二空间超时原因未完全定位；同树本地双引擎和完整原样重验通过，失败保留。本机70入口为分段覆盖，10项既有备份传输受磁盘容量门禁阻断，未削弱检查。
- 固定[云预检39146297235](https://github.com/zdaiwmm/shui-IM/actions/runs/39146297235)取得PREFLIGHT_OK。固定唯一[云发布39147348248](https://github.com/zdaiwmm/shui-IM/actions/runs/39147348248)核对精确DEPLOY_VERIFIED，回执完成于`2026-10-18T17:01:22.452Z`；工作流来源与应用均为获批SHA，从`a0136ba5574d5489b7f565ceff56cef9a6114f18`实际切换一次，批次`20261018T165851Z`。正常production审核保留；两次本机监听延迟均停止唯一旧watcher后按原RunID固定resume核对回执，没有重新派发云命令或改动helper／环境规则。
- 镜像`sha256:fdfd83b54a80e20503be0e066ccacef46f034dc053d5f774b8497baae8fb0905`、归档摘要`7e6fb0c03dfd12b8b62e69afa23b13620066e528f68f395342df2ce580406fac`、209951304字节、linux/amd64，绑定精确main CI／attempt 2。首次独立回读于`2026-10-18T17:02:29.737Z`仅因备份starting未通过；应用healthy、SHA／镜像一致、维护门absent。只读核对备份启动`2026-10-18T17:01:13.454643719Z`和既有5分钟探针／启动期后，只续跑同SHA readback-only。
- 最终独立READBACK_OK于`2026-10-18T17:06:35.263Z`（北京时间01:06）完成，3661毫秒：应用／备份running且healthy，TURN运行且探针none；SHA／镜像、HTTPS／数据库／存储、公开及容器产物、新WebSocket一致，维护门absent，管理员与通话启用。
- 脱敏授权、CI、预检、发布及两次回读证据保存于公共Git元数据`quiet-room-deliveries/evidence/audit-storage-legacy-fixes-20261018/delivery.json`，位于任务树及其专属Git目录之外。第二个无部署配置文档树仅对账，文档SHA不发布；本批资源按固定门禁收尾，不处理其他任务。原生iPhone／iOS27／Safari和独立安全审阅未完成，公开高安全声明继续受[安全门槛](PRODUCTION_SECURITY_GATE.md)约束。

<a id="release-chamber-mobile-refinements-20261018"></a>
## Chamber 九项移动交互修订已发布（2026-10-18 23:03）

- 用户确认九项V1并明确免原型／流程图；展示完整应用`a0136ba5574d5489b7f565ceff56cef9a6114f18`、版本`2026.10.18.3`、完整CI、预检和真机缺口后，回复「确认，发布生产」。本次授权仅绑定该精确应用，无独立消息permalink；需求与失败历史由[需求V1](docs/requirements/2026-10-18-chamber-mobile-refinements/README.md)拥有，长期边界D-068及视觉V1.16。
- [PR #342](https://github.com/zdaiwmm/shui-IM/pull/342)源`a95f3603b5cda55ab74a7c173125500dde795862`与上述应用完整文件树一致。[精确PR完整CI39135415938](https://github.com/zdaiwmm/shui-IM/actions/runs/39135415938) attempt 2及[精确main完整CI39136579275](https://github.com/zdaiwmm/shui-IM/actions/runs/39136579275) attempt 1成功，含1013项单测、全部70浏览器入口、通话／TURN、文档、凭据扫描、依赖审计、双架构镜像和完整verify。PR首次WebKit合成通知密钥初始化NotSupportedError保留，原样重跑失败分片一次通过，未改产品绕过；本机70入口为31＋39分段覆盖，最终小屏备份专项通过，不充当最终干净SHA证明；10项本机备份传输受容量门禁阻断的失败保留。
- 固定[云预检39137393603](https://github.com/zdaiwmm/shui-IM/actions/runs/39137393603)核对该SHA的PREFLIGHT_OK。首次workflow查询GET因TLS超时失败，按唯一请求ID核实未创建远端任务后才重新通过固定入口预检。正常production审核保留；预检审核仅作用于已核验的doctor请求。
- 用户确认后，固定入口`publish.mjs --cloud --with-readback --environment production --sha a0136ba5574d5489b7f565ceff56cef9a6114f18`核对精确DEPLOY_VERIFIED，[云发布39138037282](https://github.com/zdaiwmm/shui-IM/actions/runs/39138037282)成功回执时间`2026-10-18T14:58:08.849Z`，入口云发布291711毫秒；工作流来源与应用均为获批SHA，从`0e781e37f9222c0615ee8a1d9b336af8b6cf6053`实际切换一次，批次`20261018T145522Z`。未修改helper、云权限或环境规则。
- 镜像`sha256:a29a13f63bd3d51ceb71f9f223e10038bbae052dad6826d543f93fa364b3e724`、归档摘要`dd8599af2d7acf45dfdb90da36930af6f81a2f8e1f89ad771b5b57dc8aaab540`、209956130字节、linux/amd64，绑定精确main CI／attempt 1。首次独立回读于`2026-10-18T14:58:37.517Z`仅因备份starting失败；应用healthy、精确SHA／镜像匹配、维护门absent。只读核对备份启动`2026-10-18T14:57:54.694607077Z`及既有5分钟interval／startPeriod后，仅续跑同SHA readback-only，未再次部署。
- 最终独立READBACK_OK于`2026-10-18T15:03:38.721Z`（北京时间23:03）完成，3299毫秒：应用／备份running且healthy，TURN运行且探针none；精确SHA／镜像、HTTPS／数据库／存储、公开及容器产物、新WebSocket均通过，维护门absent，管理员与通话启用。
- 脱敏授权、预检、发布和两次回读证据保存于公共Git元数据`quiet-room-deliveries/evidence/chamber-mobile-refinements-20261018/delivery.json`，位于任务树及专属Git目录之外。第二个无部署配置文档树基于上述应用对账，文档SHA不发布；本批资源依固定清理门禁处理，缓存／专属回执／活动或归属不明资源保留，不处理其他任务。原生iPhone／iOS27／Safari与独立安全审阅仍未完成，高安全公开声明继续受[安全门槛](PRODUCTION_SECURITY_GATE.md)约束。下方为历史生产快照。

<a id="release-chamber-invite-recovery-20261018"></a>
## Chamber 验证码续接与身份找回已发布（2026-10-18 11:03）

- 用户确认五项V1并明确免原型／流程图；展示完整应用`0e781e37f9222c0615ee8a1d9b336af8b6cf6053`、版本`2026.10.18.2`、完整CI及真机缺口后，回复「确认，发布生产」，授权原只读预检及该精确提交。需求与边界由[需求V1](docs/requirements/2026-10-18-chamber-invite-recovery/README.md)拥有，无独立消息permalink。
- [PR #340](https://github.com/zdaiwmm/shui-IM/pull/340)源`83f39c3772636a0800249964583598c072a68bb9`与上述应用完整文件树一致。[PR完整CI39089391951](https://github.com/zdaiwmm/shui-IM/actions/runs/39089391951)及[精确main完整CI39090862458](https://github.com/zdaiwmm/shui-IM/actions/runs/39090862458) attempt 1均通过127文件／1013项、70浏览器入口、通话／TURN、依赖审计、文档／凭据扫描及双架构镜像。本机冻结源的全部70浏览器入口通过；完整本机命令的10项备份传输仍受92%磁盘容量门禁阻断，原失败保留，未放宽策略。
- 固定只读[云预检39091328176](https://github.com/zdaiwmm/shui-IM/actions/runs/39091328176)取得PREFLIGHT_OK。固定入口`publish.mjs --cloud --with-readback --environment production --sha 0e781e37f9222c0615ee8a1d9b336af8b6cf6053`核对精确DEPLOY_VERIFIED，[云发布39091750776](https://github.com/zdaiwmm/shui-IM/actions/runs/39091750776)回执成功时间`2026-10-18T02:58:32.917Z`，云发布入口253947毫秒；从`05271513e506fb96148e73d8408d2a67b03f224a`实际切换一次，批次`20261018T025606Z`。正常production审核保留，工作流来源与应用均为获批SHA。
- 镜像`sha256:f2fc074f4696892f840e3bd6c0b491c9d128884f5ab3233a30cad239611891de`、归档摘要`7d6bf65f92d3290424b9a1c4881ceac2bcc76eb38c4839161638640cde83bd01`、209945383字节、linux/amd64，绑定精确main CI／attempt 1。首次独立回读于`2026-10-18T02:58:57.788Z`仅因备份starting失败；应用healthy、SHA／镜像匹配、维护门absent。只读核对备份实际启动`2026-10-18T02:58:22.139940394Z`及既有5分钟探针／启动期后，仅续跑同SHA readback-only，没有再次部署。
- 最终独立READBACK_OK于`2026-10-18T03:03:36.551Z`（北京时间11:03）完成，3555毫秒：应用／备份running且healthy，TURN运行且探针none；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物摘要、新WebSocket一致，维护门absent，管理员及通话启用。
- 脱敏授权、交付、预检、发布及两次独立回读证据保存于公共Git元数据`quiet-room-deliveries/evidence/chamber-invite-recovery-20261018/delivery.json`，位于任务树及其专属Git目录之外。第二个无部署配置文档树基于实时main `0e781e37f9222c0615ee8a1d9b336af8b6cf6053`对账，文档SHA不发布；本批资源按固定入口核验，不处理其他任务。原生iPhone／iOS27／Safari及独立安全审阅仍未完成，高安全公开声明继续受[安全门槛](PRODUCTION_SECURITY_GATE.md)约束。下方均为历史生产快照。

<a id="release-chamber-chat-continuity-20261018"></a>
## Chamber 聊天接续与隐私交互修复已发布（2026-10-18 09:21）

- 用户确认八项V1并明确免除原型／流程图；展示完整应用`05271513e506fb96148e73d8408d2a67b03f224a`、版本`2026.10.18.1`、完整CI／只读预检及真机缺口后，另回复「确认，发布生产」。需求、产品边界及本机历史失败由[需求V1](docs/requirements/2026-10-18-chamber-chat-continuity/README.md)拥有，无独立消息permalink。
- [PR #338](https://github.com/zdaiwmm/shui-IM/pull/338)源`d16c90ba88fd29dc7738820b62c79cc5d9ba6661`与上述应用完整文件树一致。[PR完整CI39083976981](https://github.com/zdaiwmm/shui-IM/actions/runs/39083976981)及[精确main完整CI39084861952](https://github.com/zdaiwmm/shui-IM/actions/runs/39084861952) attempt 1均通过127文件／1012项、70浏览器入口、通话／TURN、依赖审计、文档／凭据扫描及双架构镜像。最终本机64项顺序续跑与前6项通过证据分开记录，不把早期失败的完整命令改记为通过；备份容量环境失败未通过放宽策略处理。
- 固定只读[云预检39085360953](https://github.com/zdaiwmm/shui-IM/actions/runs/39085360953)取得PREFLIGHT_OK。获批后固定入口`publish.mjs --cloud --with-readback --environment production --sha 05271513e506fb96148e73d8408d2a67b03f224a`核对精确DEPLOY_VERIFIED，[云发布39085661354](https://github.com/zdaiwmm/shui-IM/actions/runs/39085661354)回执成功时间`2026-10-18T01:16:50.338Z`，云发布入口248440毫秒；从`4e50ef59dc490cfd5fc6a79c2d6184deacc83596`实际切换一次，批次`20261018T011415Z`。正常production审核保留，工作流来源与应用均为获批SHA，未修改helper、云权限或访问控制。
- 镜像`sha256:9b287e75ce707b383419fab8a86d4ab4268c5a2a36c02ffdb6ec2a229afac684`、归档摘要`aa9736b9c548b453f5ba9af6d5e324a27673eb8e0c66cb0257383bd588998ba3`、209942332字节、linux/amd64，绑定精确main CI／attempt 1。前两次独立回读分别于`2026-10-18T01:17:02.445Z`和`2026-10-18T01:19:34.398Z`开始，仅因本机SSH在密钥交换前被关闭而失败；公开健康200且数据库／存储正常。用户回复「已恢复SSH通路」后只续跑readback-only，没有再次部署。
- 最终独立READBACK_OK于`2026-10-18T01:21:44.970Z`（北京时间09:21）完成，3156毫秒：应用／备份running且healthy，TURN运行且探针none；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物摘要及新WebSocket一致，维护门absent，管理员及通话启用。
- 脱敏授权、验证、预检、发布及全部独立回读证据保存于公共Git元数据`quiet-room-deliveries/evidence/chamber-chat-continuity-20261018/production.json`及同目录关联文件。第二个无部署配置文档树基于实时main `05271513e506fb96148e73d8408d2a67b03f224a`对账，文档SHA不发布；本批资源按固定入口核验并保留检查回执，不处理其他任务。原生iPhone／iOS27／Safari、中文输入法与真实触控仍未独立验收；独立安全审阅未完成，高安全公开声明仍受[安全门槛](PRODUCTION_SECURITY_GATE.md)约束。下方均为历史生产快照。

<a id="release-chamber-invite-lock-fixes-20261018"></a>
## Chamber 邀请与应用锁修复已发布（2026-10-18 01:40）

- 用户在获知版本`2026.10.17.3`、完整应用SHA `4e50ef59dc490cfd5fc6a79c2d6184deacc83596`、完整CI／只读预检和真机缺口后回复「确认，发布生产」。十项修复、Logo循环及本次免原型／流程图由[需求V1](docs/requirements/2026-10-18-chamber-invite-lock-fixes/README.md)拥有；无独立消息permalink。
- [PR #335](https://github.com/zdaiwmm/shui-IM/pull/335)源`95c6ab1ba00e8aa4351276df12378765ee278fac`与上述合并应用完整文件树一致。最终[PR CI39052019190](https://github.com/zdaiwmm/shui-IM/actions/runs/39052019190)及[精确main CI39052728153](https://github.com/zdaiwmm/shui-IM/actions/runs/39052728153) attempt 1完整通过127文件／1012项、全部69浏览器入口、通话／TURN、文档／凭据扫描、依赖审计和双架构镜像。首轮夹具／单次消息超时及本机备份容量失败继续保留在需求／PR，未放宽产品断言或容量策略。
- 固定只读[云预检39053314963](https://github.com/zdaiwmm/shui-IM/actions/runs/39053314963)核对PREFLIGHT_OK。获批后固定入口`publish.mjs --cloud --with-readback --environment production --sha 4e50ef59dc490cfd5fc6a79c2d6184deacc83596`核对精确DEPLOY_VERIFIED，[云发布39054151428](https://github.com/zdaiwmm/shui-IM/actions/runs/39054151428)回执成功时间`2026-10-17T17:35:43.167Z`，云发布入口271064毫秒；从`d14812b17ec9601f55c25cde3fdfed6ab362ef46`实际切换一次，批次`20261017T173313Z`。正常production审核保留，工作流来源`096285b5b0dc3c8e44f9f0526601f551a9a1b8c2`，应用仍为获批SHA。
- 镜像`sha256:87546116cfe3893ace44e43de418b619743186afc936b3095fb68dfc6e430541`、归档摘要`614f06d8ff62e314315f941b67f4d0ec73c97ec4a5e4ce2c55e96a68b9cd7ad6`、209939127字节、linux/amd64，绑定精确main CI／attempt 1。首次独立回读于`2026-10-17T17:36:11.542Z`仅因备份starting未通过；应用healthy、SHA／镜像一致、维护门absent。核对备份实际启动`2026-10-17T17:35:28.344460437Z`及既有5分钟探针／启动期后，仅续跑同SHA readback-only。
- 最终独立READBACK_OK于`2026-10-17T17:40:53.792Z`（北京时间2026-10-18 01:40）完成，3317毫秒：应用／备份running且healthy，TURN运行且探针none；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物摘要、新WebSocket一致，维护门absent，管理员与通话启用。
- 脱敏授权、交付、预检、发布及两次独立回读证据保存在公共Git元数据`quiet-room-deliveries/evidence/chamber-invite-lock-fixes-20261018/production.json`。第二个无部署配置的独立文档树基于实时main `096285b5b0dc3c8e44f9f0526601f551a9a1b8c2`对账，文档提交不作为应用目标。本批资源按固定入口逐项核验，结果保存在同一证据目录；活动、含忽略缓存及晚于应用候选的资源依规则保留，不处理其他任务资源。iPhone／iOS27／Safari崩溃、原生剪贴板及系统栏未独立真机复核；独立安全审阅仍未完成，高安全公开声明继续受[安全门槛](PRODUCTION_SECURITY_GATE.md)约束。下方均为历史生产快照。

<a id="release-chamber-refine-20261017"></a>
## Chamber 入口、邀请与锁定设置已发布（2026-10-17 23:46）

- 用户在获知版本`2026.10.17.2`、完整应用SHA `d14812b17ec9601f55c25cde3fdfed6ab362ef46`、精确main完整CI／只读云预检及真机缺口后，回复「确认，发布生产」。十项调整、免原型直接实施及追加双击锁屏开关由[需求V1.1](docs/requirements/2026-10-17-chamber-refine/README.md)拥有；无独立消息permalink。
- [PR #333](https://github.com/zdaiwmm/shui-IM/pull/333)源`15081c0a1640d7bb1da29229453f454935f3481c`合并为上述应用，完整文件树一致。[PR CI39043817027](https://github.com/zdaiwmm/shui-IM/actions/runs/39043817027)最新attempt 2及[精确main CI39044872005](https://github.com/zdaiwmm/shui-IM/actions/runs/39044872005) attempt 1完整通过：127文件／1010项、69浏览器入口、通话／TURN、依赖审计、文档／凭据扫描和双架构镜像。PR主流程首次恢复授权等待超时，仅原样重跑失败作业一次后通过；本机容量门禁及旧夹具失败保留在需求／PR，未放宽产品断言或备份策略。
- 本机只读doctor通过，固定[云预检39045106347](https://github.com/zdaiwmm/shui-IM/actions/runs/39045106347)取得PREFLIGHT_OK，前版`89ca7c83b742f1ac3935dfe8e15b2959b4535512`符合预期。固定入口`publish.mjs --cloud --with-readback --environment production --sha d14812b17ec9601f55c25cde3fdfed6ab362ef46`核对精确DEPLOY_VERIFIED，[云发布39045682278](https://github.com/zdaiwmm/shui-IM/actions/runs/39045682278)成功回执时间`2026-10-17T15:41:26.687Z`；批次`20261017T153728Z`，从上述前版实际切换一次。正常production审核保留，工作流代码固定`d14812b17ec9601f55c25cde3fdfed6ab362ef46`，应用保持用户确认SHA。
- 镜像`sha256:334fd1fc6e319ad8316547aa529d3c850d1fa4b30f2434d38c0bf0522724089e`、归档摘要`0954436d04afdf94eb7fe13e8fd42ca161b8966871375e6a45873332e703b792`、209923110字节、linux/amd64，绑定精确main CI／attempt 1。发布后首次独立回读在`2026-10-17T15:41:45.662Z`仅因备份starting未通过；应用healthy、目标SHA／镜像匹配、维护门absent。只读核对备份实际启动`2026-10-17T15:41:12.466001123Z`及既有5分钟探针／启动期后，仅续跑同SHA readback-only，没有再次切换。
- 最终独立READBACK_OK于`2026-10-17T15:46:43.792Z`（北京时间2026-10-17 23:46）完成，3380毫秒：应用／备份running且healthy，TURN运行且探针none；SHA／镜像、HTTPS／数据库／存储、公开及容器产物摘要、新WebSocket一致，维护门absent，管理员及通话启用。
- 脱敏授权、交付、预检、发布及全部独立回读证据保存于公共Git元数据`quiet-room-deliveries/evidence/chamber-refine-20261017/production.json`，位于任务树及其专属Git目录之外。第二个无部署配置的文档树基于精确实时main `d14812b17ec9601f55c25cde3fdfed6ab362ef46`对账；文档提交不发布。本批工作树按固定清理入口逐项核验，结果另存同一证据载体，不处理其他任务资源。iPhone／iOS27／Safari／微信／Telegram真机及原白屏场景未新增验证，独立安全审阅仍未完成；高安全公开声明继续受[安全门槛](PRODUCTION_SECURITY_GATE.md)约束。下方均为历史生产快照。

<a id="release-chamber-20261017"></a>
## Chamber 与本机备份已发布（2026-10-17 11:43）

- 用户在获知版本`2026.10.17.1`及完整应用SHA `89ca7c83b742f1ac3935dfe8e15b2959b4535512`后明确「确认，发布生产」。四格验证码等已确认交互由[Chamber需求](docs/requirements/2026-10-16-personal-mnemonic-friends/README.md)拥有，长期身份／历史契约见[CHAMBER_IDENTITY.md](CHAMBER_IDENTITY.md)；无独立消息permalink。后续备份工具及对账提交不改发为应用。
- [PR #327](https://github.com/zdaiwmm/shui-IM/pull/327)已合并，源`4208d10168ca6eac0a58c89c9917f295a380ede9`与应用完整文件树一致。[PR完整CI38990518040](https://github.com/zdaiwmm/shui-IM/actions/runs/38990518040)与[精确main CI38991200105](https://github.com/zdaiwmm/shui-IM/actions/runs/38991200105)最新attempt 2完整成功，126文件／995项、69浏览器入口、通话／TURN、审计、凭据扫描、文档及双架构镜像。历史本机容量及CI失败保留，PR CI未替代发布门禁；只读[云预检38992276469](https://github.com/zdaiwmm/shui-IM/actions/runs/38992276469)取得PREFLIGHT_OK。
- 原备份Mac关机且回执过期。用户撤回临时服务器本地方案，明确确认当前Mac显式reserve策略：逐文件／传输中／发布前保留8GiB，其他校验不变，服务器仍mac-pull。[PR #331](https://github.com/zdaiwmm/shui-IM/pull/331)源`fa1236592ac1dfa5663e993c02a3dcd4e1626a67`合并为`97e1d34bd5a72d69bd0d0c8c7e9eea9b7dccec31`；[PR CI38998105737](https://github.com/zdaiwmm/shui-IM/actions/runs/38998105737)126文件／1006项与[main CI38998661457](https://github.com/zdaiwmm/shui-IM/actions/runs/38998661457) attempt 1完整成功。本机七份固定运行文件、私有权限、策略及来源摘要核验后安装LaunchAgent，每5分钟检查、成功快照12小时内跳过。首份真实备份1157255004字节，创建`2026-10-17T03:26:20.548Z`，Mac独立复验／服务器回执分别`03:27:08.649Z`／`03:27:08.617Z`，首次任务退出0、健康BACKUP_FRESH。原predeploy归档保留，未清理个人文件。确认和故障测试由[备份需求](docs/requirements/2026-10-17-mac-backup-reserve/README.md)拥有。
- 首次[云运行38993854705](https://github.com/zdaiwmm/shui-IM/actions/runs/38993854705)因临时DNS失败止于gate-traffic，原命令已结束、未停止容器且维护门解除；DNS恢复、Mac备份及健康探针真实通过后，固定入口对同一SHA续跑[云运行38999091108](https://github.com/zdaiwmm/shui-IM/actions/runs/38999091108)。正常production审核保留，从`85ffdfee934f10dc6b423367b25eb7da9bd6d231`实际切换一次；批次`20261017T033326Z`，回执`DEPLOY_VERIFIED`成功时间`2026-10-17T03:37:49.566Z`，服务器helper258000毫秒。本地watch停留旧状态，独立核对原run成功后仅停止本地观察并用固定resume收取同一运行回执，没有重复派发。镜像`sha256:075a3999bc40b51962f2af6c7b45e6207b93222932d5609ec5ff4dd277ae03c4`、归档摘要`0fd3cde750174c6a363e1ff2c2c05815f8478b96ce7503d5f85c3ca7b5b93e86`、209919303字节、linux/amd64，绑定应用精确main CI／attempt 2；工作流来源97e1d34，应用仍为获批89ca7c8。未修改服务器helper、Nginx、云权限、备份模式或生产门禁。
- 首次独立回读仅因新备份容器starting未通过；核对实际启动`2026-10-17T03:37:39.269210186Z`及既有5分钟探针后，只续跑同SHA readback-only。最终`READBACK_OK`于`2026-10-17T03:43:07.758Z`（北京时间11:43）完成，3283毫秒：应用／备份running且healthy、TURN运行且探针none；SHA／镜像、HTTPS／数据库／存储、公开及容器产物摘要、新WebSocket一致，维护门absent，管理员及通话启用。
- 脱敏授权、备份恢复、两次云运行及全部独立回读证据保存于公共Git元数据`chamber-personal-mnemonic-friends-20261017/production.json`，位于任务树及其专属Git目录之外。第二个无部署配置对账树从实时main97e1d34接续，仅更新发布／状态／两份需求记录，不发布文档SHA。对账后按固定清理门禁逐项核验本批资源，仅清理符合条件项；活动、忽略缓存及晚于应用候选的工具／文档资源按规则保留，不处理其他任务或生产备份。iPhone／iOS27／Safari／微信／Telegram真机与独立密码学审阅仍未完成；当前Mac睡眠或关机仍会中断备份，不构成常在线或不可变异地保障。下方均为历史生产快照。

## 输入区交接与首次密钥页已发布（2026-10-16 07:23）

- 用户在获知完整应用`85ffdfee934f10dc6b423367b25eb7da9bd6d231`、版本`2026.10.15.5`、完整main CI／预检及真机缺口后回复「确认，发布生产」，随后对同一精确问题回复「确认发布此提交」，授权本次生产发布；无独立消息permalink。五项V1及原型／流程确认由[需求记录](docs/requirements/2026-10-16-composer-handoff-entry/README.md)拥有；后续文档SHA不进入生产。
- [PR #324](https://github.com/zdaiwmm/shui-IM/pull/324)已合并，完整文件树与源一致；[精确main CI 38820734457](https://github.com/zdaiwmm/shui-IM/actions/runs/38820734457) attempt 1完整成功，含119文件／961项、66浏览器入口、通话／TURN、审计、文档、凭据扫描及双架构镜像。固定[云预检38821504469](https://github.com/zdaiwmm/shui-IM/actions/runs/38821504469)取得PREFLIGHT_OK，前版`bb5dc8b2cb63cb2f3a8ddf0ff48df75a669ab491`与预期一致。临时命名回读配置仅复用已有连接及密钥路径，不复制密钥。
- 固定入口`publish.mjs --cloud --with-readback --environment production --sha 85ffdfee934f10dc6b423367b25eb7da9bd6d231`核对精确DEPLOY_VERIFIED，[云发布38822314554](https://github.com/zdaiwmm/shui-IM/actions/runs/38822314554)回执成功时间`2026-10-15T23:17:58.966Z`，云发布260116毫秒。从上述前版仅切换一次，批次`20261015T231532Z`；工作流代码固定于`1f77119c9b93a4c5810848c8275ad6e94bae9ca5`，应用仍为获批SHA，正常production环境审核保留。镜像`sha256:5da2637fc5434ba557cfb0c04fe89e365c7e2c5c3549dd3e4da2f3e679be4f49`，归档摘要`b5caf649811249e640f7ecaf207434ef210b5e875e34fcaa6d79172a591ac2fa`，209256863字节，linux/amd64，绑定上述main CI／attempt 1；未修改helper、云权限、容量或健康门禁。
- 首次独立回读于`2026-10-15T23:18:14.634Z`仅因备份starting未通过；应用healthy、SHA／镜像匹配、维护门不存在。只读核对备份实际启动`2026-10-15T23:17:49.879485226Z`及既有5分钟周期／启动期后，仅用同SHA的readback-only续跑，没有再次部署。最终READBACK_OK于`2026-10-15T23:23:05.151Z`（北京时间07:23）完成，3120毫秒：应用／备份运行且healthy，TURN运行且探针none；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物摘要、新WebSocket一致，维护门不存在，管理员与通话启用。
- 脱敏授权、交付、预检、发布及全部独立回读证据保存于公共Git元数据`quiet-room-deliveries/evidence/composer-handoff-entry-20261016/production.json`，位于任务树及其专属Git目录之外。第二个无部署配置的对账树基于实时main`1f77119c9b93a4c5810848c8275ad6e94bae9ca5`，仅更新发布／状态／同一需求记录；文档SHA不发布。iPhone／iOS27／Safari／微信WebView原生键盘与触控仍待真机验收。本批资源按固定清理门禁核验，不处理其他任务资源；下方均为历史生产快照。

## 输入、表情与录音八项修订已发布（2026-10-16 00:46）

- 用户在获知应用`bb5dc8b2cb63cb2f3a8ddf0ff48df75a669ab491`、版本`2026.10.15.4`、完整CI及真机缺口后回复「确认，发布生产」，授权本次精确应用；无独立消息permalink。八项V1及免原型／流程图由[需求记录](docs/requirements/2026-10-15-composer-voice-refine/README.md)拥有，本批包含此前已合入的数字密码功能，后续文档SHA不进入生产。
- [PR #319](https://github.com/zdaiwmm/shui-IM/pull/319)已合并；精确[main CI 38767540877](https://github.com/zdaiwmm/shui-IM/actions/runs/38767540877) attempt 1完整成功，含119文件／961项、66个浏览器入口、通话、审计、凭据扫描及同轮双架构镜像。本机命名配置初缺，复用既有站点及密钥路径准备临时production配置后只读doctor通过，未复制密钥；固定[云预检38769620508](https://github.com/zdaiwmm/shui-IM/actions/runs/38769620508)取得`PREFLIGHT_OK`，前版`3aa09305c6af696acb171a4d4af7b71e077248e3`与预期一致。
- 固定入口`publish.mjs --cloud --with-readback --environment production --sha bb5dc8b2cb63cb2f3a8ddf0ff48df75a669ab491`核对精确`DEPLOY_VERIFIED`，[云发布38770166368](https://github.com/zdaiwmm/shui-IM/actions/runs/38770166368)回执成功时间`2026-10-15T16:39:26.887Z`。从上述前版仅切换一次，批次`20261015T163654Z`，云发布299609毫秒；云工作流固定于`661087048e5229aa20188723b835352fff1ae85c`，应用仍固定获批SHA。现有production审核保留，未修改helper、云权限、网络、容量或健康门禁。镜像`sha256:92cb18a66a8d6219905ead6398dc6705c141e1c9c58e5c673d240f7d618e58bc`，归档摘要`2dd84b80b17b5a8c07970599eb4331994a3e5a97c04da2337c65a7944b08fce3`，209254050字节，绑定精确main CI／attempt 1。
- 首次独立回读于`2026-10-15T16:39:37.124Z`仅因备份starting未通过；应用healthy，SHA／镜像匹配，维护门不存在。只读核对备份实际启动`2026-10-15T16:39:16.956446976Z`及既有5分钟周期／启动期后，仅续跑同SHA回读，没有重新发布。最终`READBACK_OK`于`2026-10-15T16:46:02.301Z`（北京时间00:46）完成，3221毫秒：应用／备份运行且healthy，TURN运行且探针none，维护门不存在；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物及新WebSocket一致，管理员与通话启用。
- 脱敏授权、预检、发布及全部独立回读证据保存于公共Git元数据`quiet-room-deliveries/evidence/composer-voice-refine-20261015/production.json`，位于任务工作树及其专属Git目录之外。第二个无部署配置的对账树基于实时main`661087048e5229aa20188723b835352fff1ae85c`，仅同步发布／状态／同一需求记录；文档SHA不发布。原生iPhone／iOS27／Safari键盘、工具栏、系统麦克风及触摸性能仍待真机验收。本批资源按固定清理门禁核验，不处理其他任务资源；下方均为历史生产快照。

## 空间与录音十四项修复已发布（2026-10-15 19:42）

- 用户在本会话获知完整应用`3aa09305c6af696acb171a4d4af7b71e077248e3`、版本`2026.10.15.2`、完整CI及真机缺口后回复「确认。若完成则合并并发布生产」，授权本次精确生产发布；无独立消息permalink。十四项范围、免原型／流程图及实施验证历史由[需求记录](docs/requirements/2026-10-15-mobile-space-voice/README.md)拥有，后续文档SHA不进入本批应用。
- [PR #316](https://github.com/zdaiwmm/shui-IM/pull/316)已合并；精确[main CI 38725686867](https://github.com/zdaiwmm/shui-IM/actions/runs/38725686867) attempt 1完整成功，含958项、65个浏览器入口、通话、审计及同轮双架构镜像。固定[云预检38727336761](https://github.com/zdaiwmm/shui-IM/actions/runs/38727336761)取得PREFLIGHT_OK，前版与预期一致。
- 固定入口`publish.mjs --cloud --with-readback --environment production --sha 3aa09305c6af696acb171a4d4af7b71e077248e3`取得精确`DEPLOY_VERIFIED`，[云发布38727825356](https://github.com/zdaiwmm/shui-IM/actions/runs/38727825356)回执成功时间`2026-10-15T11:36:48.653Z`。从`b428e038139507c3bdba3eff4353d17cf5ff1d46`仅切换一次，批次`20261015T113219Z`，云发布403326毫秒。正常production环境审核保留，未修改helper、配置、保护或健康门禁。镜像`sha256:4672746402d9324148e14fc035f0a7030a2ad311ad73e5309e2c0485797ae549`，归档摘要`f364751e1e6e353a358fbec474efa2f92fb281ef88404e858257617190a50e69`，209245603字节，绑定精确main CI／attempt 1。
- 首次独立回读于`2026-10-15T11:37:13.170Z`仅因备份starting未通过，应用healthy，SHA／镜像已匹配，TURN运行且探针none，维护门不存在。只读核对备份实际启动时间`2026-10-15T11:36:36.07978644Z`及原有5分钟周期／启动期后，只续跑同SHA回读，没有再次部署。最终`READBACK_OK`于`2026-10-15T11:42:03.141Z`（北京时间19:42）完成，4017毫秒：应用／备份运行且healthy，TURN运行且探针none，维护门不存在；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物、新WebSocket一致，管理员与通话启用。
- 脱敏授权、预检、发布及全部独立回读证据保存于公共Git元数据`quiet-room-deliveries/evidence/mobile-space-voice-20261015/production.json`，位于任务树及其专属Git目录之外。第二个无部署配置的对账树基于实时main`df9c65e09af3716d96be7abac3744eb2adf8a1a5`，仅修改发布／状态／同一需求记录；文档SHA不发布。原生iPhone／Chrome／Safari键盘、系统工具栏、麦克风与实际输入性能仍待真机验收。活动源树及5215预览保留，其他本批资源按固定清理门禁核验；不清理其他任务。下方均为历史生产快照。

## 移动端十项修复已发布（2026-10-15 16:21）

- 用户在本会话获知完整应用`b428e038139507c3bdba3eff4353d17cf5ff1d46`、版本`2026.10.15.1`及真机缺口后回复「确认」，授权本次精确生产发布；无独立消息permalink。十项范围、免原型／流程图、实施和验证历史由[需求记录](docs/requirements/2026-10-15-mobile-ten-fixes/README.md)拥有；后续文档SHA不进入本批应用。
- [PR #313](https://github.com/zdaiwmm/shui-IM/pull/313)已正常合并，精确[main CI 38701106219](https://github.com/zdaiwmm/shui-IM/actions/runs/38701106219) attempt 1完整成功，含956项、64浏览器入口、通话、审计及同轮双架构镜像。AMD64产物11956004041绑定该run／attempt，未以文档CI替代完整应用CI。
- 本机只读doctor及固定[云预检38703590076](https://github.com/zdaiwmm/shui-IM/actions/runs/38703590076)通过。固定入口`publish.mjs --cloud --with-readback --environment production --sha b428e038139507c3bdba3eff4353d17cf5ff1d46`取得精确`DEPLOY_VERIFIED`，[云发布38703938466](https://github.com/zdaiwmm/shui-IM/actions/runs/38703938466)回执成功时间`2026-10-15T08:15:53.796Z`；从`05b0e8be44cf1b3308af13c62d94eb84903d9a4e`仅切换一次，批次`20261015T081326Z`，云发布263872毫秒。现有production审核保留，未修改helper、配置或门禁。
- 镜像`sha256:647a7e2fe1d7b27017af794a2436c517aa60648a02f076a2c12073243817e2a5`，归档摘要`8cacc020a7abc8d934e8235d2f20bd2b94010bf72f3b049c81f3155d4554ea23`，209238036字节。首次独立回读在`2026-10-15T08:16:10.202Z`因备份starting未通过；应用healthy，TURN运行且探针none，维护门不存在，精确SHA／镜像已一致。只读核对备份实际启动时间`2026-10-15T08:15:43.938456843Z`与现有5分钟周期／启动期后，仅续跑同SHA回读，不重新发布。
- 独立`READBACK_OK`于`2026-10-15T08:21:21.823Z`（北京时间16:21）完成，3428毫秒：应用与备份运行且healthy，TURN运行且探针none，维护门不存在；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物及新WebSocket一致，管理员与通话启用。发布及独立回读分别取得成功，首次备份启动期失败保留，没有再次部署或调整健康门禁。
- 脱敏授权、预检、发布回执和全部回读证据保存于公共Git元数据`quiet-room-deliveries/evidence/mobile-ten-fixes-20261015/production.json`，位于任务树及其专属Git目录之外。对账在基于实时main`c57a188929d19939a65d2be51d282ac588476afb`的第二个无部署配置工作树执行；文档SHA不发布。真机iPhone／iOS27／Safari未新增验证；下方生产记录均为此前批次事实。本批资源按固定清理门禁核验，保留项及最终回执存于同一公共证据目录，不清理其他任务资源。

## V1.5 输入与面板、Safari 组合已发布（2026-10-15）

- 用户在本会话获知完整应用 `05b0e8be44cf1b3308af13c62d94eb84903d9a4e`、版本 `2026.10.14.4`、完整CI／预检及真机缺口后，要求「判断是否完成，若未完成则继续，否则发布生产」；无独立消息permalink。本次授权绑定上述精确应用，不发布后续文档SHA。V1.5确认、免业务流程图及历史失败由[需求记录](docs/requirements/2026-10-14-composer-panels/README.md)拥有。
- PR #306的输入／表情／工具面板、PR #305的Safari输入交接／设置返回及PR #308的长流程夹具修正已组合。精确[main CI38625873857](https://github.com/zdaiwmm/shui-IM/actions/runs/38625873857) attempt 2完整成功，含956项、64浏览器入口、通话、审计及双架构镜像；首轮邀请字体空值及节点已移除的可能原因仍保留，未放宽断言。AMD64产物11925155177绑定同run／attempt 2。
- 固定[云发布38630580123](https://github.com/zdaiwmm/shui-IM/actions/runs/38630580123)取得精确 `DEPLOY_VERIFIED`，从 `966c827dfcfc9d44e1ddde2d3101c25dff994347` 到 `05b0e8be44cf1b3308af13c62d94eb84903d9a4e` 仅切换一次，批次 `20261014T201729Z`；入口云发布266384毫秒，正常production环境审核保留。 回执成功时间 `2026-10-14T20:20:03.020Z`。镜像 `sha256:61586da890f8103ee1e2e520f84b1884c67ef0af8559e1f95842464b99797c72`，归档摘要 `9ba51ad7d876061dc9f8baba292ec58b8cbd22aecc415cdf401d85025c5b28eb`，208373634字节。固定只读云预检38628176706及本轮SSH doctor通过；未修改helper、生产配置或保护门禁。
- 独立 `READBACK_OK` 于 `2026-10-14T20:25:24.478Z` 完成，3297毫秒：应用与备份均运行且healthy，TURN运行且探针none，维护门不存在；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物及新WebSocket一致，管理员与通话启用。首次备份starting，核对实际启动时间及既有5分钟探针后仅续跑只读回读，没有再次部署。
- 脱敏成功回执及全部回读证据保存到公共Git元数据 `quiet-room-deliveries/evidence/composer-panels-production-20261015/production.json`，位于任务树及其专属Git目录之外。第二个无部署配置的文档树从实时main `158ee727d21264b5d2fb0fc698b193bf289818bd` 对账；文档SHA不发布。活动原型5314、含忽略文件／回执的源树及当前对账树按清理门禁保留，不清理其他任务或生产备份。
- 原生iPhone／iOS27／Safari及另一任务五项重复、设置V2真机验收仍未完成；上线健康不替代这些验收。 本机完整套件历史容量失败、旧候选CI失败均保留，当前精确CI与生产回读分别记证据。下方发布段落均为历史快照。

- 后续 Safari 任务收到用户针对源 `6297d5c7ce4a45f48b7ab52ec134a9e27902e65f`／同版本的精确发布确认及保留真机缺口指令。核验该源已是生产05b0e8be的祖先、运行文件一致，未执行倒退或重复发布；固定只读[doctor38652592945](https://github.com/zdaiwmm/shui-IM/actions/runs/38652592945)确认实际线上05b0e8be。初次SSH连接关闭后，用户更新IP白名单，仅续跑独立回读，于`2026-10-14T23:13:31.766Z`取得新`READBACK_OK`（3599ms），SHA／镜像、容器、维护门、HTTPS／数据库／存储、公开与容器产物及WebSocket通过，部署批次不变。证据另存公共Git元数据的`safari-keyboard-handoff-20261015/production-confirmation.json`；本次文档对账不切换生产，五项原生／设置V2未验收和用户暂不连接选择保留。

## iPhone 七项交互修复已发布（2026-10-14 22:01）

- 用户在本会话获知精确应用提交 `966c827dfcfc9d44e1ddde2d3101c25dff994347`、版本 `2026.10.14.2` 后明确「确认，发布生产」；无独立消息 permalink。七项范围、免原型／流程图授权及验证由[需求记录](docs/requirements/2026-10-14-mobile-safari-feedback/README.md)拥有。后续对账文档提交不进入本批应用。
- 应用 PR #299—301 已合并；精确 [main CI38568778529](https://github.com/zdaiwmm/shui-IM/actions/runs/38568778529) attempt 4完整成功，含同轮双架构镜像。首个只读云预检38571786920因最新attempt 2缺少对应镜像而阻断，未切换；同一SHA完整重跑attempt 3遇到既有drawer文字高度严格浮点比较失败，原样完整复验一次的attempt 4成功，未改源码、断言或时限。AMD64产物11899001750绑定attempt 4。
- 固定云预检 [38574889330](https://github.com/zdaiwmm/shui-IM/actions/runs/38574889330)取得 `PREFLIGHT_OK`。随后固定入口 `publish.mjs --cloud --with-readback --environment production --sha 966c827dfcfc9d44e1ddde2d3101c25dff994347` 取得精确 `DEPLOY_VERIFIED`，[工作流38575261055](https://github.com/zdaiwmm/shui-IM/actions/runs/38575261055)于 `2026-10-14T13:54:52.683Z` 成功。生产从 `99979e9eef2dc6781e56cb52551c72a096eeac22` 切换一次，批次 `20261014T135222Z`；固定云发布耗时261768毫秒。镜像ID为 `sha256:710e19f46dd2b018267fdbee5e55989b52361e4f61413bde3fbf8edd136426eb`，归档摘要 `632d0409421bce7e2066e17e1bfa45b323482610e89bbed40bfe49b503078fb2`，208353604字节。正常生产环境审核保留。
- 独立 `READBACK_OK` 于 `2026-10-14T14:01:11.804Z`（北京时间22:01）完成，2997毫秒：应用与备份均运行且healthy，TURN运行且探针none，维护门不存在；精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物及WebSocket均一致。首次仅备份starting；核对实际启动时间和既有5分钟探针后只续跑回读。续跑在公开资源下载阶段失败，未得出资源不一致结论；逐项只读诊断全部200后，原样复验一次通过，原失败保留，具体网络原因未确认。没有再次部署或调整探针／回读门禁。
- 脱敏发布及三次回读证据保存于公共Git元数据的 `quiet-room-deliveries/evidence/mobile-safari-feedback-20261014/production.json`，在任务工作树及其专属Git目录之外。第二个无部署配置的独立文档树基于已核实main `44585eeb0d213e64c6d2a80d5d4f085a9f95bd1e` 对账；文档SHA不发布。源树、分支和5202移动预览因仍在使用保留，对账源领先应用SHA亦按清理祖先门禁保留，其他任务不清理。
- 修复后的物理iPhone／Safari原生键盘、中文IME及系统工具栏仍待真机验证；桌面移动模拟、WebKit回归和生产回读分别记录。下方发布段落为历史快照。

## 移动交互连续性与云端发布已完成（2026-10-14）

- 用户明确确认应用 `99979e9eef2dc6781e56cb52551c72a096eeac22`（`2026.10.14.1`）发布到 `https://ai.shui.click`，并确认云端V1.1及必要权限修复。设置两段式弹层、空间横向导航、精简表情入口与Fluent、满宽输入条、键盘恢复及末行定位等由[需求记录](docs/requirements/2026-10-14-mobile-interaction-polish/README.md)拥有；本批不发布后续工具或文档SHA。
- 应用 [PR #291](https://github.com/zdaiwmm/shui-IM/pull/291) 及精确 [main CI38519073837](https://github.com/zdaiwmm/shui-IM/actions/runs/38519073837) attempt 1成功；本地920项、63浏览器入口及370展示组合证据保留。发布工具PR #292—295均经独立CI合并，最终工具main `b483e5bd0f6b4dcbc51537f6f9d481f4f3008d3f` 的 [CI38547673041](https://github.com/zdaiwmm/shui-IM/actions/runs/38547673041) attempt 1完整成功。工具最终本地932项；早期失败和有界重跑由[云端记录](docs/requirements/2026-10-14-ci-server-publish/README.md)拥有。
- 首次云端发布前，root helper从已审阅db18bfa独立原子升级，摘要 `09ecb2dee1f98825814a6e07b02a7035ef16f5c3089c2fee83e1905bfe0d792f`、root:root／0755及前版比较协议独立回读通过。用户另行确认RAM范围；未绕过生产环境审核。真实doctor38547741229取得PREFLIGHT_OK。
- 固定入口 `publish.mjs --cloud --environment production --sha 99979e9eef2dc6781e56cb52551c72a096eeac22` 取得精确 `DEPLOY_VERIFIED`，[工作流38548495792](https://github.com/zdaiwmm/shui-IM/actions/runs/38548495792)于2026-10-14T10:21:04.035Z成功。唯一切换从53988c5到99979e9，批次20261014T101833Z；入口246182毫秒。镜像来自批准应用CI，ID `sha256:fb26d73d6e1363a7722c154d3e6b7374cb4dc193e29e453e3bc2ff44f5163de3`。本机仅下载小回执，服务器无ZIP／gzip暂存副本，原容量、冷备份与保留规则不变。
- 独立 `READBACK_OK` 于 `2026-10-14T10:26:45.839Z` 完成，耗时3621毫秒；应用与备份均运行且healthy，TURN运行且探针none，维护门不存在，精确SHA／镜像、HTTPS／数据库／存储、公开与容器产物及WebSocket均一致。前两次仅因备份starting未通过；核对实际启动时间及5分钟宽限期、确认healthy后只续跑回读，未再次部署。
- 第二个无部署配置的独立文档工作树基于b483e5b对账，不发布文档SHA。真实iPhone／iOS27／Safari键盘、手势、系统认证和相册仍无新增真机证据；自动测试与上线回读不替代这些验收。下方发布段落均为历史快照。

## 移动调试与统一表单输入已发布（2026-10-14）

- 用户在本会话明确确认精确应用提交 `53988c528fe8700b80841b41b4ff208df7c20227`，版本 `2026.10.13.2`，要求完成发布；无独立消息 permalink。本批只发布该提交，后续文档提交不进入本批。范围与实施例外见[工具记录](docs/requirements/2026-10-14-mobile-debug-tool/README.md)及[7条批注记录](docs/requirements/2026-10-14-mobile-debug-feedback/README.md)。
- [PR #288](https://github.com/zdaiwmm/shui-IM/pull/288) 已合并；最终源 `1e9afac7f2dc18671c7534b6441b63852ad3aa67` 与应用合并提交同树。精确 [PR CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38442086251) attempt 2 成功；精确 [main CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38444686664) attempt 2 全部15项成功，含完整应用汇总及双架构镜像。首轮 WebKit 草稿恢复及主线桌面会话超时各保留，原样有界重跑后通过。
- 本地63个浏览器入口按分段执行全部取得通过，370个展示组合通过；不记为单次完整本地门禁成功。早期 `check:full` 因本机94%磁盘触发10项 `BACKUP_CAPACITY_LOW`，原命令仍为失败，未放宽门槛。真实 iPhone／iOS27 Safari、原生IME／密码管理器／认证器及另一台电脑实际运行仍未验证。
- 原SSH在认证前关闭的阻塞，在用户补充IP白名单后解除，固定预检全部通过。代理未修改本机VPN配置、服务器防火墙、主机校验或root helper。继续同一精确提交的固定入口取得 `DEPLOY_OK`／`DEPLOY_VERIFIED`，外层及独立读取的成功回执均精确匹配。实际切换一次，批次 `20261013T225649Z`，发布目录 `/opt/quiet-room/git-releases/20261013T225649Z-53988c528fe8`；切换前冷归档校验通过。入口总耗时221092毫秒，服务器151秒，其中镜像导入39秒、冷备份68秒、启动31秒。
- 独立 `READBACK_OK` 于 `2026-10-13T23:04:53.539Z`（北京时间2026-10-14 07:04）完成，耗时3371毫秒：应用／备份容器均运行且healthy，TURN运行且探针none，维护标记不存在；线上SHA、镜像、HTTPS／数据库／存储、公开与容器产物及WebSocket均一致。实际镜像为 `sha256:c0f8e433905d24e8eb8854e9ab6f195f5675724cd61dd6b70402d471440bc192`，`admin-enabled=1`、`calls-enabled=1`。首次回读仅因备份starting未通过，等待已有探针变为healthy后只重跑回读，没有再次切换。
- 精确回执、脱敏发布计时及两次独立回读证据均已保存到临时发布克隆之外。本次第二个文档工作树基于已核验main `4d6b5c93d95c755325acdcf203d971458d11d8f7`，不含部署配置，不发布文档SHA。当前移动调试工作树和5185服务仍在使用，保留；其他资源按固定清理门禁核验，不清理无关任务。下方既有发布记录均为历史证据。

## 恢复卡入口与交互优化已发布（2026-10-13 20:24）

- 用户明确确认版本 `2026.10.13.1`、完整提交 `76d8d6d62cb88a8a87685de6867fbc003e31bf94` 发布到 `https://ai.shui.click`。PR [#285](https://github.com/zdaiwmm/shui-IM/pull/285) 与测试补修 [#286](https://github.com/zdaiwmm/shui-IM/pull/286) 已合并；首页双入口、恢复卡保存／找回、创建后头像编辑、64 个独立动画及 16 条验收修订纳入。需求与失败历史由[需求记录](docs/requirements/2026-10-13-recovery-card-entry/README.md)拥有。
- 最终 [main CI 38393917146](https://github.com/zdaiwmm/shui-IM/actions/runs/38393917146) attempt 1 全部 15 项成功，含 910 项单元／集成、62 个浏览器入口、通话及两种架构镜像。此前 `90e1fab` 的裁剪测试坐标早于页面动画结束，main CI 失败；补修仅等待真实页面稳定并验证命中目标，Chromium／WebKit 和最终完整 CI 通过，未降低手势断言。
- 固定入口 `node scripts/publish.mjs --environment production --sha 76d8d6d62cb88a8a87685de6867fbc003e31bf94` 执行一次；精确外层回执 `DEPLOY_VERIFIED` 已取得。生产从 `63fffe98bada891292d12c799ba0e227dd383e9c` 切换，部署标记 `20261013T121457Z`；发布前冷归档完成校验。镜像来自上述精确 main CI 的 AMD64 产物，镜像 ID `sha256:d2028df0079c3310a4c7a46b83a3ee80e35bbd2b7bf91341de1d37ef6507f458`，未在生产构建或更新 root helper。
- 独立回读于 `2026-10-13T12:24:04Z` 成功：SHA／镜像匹配，应用与备份 healthy，TURN 运行，维护门不存在；HTTPS、数据库／存储、公开与容器产物、WebSocket 均通过。前两次仅因备份容器处于五分钟启动宽限期而阻塞，只续跑只读回读，没有再次切换。
- 固定发布入口耗时 702,213ms，其中镜像下载及校验 427,974ms，服务器发布 197,824ms（含冷备份 66 秒、容器启动 31 秒）；分项存在嵌套，不重复累加。最终独立回读 3,418ms。
- 脱敏回执、独立回读 JSON 和验证摘要保存在本机 `recovery-card-entry-evidence-20261013` 持久目录。对账在独立文档工作树完成，后续文档合并不再次发布。源码验收服务与当前收尾目录仍被使用，保留其工作树及分支。
- 真实 iPhone／Safari 键盘、安全区、系统通行密钥与相册交互仍未完成真机验收；本次不作独立安全审计或高安全声明。下方章节为历史发布快照，不表示当前生产版本。

## CI 容量治理与同版本存储维护（2026-10-12）

- 本节记录维护，不是新应用发布。用户确认构建移至 CI、两套完全独立环境支持及历史缓存／自动清理治理；第二套服务器未准备。[PR #275](https://github.com/zdaiwmm/shui-IM/pull/275) 至 [#278](https://github.com/zdaiwmm/shui-IM/pull/278) 已合并，精确源 `ce22cd7a6c0627762a13d4e4c1874a5d24fb5706` 的[完整 PR CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38255937914) 及主线 `2ac6133025666ebdf827d5a4b4cac4a0516f4c80` 的[完整 main CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38256828540) 通过。含898项单元／集成、17项根边界及真实 Docker 成功与卷移动后故障恢复演练；验证 Docker 和 containerd 使用各自独立根目录、状态和短 socket，另断言 runner 主服务身份、容器及镜像未变。
- 原定向缓存维护失响应后，按用户另行批准正常重启并启动原容器；`2026-10-12T09:55:40.229Z` 取得完整 `READBACK_OK`。应用仍为 `05e868086454192e7f06f52c63f812df1b5d84a3`／`2026.10.11.3`，未重建容器或恢复旧数据库。禁用事故标记保留，不再执行原 prune。自动清理真实回收两个干净旧目录约25 MiB，脏旧目录保留；详细事故证据由[同一需求记录](docs/requirements/2026-10-12-ci-image-environments/README.md)拥有。
- 用户批准新的同版本存储重建：“同意，验证及 CI 通过后执行”。`12:33Z` 同 SHA 完整独立回读通过；`12:51:00.619948Z` 当前及两个回滚应用镜像的隔离运行和 SQLite 内存探测通过，原容器身份未变，TURN 保持原镜像运行。`13:44:22.011855Z` 从精确成功主线安装维护工具，仍禁用旧缓存工具，未切换应用版本。
- 在线准备会话 `20261012T134656Z-5f7b661b20d9` 于 `13:46:56Z` 启动。旧冷归档恢复／逐文件及 SQLite 检查通过；独立验证服务启动后约44秒停止，随后记录 `BLOCKED / VALIDATING_RECOVERY / TimeoutExpired`。结合代码路径与时序，定位到镜像流传完后的固定30秒完成等待；原600秒总时限尚未耗尽。未生成可执行计划，未停服、关闭流量或替换旧存储；`13:52:46Z` 原应用／备份 healthy、TURN running。失败镜像副本317222904字节暂留，快照可用3583651840字节，不能记为已回收缓存。
- 剩余总时限修复在无部署配置的独占 `ci-cache-maintenance-reconciliation-20261012` 工作树完成，19项边界测试及898项测试通过。[PR #280](https://github.com/zdaiwmm/shui-IM/pull/280) 首轮未修改的桌面解锁用例超时，保留失败并原样定向重跑一次通过；主线并发 UI 变更只冲突状态页，保留双方记录后，最终源 `dadf04d5b528480e596dd27c8df40348e37d6fe8` 的[完整 PR CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38263233606) 与合并 `ad2f9987b1f793c57d00fc02e5720ccdf613103c` 的[完整 main CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38264131980) 直接通过。`14:43:52.674736Z` 更新维护工具，应用不变；旧失败归档317222904字节审计清理后，可用3900338176字节。
- 新在线会话 `20261012T144448Z-96acc892be96` 成功导入镜像，随后原 TURN 镜像源于 `14:47:16.889Z` 返回502；`14:49:27Z` 记录 `BLOCKED / VALIDATING_RECOVERY / command-failed-docker`。原服务持续 healthy，未关闭流量或替换存储。公共只读探测证明固定清单和 AMD64 配置匹配原镜像，但不同文件仍出现502／403。未盲重跑；失败临时归档317222957字节于 `15:02:44.797417Z` 持锁、校验摘要与原运行状态后清理，可用3900096512字节，业务备份未变。
- 同轮只读核验原 overlay2 引用索引与 Docker API 五条保护引用完全一致。在同一独占树从 `ad2f998` 建立 `codex/storage-offline-reference-recovery-20261012`，补齐引用索引的离线恢复：仅向启动前的全新空根目录写入经原 API 核验的关联，导入后仍由 Docker API 严格核对原标签、摘要和镜像 ID。24项边界测试通过；真实 Docker 夹具保留原 BusyBox 摘要，并在恢复阶段拒绝 registry pull。[PR #281](https://github.com/zdaiwmm/shui-IM/pull/281) 源 `e93dbba3c336a0ea665e22ac56a557f2ff2acf0f` 的[完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38268667529) 及合并 `63fffe98bada891292d12c799ba0e227dd383e9c` 的[完整 main CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38270020295) attempt 2 全部15项通过。PR 相册位置断言与 main 长按等待的首轮失败均保留，各只原样定向重跑失败分片及汇总一次；真实 Docker 离线演练首轮通过。未发布主线新 UI。


- `15:38:44.021857Z` 从上述成功主线 `63fffe98` 安装 root 工具；会话 `20261012T153858Z-72925949660d` 在线恢复验证通过，原保护镜像标签／摘要离线核验一致。审阅计划后只执行一次存储替换，两个最新冷副本逐文件及 SQLite 恢复验证通过；原业务卷和 TURN 卷目录以原 inode 搬入新存储，未恢复旧数据库。`15:50:42Z` 恢复访问并持久化开放边界，之后禁止回退数据。
- 等待原备份健康探针后，`16:06Z` 对原应用 `05e868086454192e7f06f52c63f812df1b5d84a3` 独立完整回读成功（3173毫秒）；应用与备份 healthy，TURN running／none，维护门不存在，HTTPS、公开／容器产物与 WebSocket 一致。以实际成功回执确认后才启动受限旧存储回收，未重新切换或发布新应用。


- `16:35:24Z` 取得 `STORAGE_MAINTENANCE_OK`，累计退休1627739个旧条目；旧 Docker 根和重复镜像导出均已移除，两个最新冷副本及 root 审计保留。独立核验原业务卷身份 `[64771,834167]`、TURN 卷 `[64771,899783]` 未变，三个容器均无重启；应用／备份 healthy，TURN running。`16:36Z` 再次完整 `READBACK_OK`（3138毫秒），同一原 SHA／镜像／发布批次全部匹配。
- `16:36:36Z` 容量预检成功，无问题码：可用 `26867167232` 字节（25.02 GiB），占用32.74%，要求 `4355133596` 字节。维护准备前可用 `3899764736` 字节（3.63 GiB），净增加21.39 GiB；该净值包含保留最新冷副本的影响，不把历史抽样值当实际释放量。每日保留、五分钟容量及日志轮转定时器均 enabled／active；应用与备份日志实际为10 MiB×3，TURN沿用原禁用stdout与文件日志配置。旧 prune 事故标记和0644禁用状态保留。
- 成功计划、精确 CI、安装／执行／回收回执、两次后置回读、容量与卷身份核验及失败历史已保存到工作树外的私有持久证据。独立无部署配置树仅完成文档对账，未部署文档或并发 UI 提交。第二套实际服务器和一次真实 CI 镜像应用切换仍未验证；真实双人通话与 iPhone 验收没有新增证据。三个本批工作树保留：当前会话使用、必要忽略证据及原应用祖先清理门禁均不满足自动移除条件。

## 空间导航与私有头像已发布（2026-10-12 01:19）

- 用户明确确认版本 `2026.10.11.3` 及精确生产提交 `05e868086454192e7f06f52c63f812df1b5d84a3`；[PR #273](https://github.com/zdaiwmm/shui-IM/pull/273) 已合并。完整空间列表、本人私有动态表情／图片头像、手势裁剪、精简创建、即时在线样式、顶部头像入口与连续输入区的确认及验收范围由[需求记录](docs/requirements/2026-10-11-space-list-navigation/README.md)拥有；没有另行制作原型或流程图。
- 最终源 head `7a0a850cb0973f919e32c2c2c4e54f7686e542de` 与应用合并提交同树 `ce9e68c4aca4ca63bb1e42a17b55894cffcbbd31`。精确 [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38154338382) 与 [main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38155181158) attempt 1 全部12项成功，含870项单元／集成、60个浏览器入口及原生通话／TURN。早期本机容量失败、旧候选跨标签竞态失败与最终定向修订由需求记录保留，不将旧失败改写为通过。
- 两份冷归档按用户明确确认迁存至 FileVault 本机，源／目标摘要、gzip／tar、本机独立复读与 fsync 通过；持原发布锁复核后只移除对应服务器重复副本，迁存账本独立回读通过。仅记录脱敏结果，私有路径、归档摘要与详细诊断不进入本次对账。未修改容量门禁、保留策略或 root helper，未做全局／builder prune。
- 首次固定入口仅在隔离 Git clone 阶段120秒超时，未调用服务器发布；一次有界重试成功。构建前可用 `5457502208` 字节，构建后／关闭流量前可用 `5179183104` 字节，均通过 `4294967296` 字节门槛。固定 `publish.mjs` 取得精确 `DEPLOY_VERIFIED`，外层核对成功回执，代理另行读取回执亦与完整批准 SHA 一致。实际切换一次，批次 `20261011T171209Z`，发布目录 `/opt/quiet-room/git-releases/20261011T171209Z-05e868086454`，新冷备份已校验；构建48秒、冷备份68秒、启动31秒、服务器158秒、固定入口224061毫秒。
- 最初独立回读仅因备份探针 `starting` 停止；等待既有5分钟周期后只续跑回读，未再次部署。最终 `READBACK_OK` 于 `2026-10-11T17:19:57.410Z`（Asia/Shanghai 为2026-10-12 01:19）完成，3234毫秒：应用与备份运行且 healthy，TURN运行且探针none，管理员／通话启用，维护门不存在；精确SHA、镜像、HTTPS／数据库／存储、公开与容器产物、新WebSocket一致。应用与备份镜像均为 `sha256:eac7a6dae4f73bc584e33edc45e051f3df3bacc1630963e2a246e8f6bc746188`。
- 精确回执、成功及启动期失败回读、迁存和必要日志已保存到任务工作树之外的本机持久证据。发布后容量快照可用 `4080611328` 字节、使用率89.78%，下一次发布要求 `4352934424` 字节，受 `DISK_HEADROOM_LOW` 阻断；发布前通过不代表持续容量充足，后续仍需容量治理。
- 本次独立对账树基于应用提交，仅更新发布／状态／同一需求记录，不复制部署配置，不部署文档SHA。真实 iPhone／iOS27／Safari 顶底工具栏、原生相册、双指裁剪及客户端SW升级交互仍无新增真机证据；自动检查与生产回读不替代这些验收。收尾按固定清理门禁核验，活动资源、忽略配置与未保存证据所在工作树保留。下方发布段落均为对应日期的历史快照。

## P1 V1 已发布（2026-10-11 17:58）

- 用户确认本次精确应用 SHA `5565992c7d15da83db2d07d7b4b7388dff1179c6`，版本 `2026.10.11.2`；[PR #271](https://github.com/zdaiwmm/shui-IM/pull/271) 已合并。V1 与独立系统／浅／深偏好的确认、免除新原型／流程图的范围及冻结源验证，见 [V1 记录](docs/requirements/2026-10-11-p1-fidelity/README.md)。该需求记录是合并前快照，其“待授权／未发布”由本条最终事实替代。
- 最终交付 head `0d23f70de04a27dab980381d5e7ea2481347b7c0` 与合并提交的文件树均为 `2c82ee8cc36e7932331087121be1407c80a82376`。精确 [PR CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38105556214) 与 [main CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38106159772) attempt 2 全部12项成功；原失败与重跑记录保留，不以文档 CI 代替完整应用验证。
- 用户明确允许同步的简要阻塞事实：旧归档迁存和校验完成、容量预检通过；发布构建失去响应，用户已重启服务器。恢复后先独立回读旧生产 `84d5ed89472580ef21a105de9bc4ec13d1daae23`，于 `2026-10-11T09:31:55.318Z` 取得 `READBACK_OK`，解决下方旧版状态未决；不补造旧发布入口成功回执。随后一次构建后容量门禁在关闭流量前阻断，容量恢复通过后才续跑同一获批提交。
- 固定 `publish.mjs` 完成全部门禁，返回精确 `DEPLOY_VERIFIED`，外层成功回执内容与完整目标 SHA 一致；批次 `20261011T095138Z`，冷备份校验通过，服务器总计110秒、固定入口134054毫秒。未改发后续文档提交。
- 独立只读回读 `READBACK_OK` 于 `2026-10-11T09:58:55.858Z` 完成，3170毫秒：线上 SHA、镜像、维护门、HTTPS／数据库／存储、公开与容器产物、新 WebSocket 全部一致。应用与备份均运行且 healthy，TURN运行、探针none，管理员／通话启用；维护门不存在。应用与备份镜像均为 `sha256:557ca23cc9dd5f6df86151dca3e8ed0fa42fbf1c0e7dce4912aa01734cf71264`。首次回读仅因备份探针starting停止，等待既有五分钟启动窗口后只续跑回读，未重复切换。
- 精确回执、脱敏独立回读与失败历史已保存至任务工作树之外的本机持久证据；私有备份路径、归档摘要及详细诊断不写入本次对账。发布前容量门禁通过；发布后下一次发布仍受容量门禁阻断，不能视为容量治理已永久完成。用户未采用付费升级。
- 本次对账只更新发布记录与状态页，不更改产品／安全契约或发布工具，不部署文档 SHA。真实 iPhone／iOS27／Safari 和线上客户端 SW 升级交互仍无新增真机证据；浏览器自动验证不能替代它们。资源按固定清理门禁核验，活动任务、忽略配置与证据所在工作树保留。

## 全产品 P1 发布续跑与回读待完成（2026-10-11 05:11）

后续核验：此节保留当时失败事实；旧版84d5的完整回读已于上方V1发布前通过，当前生产为5565992c。本节“状态未决／待回读”不再代表当前状态。

- 用户“确认，发布线上”确认精确应用 SHA `84d5ed89472580ef21a105de9bc4ec13d1daae23`、版本 `2026.10.10.4` 及唯一指定旧归档迁存；该授权保留，续跑不得改发后续文档提交。[PR #267](https://github.com/zdaiwmm/shui-IM/pull/267) 的全产品P1及[PR #268](https://github.com/zdaiwmm/shui-IM/pull/268)的逐页细节均已纳入；源 `852d494fe7862c25867b801766151902f37a39e2` 与批准合并提交的文件树 `de71004930ddd20a75577886c4e290889258a932` 一致。[精确PR完整CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38081946755)与[精确main完整CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38082858525) attempt 1 全部12项成功，含106文件／863项单元集成及58个浏览器入口。
- 唯一指定 `data-20261010T100532Z-a27d93230040.tar.gz`（1080280894字节）迁至 FileVault 本机 `/Users/achilles/quiet-room-backups/production/predeploy/ui-detail-audit-20261011/`，目录0700／文件0600。两端gzip／tar／SHA-256、本机独立复读与fsync通过，摘要 `0211eb70aeeb04004c324e81b1c35cd0dcc703dfbe308e268c72673263b64d0b`。持原发布锁，以无损纳秒身份再次复核源、生产及最新恢复点后，仅移除该服务器重复副本；账本 `/var/lib/quiet-room-deploy/archive-migrations/20261011-ui-detail-audit.json` 独立回读通过。最新 `data-20261010T122704Z-0f3b993bb74a.tar.gz`（1081513422字节）原身份／摘要保留；未改保留策略、容量门禁或root helper，未做全局／builder prune。迁存后 `2026-10-10T20:30:07.324Z` 可用4372537344字节、使用率89.05%，要求4310510492字节，构建前容量门禁通过；这不等于构建后门禁或持续不可变异地备份。
- 前四次固定入口仅在只读GitHub核验阶段被EOF／Git HTTPS SSL连接故障阻断，未调用服务器发布helper。用户再次要求解决问题完成发布后，本次进程沿用现有系统代理，并仅为明确白名单内的GitHub GET及幂等Git读取提供有界传输重试；只返回真实成功响应，不缓存／合成CI，不重试切换，不修改源码、全局代理、主机校验或门禁。固定入口随后通过实时main祖先、精确SHA最新完整CI与隔离核验；GitHub连接永久根因未确定，不记为已彻底解决。
- 第五次入口构建成功，镜像 `sha256:9b532841b5abcf1b142b2a5569749111f96f6de71ddebc03d5a4fc1927092294`，构建47秒；构建后可用4157378560字节，低于要求4310510492字节，返回DISK_HEADROOM_LOW，在关闭业务流量前停止，未产生本轮冷备份或切换。只读确认旧生产与最新0f3归档原身份仍在。持原发布锁仅执行 `dnf clean all` 回收可再下载系统包缓存225959936字节，未删除恢复点、业务数据、镜像或构建缓存。独立预检 `2026-10-10T20:59:15.083Z` 可用4383010816字节、issues为空，原SHA与保留归档身份未变。
- 第六次同SHA固定入口再次完成全部GitHub／CI核验，服务器构建前预检可用4382941184字节、门禁通过；随后SSH连接被远端关闭，入口退出1／SSH255，最后收到的阶段为fetch-source之前，无法据此认定服务器停止执行。隔离目录 `/private/var/folders/nb/srcr2n5d2l58l5nq123qb8xm0000gn/T/quiet-room-publish-kPfOZy` 未取得精确成功回执或DEPLOY_VERIFIED，保留现场，**不再次调用发布入口**。
- `2026-10-10T21:06:30.832Z` 公网首页、SW、两份脚本及CSS摘要逐项匹配批准源的本地构建，已不匹配旧版0f3产物；公开健康ok／database／storage均true，新WebSocket可连接。这证明新版公开资源已可访问，不能替代最终服务器SHA、镜像、维护门和容器健康回读。目标独立回读三次仅因SSH连接故障停止，最新证据 `20261010T211036532Z-84d5ed894725-failure.json`；直连在密钥认证前关闭，已有本机HTTP代理返回503。**PRODUCTION_STATE_UNRESOLVED：实际生产最终状态未知，完整发布核验尚未完成**，不能继续把旧版称为当前已确认生产，也不能记为完整回读通过。
- 最后一次完整成功的服务器回读是旧版 `0f3b993bb74ab0692bf4e9fbad886fa731bddefe`／`2026.10.10.3` 的 `2026-10-10T20:37:56.864Z` READBACK_OK（2873毫秒）：当时应用／备份healthy、TURN运行且探针none、维护标记不存在、管理员／通话启用，镜像／HTTPS／产物／WebSocket一致。该历史回执不代表断连后的当前状态。
- 迁存、包缓存回收、脱敏发布失败与公开产物证据保存于上述FileVault目录的 `delivery/`。独立无部署配置对账树仅记录实际证据，文档提交不进入本批发布。下一步恢复原受信任SSH通路，检查原发布进程／锁和实际元数据，**只续跑同一目标的独立只读回读**；已经切换时不得为补回执重新发布。管理页面检查受Mac锁屏阻断，已请求解锁；该请求不是重复发布确认。未更改防火墙、发布helper或保留策略。资源继续保留，iPhone／iOS27／Safari原生键盘与工具栏仍未真机验证。

## 设置与桌面体验已发布（2026-10-10 20:36）

- 用户确认六项V1、免除本需求原型／流程图，要求“合并、发布至线上”，随后明确“确认，发布生产”，确认精确应用 SHA `0f3b993bb74ab0692bf4e9fbad886fa731bddefe`、版本 `2026.10.10.3` 及唯一指定旧归档迁存。[PR #265](https://github.com/zdaiwmm/shui-IM/pull/265) 已合并，源 head `aa5aa7dbe653c361191bf33bc0df463f8238093f` 与应用合并树 `95bc98294abee8e1f95eccfe2fa636197a43bd6f` 一致。[精确PR完整CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38049932759) 与[精确main完整CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38050293124) attempt 1 全部12项成功，含860项单元／集成、58个浏览器入口和原生通话／TURN；固定发布器再次核实实时 main 祖先关系及最新完整 CI。
- 已上线有按钮样式的“更新”并同步保存加密草稿后直接刷新；默认30秒、十档即选即存的自动锁定；平铺设置与四套本机明暗配色；桌面PWA安装／打开入口；桌面日常锁定后最多30分钟内存续接。日常锁定仍完整清理画面／连接／媒体，续接须显式进入、重读精确保险库并复核成员；刷新／重开、硬生命周期、撤销、敏感操作和手机仍遵循原认证边界。完整范围和验收见[需求记录](docs/requirements/2026-10-10-settings-appearance-desktop/README.md)。两次本地完整命令失败及后续专项／余项通过保留；源 `70715bae` 的 CI 两次在第二标签草稿解锁超时，最终只增加安全状态诊断、未改产品／超时／断言后通过，原因仍未确认，不记为根因已修复。
- 唯一指定 `data-20261010T090018Z-e73d465af889.tar.gz`（1080319123字节）迁至 FileVault 本机 `/Users/zhouding/quiet-room-backups/production/predeploy/settings-appearance-desktop-20261010/`，目录0700／文件0600。两端 gzip／tar／SHA-256、本机独立复读与fsync通过，摘要 `dbf199c5841d4c084e698b7bff66f304c023bb2a0148d11967bf91700a010fdf`；持原发布锁以无损纳秒身份再次核验源、生产及恢复点后，仅移除该服务器重复副本。迁存账本 `/var/lib/quiet-room-deploy/archive-migrations/20261010-settings-appearance-desktop.json` 独立回读通过。原最新恢复点 `data-20261010T100532Z-a27d93230040.tar.gz`（1080280894字节，摘要 `0211eb70aeeb04004c324e81b1c35cd0dcc703dfbe308e268c72673263b64d0b`）保留。迁存后可用4630450176字节，容量门禁通过。
- 首次固定入口在停止容器后的即时检查仍见TURN运行，冷备份尚未创建即停止；helper 返回 `ROLLBACK_OK`，无需恢复数据，旧应用 `a27d932300406ca46f8853fbc69df673d3fd9c57` 恢复且维护门解除。只读取证显示TURN正常exit 0与stop事件相隔约34毫秒，符合短暂停止状态可见性时序，不能定性为引擎缺陷。安装helper摘要与源码一致，未改helper。等待原备份健康探针、保留一次公开产物超时后，旧版独立回读 `20261010T122528929Z-a27d93230040-success.json` 通过；容量再次通过后，仅有界续跑同一获批SHA的固定入口一次。
- 续跑构建前可用4420329472字节、切换前4406837248字节，门禁通过。固定入口取得精确 `DEPLOY_VERIFIED`，外层精确回执一致；批次 `20261010T122704Z`，目录 `/opt/quiet-room/git-releases/20261010T122704Z-0f3b993bb74a`，新冷归档 `data-20261010T122704Z-0f3b993bb74a.tar.gz`（1081513422字节）已校验。首次构建51秒，续跑复用镜像；续跑冷备份66秒、启动32秒、服务器110秒、内层118761毫秒、固定入口138034毫秒。精确回执来自 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-mR29Jf/.git/quiet-room-verified-sha`。
- 新版两次独立回读仅备份探针starting阻断；等待原五分钟探针后，只续跑回读，没有再次部署。最终 `READBACK_OK` 于 `2026-10-10T12:36:46.748Z` 完成，12640毫秒：应用／备份healthy，TURN运行且探针none，维护门不存在，管理员与通话启用；精确SHA、镜像、HTTPS／数据库／存储、公开与容器产物及新WebSocket一致。镜像 `sha256:8e7f3d422ac18272928c0edb1998c3fc420ca24e0558092ec7606a324bf47676`。PWA清单及192／512图标均线上200、类型正确且摘要与批准源码一致。成功脱敏证据 `20261010T123634107Z-0f3b993bb74a-success.json`、失败历史、精确回执、迁存与必要日志保存于上述FileVault目录的 `delivery/`。
- 回读后容量快照可用3324502016字节、使用率91.68%，下一次发布所需4310510492字节，仍受 `DISK_CRITICAL`／`DISK_HEADROOM_LOW` 阻断，需后续容量治理。本次保留全部恢复点、连续备份与回滚镜像，未改保留策略／门禁／root helper，未做全局或builder prune；单次FileVault迁存不等于持续不可变异地备份。
- 第二个无部署配置的文档树只做对账，不再次发布文档提交。当前开发树含忽略缓存和交付证据，文档树承载收尾且提交晚于应用SHA，按固定清理门禁保留并核验，其他任务资源不动。真实OS安装／程序坞数据隔离／协议打开、iPhone／iOS27 Safari和真实线上SW升级交互未实测，本机局域网服务未启动／回读。下方为历史发布快照。

## 聊天定位稳定性已发布（2026-10-10 18:13）

- 用户先明确“合并并发布线上”，随后确认精确应用提交 `a27d932300406ca46f8853fbc69df673d3fd9c57`、版本 `2026.10.10.2` 和唯一指定旧归档迁存方案。[PR #260](https://github.com/zdaiwmm/shui-IM/pull/260) 已合并，源 head `96c1b7f314825505f370fc3fb40207ba363ad683` 与应用合并文件树 `6e13c39eef133151e239e0f87d6f28407b3fd4fa` 完全一致。[精确 PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38041287112) 与 [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38041731768) 全部12项成功，含57个浏览器入口与原生通话／TURN；固定发布器再次核实 main 祖先关系及最新完整 CI。
- 已上线统一定位归属：发送后上滑、媒体准备／上传时翻历史、失败重试及引用直达使旧异步定位失效；媒体预览只消费一次主动发送定位，重新进入恢复阅读意图，删除锚点选择邻近本机可读消息。重点组合包括历史／底部收消息同时弹键盘，WebKit／Chromium 手机与桌面逐帧检查阅读偏移≤2px、顶部栏≤1px、非键盘变化输入框≤1px、原节点保留与可见性。最终干净候选构建／847项、草稿、定位四组合与版本提示专项通过。历史完整本地组合图片菜单第二次超时，56/57通过，完整命令仍为 failed，未再次重跑；采样不足、草稿竞态及后续适配记录保留在[需求与验收](docs/requirements/2026-10-10-chat-scroll-stability/README.md)，不拼写为一次性全绿。用户明确免除原型和流程图。
- 唯一指定 `data-20261009T183103Z-2877c2ae4282.tar.gz`（1055678428字节）迁至 FileVault 本机 `/Users/zhouding/quiet-room-backups/production/predeploy/chat-scroll-stability-20261010/`，目录0700／文件0600。两端 gzip／tar／SHA-256、本机独立复读与 fsync 通过，摘要 `12fe76d86c86aadb80d295941d2f7701e9dbc9a4b0d2e04c3c4ee0ec0a28ff23`。持原发布锁再次核验源身份／摘要、当前生产、无失败切换配对与最新恢复点后，仅移除该服务器重复副本；纳秒身份使用无损字符串，迁存账本 `/var/lib/quiet-room-deploy/archive-migrations/20261010-chat-scroll-stability.json` 独立回读通过。原最新恢复点 `data-20261010T090018Z-e73d465af889.tar.gz`（1080319123字节）保留。
- 迁存后容量可用4847984640字节，固定入口构建前4847869952字节、切换前4633477120字节，三次门禁通过。唯一固定入口返回精确 `DEPLOY_VERIFIED`，外层精确回执一致，实际切换一次。批次 `20261010T100532Z`，发布目录 `/opt/quiet-room/git-releases/20261010T100532Z-a27d93230040`，已校验新冷归档 `data-20261010T100532Z-a27d93230040.tar.gz`（1080280894字节）。镜像构建47秒、冷备份67秒、服务器158秒、固定入口232626毫秒；精确回执来自 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-A4zTwF/.git/quiet-room-verified-sha`。
- 独立回读首次在本机因隔离副本缺少 ws 依赖停止，未触达生产；按锁文件安装依赖后，首次服务器回读仅备份健康 starting 阻断。等待原五分钟探针 healthy 后，只续跑回读，没有再次部署。最终 `READBACK_OK` 于 `2026-10-10T10:13:50.816Z` 完成，3551毫秒：应用／备份 healthy，TURN运行且探针none，维护门不存在，管理员与通话启用；精确SHA、镜像、HTTPS／数据库／存储、公开与容器产物及新WebSocket一致。镜像 `sha256:1c73dd356a1f1443fc689ff7c7366cc2f97e3e2a38f517b45487df50eb8c3377`。成功脱敏证据 `20261010T101347264Z-a27d93230040-success.json`、失败记录、精确回执、必要测试与发布日志已保存于上述私有目录的 `delivery/`。
- 回读后可用3558035456字节、使用率91.09%，下次发布所需4308121894字节，受 `DISK_CRITICAL`／`DISK_HEADROOM_LOW` 阻断，仍需后续容量治理。本次保留全部恢复点、连续备份与回滚镜像；未改自动保留策略／门禁／root helper，未做全局或 builder prune。Mac主动拉取模式保留，单次 FileVault 迁存不等于持续不可变异地备份。
- 对账在第二个无部署配置的文档树进行，只更新本文件与状态页，不再次发布。当前会话的开发树含忽略缓存与交付证据，文档树承载收尾且提交晚于应用SHA，按固定清理门禁保留并核验，不强删；其他任务资源不动。USB iPhone=0，iPhone／iOS27 Safari 原生键盘、工具栏与合成层闪屏未真机验证，本机局域网服务未回读。下方为历史发布快照。

## 空白双击锁定与引用反馈已发布（2026-10-10 17:08）

- 用户明确确认精确应用提交 `e73d465af88926c31f709d9d6e68ebb528d46925`、版本 `2026.10.10.1`，并授权唯一指定旧归档迁存、完整校验后仅移除服务器副本、保留最新恢复点。[PR #259](https://github.com/zdaiwmm/shui-IM/pull/259) 完成交互，[PR #261](https://github.com/zdaiwmm/shui-IM/pull/261) 完成 WebKit 草稿回归等待修复；后者源 head `8b3b7389ce34e0c26edf41231a323c763b5b0b31` 与应用合并树一致。精确 [PR CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38036878803) 与 [main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/38037527796) attempt 2 全部12项成功，固定发布器再次核实该提交属于实时 main 且最新完整 CI 成功。文档 PR #262 及本次对账不改变应用目标。
- 已上线：移除“返回刚才位置”，设置去掉立即锁定，已解锁页面空白处快速双击调用完整主动锁；引用定位改为整个消息气泡短暂高亮。范围、误触与隐私边界、WebKit 停帧控制实验及原失败不能定性为引擎缺陷的限制见[需求与验收](docs/requirements/2026-10-10-blank-double-lock-reply/README.md)。产品干净候选完整本地门禁847项／56个浏览器入口通过；最终修复候选构建、847项及 Chromium／WebKit 完整草稿场景通过。独立通话媒体、桌面解锁 CI 失败分别仅原样重跑失败作业一次通过，未修改对应代码、超时或断言。
- 指定旧归档 `data-20261009T110616Z-261da69bbf4e.tar.gz`（1044387192字节）已迁至 FileVault 本机 `/Users/zhouding/quiet-room-backups/production/predeploy/blank-double-lock-reply-20261010/`，目录0700、文件0600。两端 gzip／tar、SHA-256、本机独立复读及 fsync 通过，摘要 `3a86f7d08b8ef55625419067262df93ccfbcad50dd95bd4ebfe761126628cabb`。持原发布锁再次核验生产 SHA、源身份／摘要、无失败切换配对及最新恢复点后，仅移除该服务器副本；账本 `/var/lib/quiet-room-deploy/archive-migrations/20261010-blank-double-lock-reply.json` 独立回读通过。首次删除前因迁存脚本纳秒时间数字精度丢失停止，未删除或写账本；独立复核文件编号及完整摘要未变，改为无损字符串后继续。原最新恢复点 `data-20261009T183103Z-2877c2ae4282.tar.gz`（1055678428字节，摘要 `12fe76d86c86aadb80d295941d2f7701e9dbc9a4b0d2e04c3c4ee0ec0a28ff23`）保留。
- 迁存后容量可用5087481856字节，固定入口构建前5087391744字节、切换前4873486336字节，三次预检通过。唯一固定入口取得精确 `DEPLOY_VERIFIED`，外层核对隔离副本精确回执，实际切换一次。批次 `20261010T090018Z`，发布目录 `/opt/quiet-room/git-releases/20261010T090018Z-e73d465af889`，新冷归档 `data-20261010T090018Z-e73d465af889.tar.gz`（1080319123字节）已校验。镜像构建47秒、服务器157秒、固定入口总计203084毫秒；精确回执来自 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-jiqbTR/.git/quiet-room-verified-sha`。
- 首次独立回读只因备份健康探针 starting 停止；等待原五分钟探针后只续跑回读，没有再次切换。最终 `READBACK_OK` 于 `2026-10-10T09:08:24.693Z` 完成，3187毫秒：应用／备份 healthy，TURN 运行且探针 none，维护门不存在；精确 SHA、镜像、HTTPS／数据库／存储、公开与容器产物及新 WebSocket 一致，管理员与通话启用。镜像 `sha256:25e0f285266338d726c7c4bd64739475a7e344b2038039dd0bd7dd1c3ba53dbf`。成功脱敏证据 `20261010T090821504Z-e73d465af889-success.json`、精确回执、发布日志及启动等待记录已保存在上述私有目录的 `delivery/`。
- 回读后容量快照可用3793510400字节、使用率90.50%，当前所需4308121894字节，下一次发布受 `DISK_CRITICAL`／`DISK_HEADROOM_LOW` 阻断，仍需后续容量治理。本次迁存保留全部恢复点；连续备份、回滚镜像、自动保留策略和 root helper 保留，未做全局或 builder prune。Mac 主动拉取模式保留，单次 FileVault 迁存不等于持续不可变异地备份。
- 对账在无部署配置的独立文档树进行，不再次部署文档提交，文档 main 可以领先线上应用 SHA。本批两棵开发／修复树含忽略缓存，CI 对账提交晚于应用 SHA，当前文档树承载收尾，按固定清理规则保留并记录核验结果；其他任务资源不动。物理 iPhone／iOS27／Safari 与本机局域网服务尚未回读。下方为历史发布快照。

## 全局自动锁定已发布（2026-10-10 02:39）

- 用户已确认精确应用提交 `2877c2ae42822763fac812e636405f13196e56bd`，版本 `2026.10.09.2`，并在容量阻塞披露后再次要求“确认是否完成线上发布，若未完成则解决问题完成发布”。[PR #255](https://github.com/zdaiwmm/shui-IM/pull/255)已合并，源head `fb7c310dd7e47391a7c5923362454c6961c95f95` 与应用提交文件树一致。精确[PR CI](https://github.com/zdaiwmm/shui-IM/actions/runs/37967823473)和[main CI](https://github.com/zdaiwmm/shui-IM/actions/runs/37968726220)全部12项通过；固定发布器再次验证获批应用SHA为实时main祖先及其最新完整main CI成功。文档PR #256/#257不改变本次应用目标。
- 已上线V6全局空闲授权：默认60秒、四档本机设置、真实本机操作续期、固定最后10秒整气泡背景进度与“延期”按钮；普通可见失焦不遮不锁，确定离开／到期真正锁定并重新验证。旧短期遮蔽续接、桌面免验证恢复及分端空闲锁已退出，真实前台媒体暂停计时，敏感显露固定上限与迟到结果拒绝保留。范围和验收见[需求记录](docs/requirements/2026-10-09-global-lock-countdown/README.md)。
- 容量阻塞通过保留恢复点的定向迁移解除：两份较旧冷归档迁至FileVault本机 `/Users/achilles/quiet-room-backups/production/predeploy/global-lock-countdown-20261010/`，目录0700、文件0600。两端gzip／SHA-256、本机独立复读及fsync通过后，持发布锁再次核验源摘要、生产SHA、无失败切换配对和当前恢复点，仅移除对应服务器副本；账本 `/var/lib/quiet-room-deploy/archive-migrations/20261010-global-lock-countdown.json` 已独立回读。归档 `data-20261008T033805Z-3b969f8ceb15.tar.gz` 为1037297076字节、摘要 `9e2222ddeb2d2023e31ca6023d10d9316228453d5434b142ccba0f50c8193f02`；`data-20261008T125352Z-60561372147c.tar.gz` 为1044769583字节、摘要 `38d5c0cda887c9a66ca861761cfc7387d94719441026c3ae12990819189e84be`。共迁移2082066659字节，全部恢复点保留；当前冷恢复点、连续备份和回滚镜像未删，自动保留策略／门禁／root helper未改，未做全局或builder prune。这是本次发布的容量补救，不等于持续不可变异地备份。
- 迁移后容量门禁通过，可用5366312960字节、使用率86.57%；切换前第二次检查可用5152641024字节、87.10%。固定入口精确 `DEPLOY_VERIFIED` 及外层回执核对完成，实际切换一次。批次 `20261009T183103Z`，发布目录 `/opt/quiet-room/git-releases/20261009T183103Z-2877c2ae4282`，冷归档 `data-20261009T183103Z-2877c2ae4282.tar.gz` 已校验。镜像构建47秒、冷备份67秒、启动31秒，服务器157秒，固定入口总计182071毫秒。
- 首次独立回读仅备份探针为starting；等待现有五分钟探针健康后只续跑回读，没有再次部署。最终 `READBACK_OK` 于 `2026-10-09T18:39:03.837Z` 完成，2816毫秒：线上SHA、镜像、HTTPS／数据库／存储、公开与容器产物、新WebSocket一致；维护门不存在，应用和备份healthy，TURN运行且探针none，管理员与通话启用。镜像 `sha256:98f60698d5aadaf66e53e00744d8b9c2f408e9365242b43cb34c9abab901fe74`。迁移、精确回执、启动等待及最终脱敏回读已保存于上述私有目录的 `delivery/`，成功回读文件 `20261009T183901020Z-2877c2ae4282-success.json`。
- 新冷归档产生后只读容量快照为4102045696字节（约3.82GiB）、89.73%，下一次发布仍受DISK_HEADROOM_LOW阻断，长期仍需扩容治理；本次服务回读通过，不因后续容量快照重新部署。Mac主动拉取备份模式保留。物理iPhone／iOS27／Safari尚未验证，不将自动回归和生产回读当作真机或独立安全审计。
- 对账在无部署配置的独立文档树进行，只更新发布、状态和同一需求，不再次发布文档提交。开发树仍承载原型／本机证据；授权记录与对账源提交晚于本次应用SHA，首版清理工具的发布祖先门禁不接纳，保留；其他任务不清理。下方为历史发布快照。

## 通知文案与提醒过滤已发布（2026-10-09）

- 用户在列明版本 `2026.10.09.1`、精确 main SHA `261da69bbf4e7c9baf5beeef4286ffd1e6d192c7` 与唯一指定旧备份迁移方案后明确「确认」。[PR #253](https://github.com/zdaiwmm/shui-IM/pull/253) 按 main 有效规则以 merge commit 合并，源 head `ac0675ecdb52efaabfd843a8468aa9a197846ca1` 与合并文件树一致（`3e871fe1e32a031c32561a91f2facf8571779c9d`）。精确[PR CI](https://github.com/zdaiwmm/shui-IM/actions/runs/37917937332) attempt 1 与[main CI](https://github.com/zdaiwmm/shui-IM/actions/runs/37918742751) attempt 2 均全部12项成功；main 首轮通知 WebKit 用例初始化抛出 NotSupportedError，只原样重跑失败分片与 verify 一次，原因未确认，断言与超时不变。
- 已上线设置中的本机固定通知标题／正文、系统来源行说明和原图裁切预览；所有本机空间共用，文案不上传或自动读取聊天内容。对方上线不提醒，`countUnread=false` 的已读／反应／撤回／相册专用同步不触发聊天推送；真实新聊天与浏览器接入请求保留原流程。[需求与验收](docs/requirements/2026-10-09-notification-copy/README.md)保留范围与真机缺口。产品候选完整本地门禁通过：构建、840项单元／集成、55个浏览器入口，701448毫秒。交付时修正密码回退测试将对端收到误当作发送端已持久确认的时序假设，等待实际保存后执行原断言；完整密码专项本机通过，产品代码未因此改变。
- 容量预检起初不通过。用户确认唯一旧归档 `data-20260930T200545Z-84c0d3724a24.tar.gz`（`901491715` 字节）迁至 FileVault 本机 `/Users/zhouding/ss-worktrees/.delivery-evidence/notification-copy-20261009/archives/`；目录0700、文件0600。两端 gzip、SHA-256 与独立复读一致，摘要 `8dca65ee15331fc67c194d12c7e90fab52c05736eedf7df73d6a3febccb58ef9`。持发布锁再次核验源文件、生产提交、无失败切换配对及其他恢复点后，仅移除指定服务器副本，账本 `/var/lib/quiet-room-deploy/archive-migrations/20261009-notification-copy-84c0d3724a24.json` 已独立回读。其余备份、业务数据和回滚镜像保留，未做全局或 builder prune。迁移后可用4554211328字节，预检通过；这不是持续异地不可变备份。
- 固定入口第一次在隔离 clone 阶段因 GitHub SSH 通道拒绝退出，未调用服务器切换。只读验证既有 GitHub CLI 的 HTTPS 通道后，以临时私有配置选择固定入口原生支持的 HTTPS 路径，同一提交继续；原配置、发布门禁和 root helper 未修改。成功取得 `DEPLOY_VERIFIED`，外层核对精确回执并独立复读；实际生产切换一次，前一生产 `60561372147c6c1bb939eb85fc0ee17b9186fd67`。批次 `20261009T110616Z`，发布目录 `/opt/quiet-room/git-releases/20261009T110616Z-261da69bbf4e`，冷归档 `data-20261009T110616Z-261da69bbf4e.tar.gz` 已校验。构建47秒、冷备份67秒、启动31秒、服务器总计158秒、固定入口总计187100毫秒。切换前第二次容量检查可用4340387840字节、占用89.13%，4 GiB门槛通过。
- 首次独立回读中应用healthy、备份探针starting，仅等待现有五分钟探针变healthy，再续跑只读回读，没有再次部署。最终 `READBACK_OK` 于 `2026-10-09T11:14:28.944Z` 完成，3121毫秒：SHA、镜像、HTTPS／数据库／存储、公开与容器产物和新WebSocket一致，维护门不存在；应用与备份healthy，TURN运行且探针none，管理员与通话启用。镜像 `sha256:984565a023ddfbd73d3c56b4faa51434533a5994b08d50b6a404a5c8763ef9c0`；只读观察TURN无重启增长。
- 发布后容量可用3300728832字节（约3.07 GiB）、占用91.74%，`DISK_CRITICAL`／`DISK_HEADROOM_LOW` 仍阻断下一次发布，需后续容量治理；不绕过或扩大清理。迁移、精确回执、启动期失败及最终脱敏回读保存在 `/Users/zhouding/ss-worktrees/.delivery-evidence/notification-copy-20261009/`，成功回读文件 `20261009T111425821Z-261da69bbf4e-success.json`。独立文档树无部署配置，仅对账发布／状态／同一需求，不再次部署；文档main可以领先线上应用SHA。原型与正式审阅服务仍使用开发树，当前文档树承载收尾，按清理规则保留；其他任务资源不清理。
- 物理iPhone／iOS27／主屏幕应用的原生键盘、真实推送送达及自填排版尚未验证，系统来源行不允许任意改写；自动验收与生产回读不替代真机或外部独立安全审计。以下为历史发布记录。

## 本机统一通知管理已发布（2026-10-08 21:02）

- 用户在本会话明确确认版本 `2026.10.08.2`、精确 main SHA `60561372147c6c1bb939eb85fc0ee17b9186fd67` 及已列明的旧恢复归档迁移方案后，执行本次生产发布。[PR #251](https://github.com/zdaiwmm/shui-IM/pull/251) 已合并，源 head `a031a414d2cf04a8c8241ff31ce8a253afd75218` 与合并提交的完整文件树一致。精确[源提交 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/37774722912) attempt 1 及[main CI](https://github.com/zdaiwmm/shui-IM/actions/runs/37775682851) attempt 2 全部 12 项成功；main 首次 WebKit 测试数据初始化失败，仅定向重跑失败分片与汇总门禁后通过，断言未改。固定发布入口另核对最新精确 CI 与同次 verify。
- 本次产品范围仅通知：设置中的本机通知管理统一显示可用性、总开关和所有空间开关；总关闭保留空间选择，单空间关闭不移除共享浏览器端点。通知保持通用提醒，显式开启才请求权限，服务器确认后开放提醒；迟到授权、跨标签并发和隐私退出有关闭门禁。备份／恢复原型提案未纳入。[需求与验收映射](docs/requirements/2026-10-08-device-notifications/README.md)保留产品边界。通知产品源码沿用干净候选 `b10537eea7967a898931cc23aa2d995034c18abb` 的完整门禁：830 项单元／集成、55 个浏览器入口全部通过，711345 毫秒；最终源提交构建与 833 项测试、发布相关 51 项专项通过，产品源码未再变更，因此未重复本地全量。
- 必要交付修复将浏览器 CI 切至固定摘要、与依赖版本一致的官方 Playwright 容器；独立安装经审阅、语法和摘要核验的 root 发布 helper `703511b41a06aa9596a40a5e591c559cd7e20809040ac484f08140787e5c2f7b`，属主 `root:root`、模式 `0755`，同盘原子替换并保留旧版。helper 只将已跟踪的非符号链接 TURN 公共配置设为 `0644`，不修改内容或私密文件。VAPID 密钥只在服务器生成、验证和持久配置，配置保持 `0600`，保留原联系信息及其他设置；不在本机或知识库保存密钥。
- 容量准备保留含本机修改的旧服务器发布源码，定向清理途中失败不写为整轮成功；15 份已关闭系统日志压缩后逐字节校验保留。用户另行确认旧冷归档 `data-20260930T153249Z-a0bc5e6ff835.tar.gz`（`900749276` 字节）迁至 FileVault 本机目录 `/Users/zhouding/ss-worktrees/.delivery-evidence/20261008-device-notifications/archives/`。源／目标 SHA-256、gzip 及独立两端复读一致后，持锁记录 `/var/lib/quiet-room-deploy/archive-migrations/20261008-device-notifications-a0bc5e6ff835.json` 并移除仅此服务器副本；本机目录 `0700`、文件 `0600`。其余恢复点、回滚镜像、仍被 TURN 引用的镜像及连续备份保留；未做全局或构建缓存 prune、业务数据删除。迁移后预检可用 `5084618752` 字节，门槛通过。
- 固定入口取得 `DEPLOY_VERIFIED`，外层核对精确 SHA 回执后又独立读取并持久保存；实际切换一次，前一生产为 `3b969f8ceb1501380e8cb69d816bb18543ac8798`。批次 `20261008T125352Z`，发布目录 `/opt/quiet-room/git-releases/20261008T125352Z-60561372147c`，冷归档 `data-20261008T125352Z-60561372147c.tar.gz` 已校验。构建 45 秒、冷备份 64 秒、启动 31 秒，服务器总计 153 秒，固定入口总计 192638 毫秒；切换前第二次预检可用 `4870856704` 字节、占用 87.81%，4 GiB 门禁通过。
- 首次独立回读中应用 healthy、备份探针 starting，未再次部署；只读观察既有五分钟探针变为 healthy 后，仅续跑同一 SHA 的回读。最终 `READBACK_OK` 于 `2026-10-08T13:02:51.254Z` 完成，6168 毫秒：精确 SHA、镜像、HTTPS／数据库／存储、公开与容器产物和新 WebSocket 一致，维护门不存在；应用与备份 healthy，TURN 运行且探针 none，管理员与通话启用。镜像 `sha256:2c80e16c7312138420eea906d04e05125b6c43c0cfdc2eb88c08ed25463bdaa2`。公网 `/api/push/public-key` 返回 200、enabled true、已配置公钥；两次只读观察 TURN 非重启状态且重启计数均为 0，公共配置摘要 `f18ea9e05da61b1836cc07ea467a8467a536ff308045356220168ae2ce9a954a`、模式 `0644`。
- 发布后 `2026-10-08T13:01:49.303Z` 容量可用 `3830853632` 字节、占用 90.41%，新冷归档写入后再次低于下一次发布门槛，须记录 `DISK_CRITICAL` 与 `DISK_HEADROOM_LOW`；不把切换前通过写成持续容量充足，不绕过门禁再发版。精确回执、迁移、启动期失败、最终脱敏回读及运行状态摘要持久保存在 `/Users/zhouding/ss-worktrees/.delivery-evidence/20261008-device-notifications/`，最终回读为 `20261008T130245086Z-60561372147c-success.json`。独立文档树不含部署配置，只同步发布、状态及同一需求，不再次部署；当前收尾资源按固定清理规则核验，不删除其他任务资源。
- 物理 iPhone／iOS 27／Safari 的主屏幕安装、原生权限和真实推送送达尚未验证；服务已启用与合成自动验收不证明真实系统送达。外部独立安全审计及既有长期灾备缺口仍未验证。以下为历史发布记录。

## 草稿刷新与邀请返回修复已发布（2026-10-08 11:45）

- 用户在本会话确认精确 main SHA `3b969f8ceb1501380e8cb69d816bb18543ac8798`，版本 `2026.10.08.1`；[PR #248](https://github.com/zdaiwmm/shui-IM/pull/248) 已合并并包含此前[交互 PR #249](https://github.com/zdaiwmm/shui-IM/pull/249)。精确[main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/37711657679) attempt 1 全部 12 项成功，固定发布入口再次核对最新运行与同次 verify。
- 已上线即时刷新／重开时的加密草稿检查点与已提交版本保护，以及从空间列表关闭邀请后返回列表并保留待加入空间；同时包含邀请、恢复、设备接入与访问失效反馈的五项交互优化。逐项实现与验证边界见[草稿与邀请需求](docs/requirements/2026-10-08-audit-bugfix/README.md)和[交互需求](docs/requirements/2026-10-08-interaction-audit/README.md)；其中“生产未授权／未发布”为各自实施阶段，本节记录本次另行精确授权及实际发布。
- 固定入口取得 `DEPLOY_VERIFIED`，外层精确 SHA 回执已独立核对；实际切换一次，前一生产为 `84c0d3724a240355a996cd2bf96628169a6d4afb`。批次 `20261008T033805Z`，发布目录 `/opt/quiet-room/git-releases/20261008T033805Z-3b969f8ceb15`，冷备份 `data-20261008T033805Z-3b969f8ceb15.tar.gz` 已校验。复用目标镜像构建 1 秒、冷备份 66 秒、启动 31 秒，服务器总计 106 秒，固定入口总计 200749 毫秒；切换前第二次容量检查可用 `4309856256` 字节，4 GiB 门禁通过。
- 前置容量不足及一次隔离 clone 超时均发生于切换前。容量治理清理可再下载 DNF 缓存和三份已登记、干净且不属当前／两版回退的旧工作树；用户另行确认两份 9 月 8 日 catalog 特殊归档迁移，经源／目标 SHA-256、gzip 与独立本机重读校验后，持锁移除确切服务器副本，释放 `278563042` 字节。归档保存在 FileVault Mac `/Users/zhouding/quiet-room-archives/2026-09-08-catalog-46e4b77fee27/`，目录 `0700`、文件 `0600`；特殊保留事件关闭记录为 `/var/lib/quiet-room-deploy/closed-incidents/20261008-catalog-46e4b77fee27.json`。另对九份已关闭且无写入者的 journal 回收零块 `64421888` 字节，逐份 SHA-256、逻辑大小、属主、权限和 mtime 不变；未删除日志或改变留存规则。
- 独立核查发现 TURN 因公开无密钥配置检出为 `0640`、容器用户无法读取而反复重启；持发布锁将本次精确 `deploy/turnserver.conf` 恢复为 `0644`，内容摘要保持 `f18ea9e05da61b1836cc07ea467a8467a536ff308045356220168ae2ce9a954a`，应用 SHA 和认证材料不变。只等待现有容器自动恢复与备份五分钟探针，未再次部署。最终 `READBACK_OK` 于 `2026-10-08T03:45:40.461Z` 完成，3207 毫秒：精确 SHA、镜像、HTTPS／数据库／存储、公开与容器产物、新 WebSocket 一致；应用与备份 healthy，TURN 运行且探针 none，维护门不存在，管理员与通话启用。镜像为 `sha256:eecd0a57fd301d2cb2a22e712dc55d0d0d343790edd1421ffdced9890c671882`；随后只读核查 TURN 非重启状态且重启计数未增长。
- 精确回执、启动期回读、最终脱敏回读、迁移与容量治理摘要持久保存在 `/Users/zhouding/ss-worktrees/.delivery-evidence/20261008-3b969f8ceb15/`；最终回读文件 `20261008T034537253Z-3b969f8ceb15-success.json`。发布后 `2026-10-08T03:46:03Z` 容量可用 `4179415040` 字节、占用 89.54%，低于下一次发布的 4 GiB 门槛，返回 `DISK_HEADROOM_LOW`；不将切换前通过误写为持续容量充足。独立文档树只对账发布和状态，不含部署配置；文档提交不再次部署。准备树及本轮文档树仍被当前收尾使用，其他任务资源未取得归属／退出证明，均保留。
- 物理 iPhone／iOS 27／Safari、真实系统面板与后台、用户理解及外部独立安全审计未验证；生产健康回读不替代上述验收，也不重新证明 Mac 长期周期、异地不可变保护或整站灾难恢复。公开 TURN 配置权限问题的固定入口防复发仍待后续修复，下一批发布需处理容量及该权限条件。以下为历史发布记录。

## 原型还原与微信密码闭环已发布（2026-10-01 04:13）

- 用户在本会话列明版本、完整提交、CI、预检及未验证项后，明确「若存在问题，则解决问题发布生产」，确认发布精确 main SHA `84c0d3724a240355a996cd2bf96628169a6d4afb`、版本 `2026.09.30.6`；此前尚无最终 SHA 的发布意图不作为本次精确确认。[代码 PR #246](https://github.com/zdaiwmm/shui-IM/pull/246) 的源 head 为 `c7818dae0524ce811d14132357c8100dc719aa67`，合并文件树 `26a688eecf85b487111e3ebb89cb8ed34e4e88e1` 与已验收候选的文件树一致。精确[PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/36766001147)及[主线完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/36767393082)全部 12 项通过，原生发布门禁另核对最新 run 与同次 verify。
- 上线范围为 F01–F15 的确认界面还原、实际后加载 GIF 五列、移动管理层级、微信新空间保护能力分类及密码创建／回访／敏感操作。密码页按每次渲染独立取消和忙碌状态，旧页退场后不阻塞新页，实际迟到解密不能安装证明；仅明确新建保护不支持时提供密码，旧空间解锁不降级。逐项范围、失败历史、确认版本与安全边界见[同一需求记录](docs/requirements/2026-10-01-prototype-wechat-fix/README.md)。干净源 head 的构建、793 项单元／集成及 52/52 串行浏览器入口通过，完整门禁 591481 毫秒。
- 固定入口取得 `DEPLOY_VERIFIED`，外层核对精确 SHA 回执成功；本次实际切换一次。前一生产为 `a0bc5e6ff835d81aa9386a05b12c55c320ab04d4`。批次 `20260930T200545Z`，发布目录 `/opt/quiet-room/git-releases/20260930T200545Z-84c0d3724a24`，冷备份 `data-20260930T200545Z-84c0d3724a24.tar.gz` 已校验。镜像构建 47 秒、冷备份 58 秒、启动 31 秒，服务器总计 144 秒，固定入口总计 183508 毫秒。切换前第二次容量预检可用 4330070016 字节、占用 89.16%，4 GiB 门禁通过；此为切换前读数。
- 初次独立回读中应用已 healthy、维护门解除，备份探针仍 starting；只读观察到既有五分钟探针实际变为 healthy 后，只续跑同一 SHA 的回读，未再次部署。最终 `READBACK_OK` 于 `2026-09-30T20:13:58.349Z` 完成，2958 毫秒：精确 SHA、镜像、HTTPS／数据库／存储、公开与容器产物、新 WebSocket 全部一致。应用与备份均 healthy，TURN 运行且探针 none，管理员与通话启用，维护门不存在。镜像为 `sha256:4fc59d677253d4b21796a09c5afd246b69bf08b33dafc0f6d586f5edfafaab2c`。
- 精确回执、启动期失败、最终脱敏回读及发布摘要另存公共 Git 目录 `quiet-room-production-evidence/20261001-84c0d3724a24/`；最终原回读位于任务 Git 元数据 `quiet-room-readback/20260930T201355391Z-84c0d3724a24-success.json`。前后对照与自动验收证据另存本机 `/Users/zhouding/ss-worktrees/audits/prototype-wechat-fix-20261001/`。独立文档工作树不含部署配置，只对账发布、状态与同一需求记录；文档提交不改变线上应用 SHA，不再次部署。
- 真实微信 WebView／物理 iPhone、原生键盘／工具栏／验证器、密码派生真机性能与动效手感、五人首次使用理解及独立安全审计未验证。生产回读和桌面模拟不替代这些证据；既有运维与高安全声明门禁保留。活动开发树与本轮文档收尾树按清理规则核验，未达到条件的资源保留。

## 体验优化 F01–F15 已发布（2026-09-30 23:40）

- 用户在发布接续会话明确授权精确提交 `a0bc5e6ff835d81aa9386a05b12c55c320ab04d4`，版本 `2026.09.30.5`；来源对话串 `01a0f068-edd8-7d43-ae02-7f8e0f489662`。[集成 PR #243](https://github.com/zdaiwmm/shui-IM/pull/243) 的源 head `53f7bf10a39836708980dbf23e6d7af34a27a4ae` 已合并；精确[主线完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/36729686445)及同次 verify 全部成功。此前 CI 安装依赖作业取消后仅续跑受影响作业一次，最终结果由该运行回执核对。
- 上线范围为已确认的 F01–F15，包括共同恢复、聊天入口与提示、消息信息、部分备份说明、表情与收藏、设备名称、后台布局、动效及新空间密码兜底；逐项实现、产品取舍及本地 790 项测试／50 个浏览器入口证据见[需求记录](docs/requirements/2026-09-30-experience-optimization/README.md)。该记录的“生产未授权／未发布”为旧阶段，由本次精确授权及回读更新，不改写历史确认。
- 固定入口取得 `DEPLOY_VERIFIED`，外层精确回执核对成功；实际切换一次。前一生产为 `e16328b34f03da47770de132d41f2f4c8a49f8f9`。批次 `20260930T153249Z`，发布目录 `/opt/quiet-room/git-releases/20260930T153249Z-a0bc5e6ff835`，已校验冷备份 `data-20260930T153249Z-a0bc5e6ff835.tar.gz`。构建46秒、冷备份55秒、启动32秒、服务器总计141秒，固定入口总计180510毫秒。切换前容量可用4534022144字节、占用88.65%，发布门禁通过；此值不是发布后容量。未修改 root helper 或清理受保护数据。
- 初次及启动等待期内独立回读均因备份探针 `starting` 未通过，应用已 healthy、维护门已解除；等待既有五分钟探针后仅重跑只读回读。最终 `READBACK_OK` 于 `2026-09-30T15:40:10.680Z` 完成，2934毫秒：精确 SHA、镜像、HTTPS／数据库／存储、公开与容器产物、新 WebSocket 一致。应用与备份均 healthy；TURN 运行且探针 none。镜像 `sha256:ca10fb9f107a2a86c0a2e285252889fb8feb746727a8b69caa09e4319e5fb30e`；管理员及通话启用，维护门不存在。
- 精确回执、初次失败和最终脱敏回读已另存本机持久目录 `/Users/zhouding/ss-worktrees/.delivery-evidence/20260930-a0bc5e6ff835/`；原最终回读位于任务 Git 元数据 `quiet-room-readback/20260930T154007745Z-a0bc5e6ff835-success.json`。独立文档树不含部署配置，仅对账发布记录与状态页，文档提交不改变线上应用 SHA、不再次部署。
- 发布前专项开发方安全自审及42项相关测试／双端密码流程通过，覆盖内未确认验证绕过；不能替代外部独立密码学或应用安全审计。真机键盘／系统验证／工具栏／动效手感、首次使用理解测试、密码派生真机性能及整个进程内存确定擦除仍未验证，既有运维与高安全声明门禁保留。
- 资源收尾：开发树 `experience-optimization-20260930` 有活动进程及忽略的依赖／构建产物；集成树 `experience-optimization-integration-20260930` 承载本批接续与回读证据，未核实所有使用者退出；文档树承载当前收尾。三者保留，不删除其他任务资源。

## 系统工具与发送区误锁修复已发布（2026-09-30 21:38）

- 用户在本会话确认精确提交 `e16328b34f03da47770de132d41f2f4c8a49f8f9`，版本 `2026.09.30.4`。[修复PR #240](https://github.com/zdaiwmm/shui-IM/pull/240)与[版本PR #242](https://github.com/zdaiwmm/shui-IM/pull/242)均已合并。版本候选 `a319b97bd4452096ee7b75afb7e02c99c94d1c10` 完整本地门禁通过：787项单元/集成、49个浏览器入口，565454毫秒；合并树与该候选相同。精确[PR完整CI](https://github.com/zdaiwmm/shui-IM/actions/runs/36718181330)及[主线完整CI](https://github.com/zdaiwmm/shui-IM/actions/runs/36719268893)全部通过。系统工具交接与发送区边界沿用D-048，外观不变，无原型。
- 最初两次入口在CI证据读取阶段分别遇到GitHub HTTP 504、502，尚未调用服务器切换；原版本独立回读通过。用户要求解决后，接口恢复，重新核验同一精确提交最新CI与同次verify成功，沿用原授权续跑固定入口，未改源码、认证或发布门槛。此为临时外部服务恢复，不宣称已永久消除GitHub故障。
- 固定入口取得并核对精确 `DEPLOY_VERIFIED`，实际生产切换仅一次。批次 `20260930T133038Z`，发布目录 `/opt/quiet-room/git-releases/20260930T133038Z-e16328b34f03`，冷备份 `data-20260930T133038Z-e16328b34f03.tar.gz` 已校验；镜像构建45秒、冷备份56秒、启动31秒、服务器总计141秒，入口总计179293毫秒。既有容量及维护门检查通过，没有安装或修改root helper，没有另行删除受保护数据或备份。
- 首次独立回读时应用healthy、维护门不存在，备份探针仍starting；按既有五分钟启动周期等待实际变为healthy后，仅续跑只读回读。最终 `READBACK_OK` 于 `2026-09-30T13:38:33.592Z` 完成，2867毫秒：精确SHA、维护门、HTTPS/数据库/存储、公开与容器产物、新WebSocket全部一致。应用与备份均healthy，TURN运行且探针none；两容器镜像均为 `sha256:9171d7b30981ab998f60896435add660eb6cc0baa9f03a6ccb48b5e30503a4e5`。脱敏回读为任务Git元数据 `quiet-room-readback/20260930T133830725Z-e16328b34f03-success.json`；精确回执、回读及摘要另存公共Git目录 `quiet-room-production-evidence/20260930-e16328b34f03/`。前述失败记录另存同目录父级的 `20260930-e16328b34f03-blocked/`，不能据此认为当前仍未上线。
- iPhone/iOS27/Safari真实系统工具、原生全屏、系统缩略图与真实双端TURN弱网仍未验证。此次回读不重新验证Mac长期备份、异地保护或整站恢复能力；既有运维缺口保留。本次独立文档对账不再次部署，以下均为历史发布记录。

## 架构资源优化与Mac备份已发布（2026-09-30 18:10）

- 用户明确确认精确提交 `f775ff985aab69f1118b0ef1ae5462ebea966471`，版本 `2026.09.30.3`。[PR #238](https://github.com/zdaiwmm/shui-IM/pull/238) 已合并，包含此前架构PR #235；合并树 `5e76c2a5c96466d2ce81fb068e67c73b075e7206` 与最终head `88f5021313ad1176585d5442134ca068f4a26bab` 完全一致。本地构建／787项单元与集成18.037秒通过，精确[PR完整CI](https://github.com/zdaiwmm/shui-IM/actions/runs/36697233908)及[主线完整CI](https://github.com/zdaiwmm/shui-IM/actions/runs/36698050871)首轮全部通过。
- 固定入口取得并核对精确 `DEPLOY_VERIFIED`，本次仅调用一次生产切换。批次 `20260930T095353Z`，发布目录 `/opt/quiet-room/git-releases/20260930T095353Z-f775ff985aab`，已校验冷备份 `data-20260930T095353Z-f775ff985aab.tar.gz`。镜像构建451秒（运行依赖下载较慢）、冷备份59秒、容器启动31秒、服务器总计548秒，入口总计593797毫秒。切换前第二次容量门禁可用 `5018333184` 字节、占用87.44%，4GiB门禁通过；没有降低门槛或另行删除业务数据／受保护备份。
- 独立 `READBACK_OK` 于 `2026-09-30T10:10:05.448Z` 起执行，总计6797毫秒：精确SHA、维护门不存在、HTTPS／数据库／存储、公开与容器产物和WebSocket一致。应用和备份均healthy，TURN运行且健康探针为none；应用／备份镜像均为 `sha256:2a566d66d3dd1cc5b66252fc777694a0d5a55ff8c95536311563f9a9860f9cf2`。原始脱敏证据位于任务Git元数据 `quiet-room-readback/20260930T101005448Z-f775ff985aab-success.json`；精确发布回执位于隔离发布副本 `.git/quiet-room-verified-sha`。两者与Mac校验／恢复回执另存公共Git目录 `quiet-room-production-evidence/20260930-f775ff985aab/`，避免工作树清理丢失证据。
- 用户另行明确批准root固定无参数备份入口、仅调用该入口的sudo规则及持久Mac模式／384MiB临时盘；安装时持发布锁、保留旧root私有环境文件，不重启旧应用。独立安装回读确认脚本摘要、root0755、环境root0600及sudoers有效。Mac用户级LaunchAgent已启用，每5分钟检查、距最新成功快照12小时再拉取、一小时截止；私有运行器不依赖任务worktree。现场确认 `mac-pull`、512MiB内存与384MiB tmpfs，成功回执后Docker周期健康探针实际变为healthy。
- Mac首次真实在线快照于 `2026-09-30T10:04:30.179Z` 创建，大小 `923477294` 字节，`2026-09-30T10:07:01.617Z` 独立校验／服务器回执完成；存于用户目录 `quiet-room-backups/production/continuous/`。既有发布前恢复点保留。再次启动定时任务退出0且快照创建时间不变，验证新鲜快照跳过重复拉取；首轮周期退出0。长期12小时周期与跨睡眠补跑尚未实测，不能声称已经积累三天恢复点。
- 真实快照恢复到Mac私有隔离目录，独立验证数据库及全部密文附件，通过仅127.0.0.1临时服务健康检查后关闭。数据恢复／复验2620毫秒，至服务健康2643毫秒；回执 `recovery-drills/20260930-f775ff985aab.receipt.json`。没有解密真实消息或更改生产；此时间不是重建生产基础设施、TLS、凭据及设备恢复的完整RTO。合成两端／密码学回归以CI分别取证。
- 当前Mac内置盘开启FileVault、容量准入通过；不是独立物理盘或不可变异地存储。Mac睡眠／退出登录／断网中断拉取，36小时快照过期会不健康。外部告警送达、长期周期、异地不可变保护、整站灾难恢复、iPhone真机／真实双端TURN弱网仍未验证；原架构A04保留部分通过状态。逐项见[Mac清单](docs/requirements/2026-09-30-mac-production-backup/README.md)和[架构清单](docs/requirements/2026-09-30-architecture-resource-optimization/README.md)。本次独立文档对账不再次部署；以下为历史发布记录。

## H5 遮蔽 V2 已发布（2026-09-30）

- [PR #234](https://github.com/zdaiwmm/shui-IM/pull/234) 已合并为 `e2102c92685d0ce49d0a663f9fdeb0d088aee490`，版本 `2026.09.30.1`；准备后的 [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/36679287902) 和该精确提交的 [main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/36679854092) 均通过。用户在当前会话明确确认该完整 SHA 的生产发布；同一目标无需重复确认。
- 清理可再下载的系统包缓存后，构建前容量可用 `4359532544` 字节，镜像构建成功；构建后第二次容量门禁可用 `4148113408` 字节，低于 `4294967296` 字节的 4 GiB 门槛，差 `146853888` 字节（约 140.05 MiB），返回 `DISK_HEADROOM_LOW`。首次固定入口在关闭业务流量前停止，总耗时 86735 毫秒；未切换应用、未生成本次冷备份、未取得 `DEPLOY_VERIFIED`，未绕过容量门禁或盲目重试。
- 归档迁移校验及授权清理恢复容量后，对同一 SHA 续跑固定入口，取得精确 `DEPLOY_VERIFIED`。批次 `20260930T072634Z`，发布目录 `/opt/quiet-room/git-releases/20260930T072634Z-e2102c92685d`，冷备份 `data-20260930T072634Z-e2102c92685d.tar.gz` 已校验；切换前容量可用 `5734694912` 字节，服务器发布 96 秒，固定入口总耗时 135632 毫秒。精确成功回执位于隔离副本 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-roibid/.git/quiet-room-verified-sha`。
- 独立生产 `READBACK_OK` 于 `2026-09-30T07:28:40.553Z` 完成：线上 SHA 为 `e2102c92685d0ce49d0a663f9fdeb0d088aee490`，应用与备份镜像均为 `sha256:3d188a45acdd2b6ede766edfee7d8a287d1f25aeb058dbbcda9c35ff1c71a048`，HTTPS／数据库／存储、公开与容器产物和新 WebSocket 一致。应用健康，备份与 TURN 运行且无健康探针，维护标记不存在。脱敏证据位于任务 Git 元数据目录 `quiet-room-readback/20260930T072837762Z-e2102c92685d-success.json`；发布后容量可用 `5695500288` 字节（约 5.30 GiB）、使用率 85.74%，发布容量预检通过。下列阻塞与审阅为本次首次尝试的过程记录，不能据此认为当前仍未发布。
- 旧版 `824dcba1ea9cdb59dca41ac87b7fbe537ed15705` 于 `2026-09-30T06:55:46.806Z` 独立回读取得 `READBACK_OK`：HTTPS／数据库／存储、公开与容器产物和新 WebSocket 一致；应用健康，备份与 TURN 运行，维护标记不存在。脱敏证据位于任务 Git 元数据目录 `quiet-room-readback/20260930T065543743Z-824dcba1ea9c-success.json`。发布失败日志 `/private/tmp/h5-privacy-v2-publish.log` 不能视为成功回执。
- 用户选择“先审阅其他历史资源”；本轮仅核对资源元数据、成功登记、归属和保护条件，审阅时未删除历史资源。审阅结果如下，容量为当时测量值，不保证实际回收量。

| 资源 | 审阅结果 | 处理边界 |
| --- | --- | --- |
| 普通旧目录 | 已登记且干净的 `df2e0c265c1d` 工作树约 11.1 MiB；旧上传目录约 0.63 MiB；无清单备份临时目录约 3.7 MiB | 合计不足补齐缺口；另有脏工作树和未登记旧版本，保留 |
| 日志、系统临时目录 | 未压缩轮转日志约 15 MiB；系统临时目录合计不足 0.1 MiB；journal 总占用约 112 MiB，含活动日志 | 小项叠加仍不足；journal 总量不等于可清理量，保留证据 |
| 历史镜像 | 构建前旧镜像均属当前、两版成功回退或失败切换保留；新目标构建产物保留待发布 | 标签大小含共享层，不能当作净回收量；不执行在线 builder prune |
| 特殊 catalog 归档 | 两份 9 月 8 日归档合计约 265.7 MiB | 当时保留；2026-10-08 已按顶部记录完成校验迁移、事件关闭与确切服务器副本释放 |
| 失败切换配对归档 | `data-20260922T065859Z-9cf595c9f670.tar.gz` 与 `failed-cutover-20260922T065859Z-9cf595c9f670.tar.gz` 各 `799539803` 字节，合计约 1.49 GiB | 迁移前不以大小判断内容；后续 SHA-256 校验一致，本机分别保留，完成事件关闭后已按授权释放服务器副本 |
| 最近三份冷备份、有效连续备份 | 属于现行恢复保留范围 | 保留 |

- 用户选择迁移归档，并要求指定安全位置。已采用本机仓库外独立目录 `/Users/zhouding/quiet-room-archives/2026-09-22-failed-cutover-9cf595c9f670/`；已核实 FileVault 开启及本机空间充足，目录权限 `0700`、文件权限 `0600`、逐份 gzip 完整性及源／目标 SHA-256 校验。用户明确确认该目录及校验后清理；两份归档均经源／目标 SHA-256 与 gzip 完整性检查，随后独立重读本机文件复验。恢复归属、历史缺失模块修复与健康回读证据已记录；持发布锁再次核对源文件及最新三份冷备份后，移除两份确切服务器副本，实际释放 `1599074304` 字节。迁移回执 `migration-receipt.json` 保存在上述本机目录，服务器关闭记录为 `/var/lib/quiet-room-deploy/closed-incidents/20260922T065859Z-9cf595c9f670.json`。
- 本次仅完成历史事件的异机保留与关闭，不等于持续异地备份链路。迁移后容量预检可用 `5746950144` 字节且 issues 为空；约 1.49 GiB 回收不证明满足连续备份的 8 GiB／低于 80% 准入条件，日常备份链路仍需另行恢复。规则依据见 [OPERATIONS.md 容量治理](OPERATIONS.md#capacity-governance)。
- 实体 iPhone 的系统工具内部操作、原生全屏与动态切后台／系统缩略图仍未验证，见[逐项验收](docs/requirements/2026-09-30-h5-privacy-v2/README.md#验收逐项记录)。独立文档对账不改变发布目标或再次部署；活动开发树及本轮对账树保留用于当前会话和证据对账，不清理其他任务资源。

## iPhone 原生键盘栏与媒体列表误锁修复已发布（2026-09-29 22:20）

- 用户确认精确 main 提交 `824dcba1ea9cdb59dca41ac87b7fbe537ed15705`、版本 `2026.09.29.2` 的生产发布，并授权必要容量清理。[修复 PR #230](https://github.com/zdaiwmm/shui-IM/pull/230) 与[发布元数据 PR #231](https://github.com/zdaiwmm/shui-IM/pull/231) 已合并；精确 main [完整 CI 36575565908](https://github.com/zdaiwmm/shui-IM/actions/runs/36575565908) 通过。范围见[需求记录](docs/requirements/2026-09-29-mobile-focus-lock/README.md)。
- 首次发布在镜像构建后的第二次容量预检以 `DISK_HEADROOM_LOW` 停止，未切换流量，旧版独立回读通过。随后核对成功发布登记与 Git 状态，正常移除三处无改动且不属当前／两版回退的旧发布工作树；持备份锁核对并移除四处 9 月 22 日遗留、没有验证清单和软链接的未完成备份临时目录。保留有效连续备份、失败切换快照、特殊归档、脏工作树、当前与回退镜像；未运行 Docker builder prune。再次发布前预检可用 `4431540224` 字节，构建后切换门禁可用 `4419444736` 字节，均通过 4 GiB 门槛。
- 固定入口取得精确回执 `DEPLOY_VERIFIED`：批次 `20260929T141826Z`，发布目录 `/opt/quiet-room/git-releases/20260929T141826Z-824dcba1ea9c`，已校验冷备份 `data-20260929T141826Z-824dcba1ea9c.tar.gz`。前一生产为 `8e7dab9eb0c1d659894728e66b8c3d184809b183`；服务器切换 92 秒，固定入口总耗时 133540 毫秒。
- 独立 `READBACK_OK` 于 `2026-09-29T14:20:17.945Z` 完成：线上提交、镜像 `sha256:654941db81736de587271794ac391e3f50170dfef04510a7277986ba8b2d7bcf`、HTTPS／数据库／存储、公开与容器产物及新 WebSocket 一致；应用健康，备份与 TURN 容器运行，维护标记不存在。脱敏证据位于 Git 元数据目录 `quiet-room-readback/20260929T142014696Z-824dcba1ea9c-success.json`；发布隔离副本精确回执位于 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-Op2LBS/.git/quiet-room-verified-sha`。
- 发布后容量可用 `4395470848` 字节（约 4.09 GiB）、使用率 89.00%；监控仍报 `DISK_HIGH`、`LOCAL_BACKUP_STALE_OR_MISSING`、`OFFSITE_BACKUP_STALE_OR_MISSING`。最新正式连续备份仍为 9 月 22 日；已校验的本次发布冷备份不等于日常连续／异地备份恢复。按现行备份脚本的 8 GiB 且低于 80% 占用准入条件，当前容量无法恢复新一轮连续备份；需单独处理容量与备份链路。修复版实体 iPhone 键盘栏、表情和保险箱长列表尚未复测。此文档对账不再次部署应用。

## 聊天手感与媒体显示副本已发布（2026-09-29 14:15）

- 用户确认将 [PR #228](https://github.com/zdaiwmm/shui-IM/pull/228) 合并后的精确 main 提交 `8e7dab9eb0c1d659894728e66b8c3d184809b183` 发布生产，版本 `2026.09.29.1`。新增语音拖动阻尼、输入框与发送按钮布局、爱心反馈、GIF／贴图尺寸和时间位置，以及图片、GIF、贴图和短视频的本机压缩显示副本；下载与导出仍使用原件。PR 修复提交 `cff808d294244d9d16c4ecf99b57e185d262e8d1` 修复两项浏览器断言；本地构建和 740 项单元／集成、两项失败浏览器脚本通过，PR CI 与精确 main [完整 CI 36525237029](https://github.com/zdaiwmm/shui-IM/actions/runs/36525237029) 全部通过。
- 首次发布在构建后第二次容量预检以 `DISK_HEADROOM_LOW` 停止，尚未阻断流量或切换；旧版 `888a10085a54b169c9541610cd32bdd7e6870a82` 的独立回读通过。定向容量清理返回失败，回查仅确认未受保护镜像标签已移除、受保护快照未变，不能声称整轮清理成功。四份已轮转的旧系统日志经 gzip 压缩并校验后，预检恢复通过；未运行 Docker 构建缓存清理或删除业务数据、连续备份和受保护冷快照。
- 同一 SHA 再次通过固定入口发布，核对精确回执并取得 `DEPLOY_VERIFIED`。批次 `20260929T061336Z`，发布目录 `/opt/quiet-room/git-releases/20260929T061336Z-8e7dab9eb0c1`，冷备份 `data-20260929T061336Z-8e7dab9eb0c1.tar.gz` 已校验；服务器切换 95 秒，固定入口总耗时 174238 毫秒。前一生产为 `888a10085a54b169c9541610cd32bdd7e6870a82`。
- 独立 `READBACK_OK` 于 `2026-09-29T06:15:32.947Z` 完成：线上提交、镜像 `sha256:a044b8daf391e0b89f33eea5f3b1725840d2f059337f898d29b68cd601b692b4`、HTTPS／数据库／存储、公开与容器产物及新 WebSocket 一致。应用运行且健康；备份与 TURN 运行但无健康探针，维护标记不存在。发布后容量预检可用 `4302610432` 字节（约 4.01 GiB）、使用率 89.23%，仅略高于 4 GiB 门槛，后续发布余量紧张。
- 脱敏回读证据位于独立 Git 元数据目录 `quiet-room-readback/20260929T061528395Z-8e7dab9eb0c1-success.json`；固定入口精确回执位于 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-4SHuAa/.git/quiet-room-verified-sha`。真实 iPhone／iOS 27／Safari 的手势、键盘和媒体体验尚未验收；此文档对账不再次部署应用。

## PC 交互适配已发布（2026-09-29 06:35）

- 用户确认生产发布，并在容量阻塞后明确授权清理和继续完成发布；固定应用 SHA `888a10085a54b169c9541610cd32bdd7e6870a82`，版本 `2026.09.28.9`。[PR #226](https://github.com/zdaiwmm/shui-IM/pull/226) 已合并，精确 main [完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/36462960183) 全部通过；94 文件 / 738 项单元、48 项浏览器入口及通话专项通过。需求范围见 [PC 适配记录](docs/requirements/2026-09-28-desktop-ui/README.md)。
- 首次在只读 CI 查询阶段停止，同一核验器随后通过；之后在构建后的容量门禁停止，均未切换。SSH 访问恢复后确认获批 8 个旧镜像已不存在；既有定时保留任务执行过但最终报错，不能认定整轮成功。保留失败切换恢复点、当前与回滚版本，清理 DNF 可再下载缓存后恢复容量；未手工删除备份或执行 Docker 构建缓存清理。
- 固定入口核对精确回执并取得 `DEPLOY_VERIFIED`；批次 `20260928T223250Z`，发布目录 `/opt/quiet-room/git-releases/20260928T223250Z-888a10085a54`，冷备份 `data-20260928T223250Z-888a10085a54.tar.gz` 已校验。服务器发布 93 秒，固定入口总耗时 113737ms。前一生产为 `df2e0c265c1d74a862b3d8e32e6a119f14a3ef96`。
- 独立回读于 `2026-09-28T22:35:00.427Z` 完成 `READBACK_OK`：提交、镜像、HTTPS／数据库／存储、公开与容器产物及新 WebSocket 一致，维护标记不存在。应用 healthy；备份与 TURN 运行但无健康探针。发布后容量复查可用 `4371894272` 字节（约 4.07 GiB）、使用率 89.06%，4 GiB 门禁通过，余量仍紧。
- 脱敏回读证据 `quiet-room-readback/20260928T223457422Z-888a10085a54-success.json` 位于实施工作树独立 Git 元数据目录，副本保存在公共 Git 目录 `quiet-room-deliveries`；固定入口回执位于 `/private/var/folders/nb/srcr2n5d2l58l5nq123qb8xm0000gn/T/quiet-room-publish-MUOrvy/.git/quiet-room-verified-sha`。真实 iPhone／iOS 27／Safari、Windows 触屏及系统验证仍未验收。独立文档分支只对账，不再次部署。

## 录屏语音交互与聊天细节已发布（2026-09-29 00:49）

- 用户在 [PR #224](https://github.com/zdaiwmm/shui-IM/pull/224) 合并交付后明确“确认并发布生产”，批准应用提交 `df2e0c265c1d74a862b3d8e32e6a119f14a3ef96`，版本 `2026.09.28.8`。精确 main [完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/36452865169) 首次全部通过；合并树与本地已验证候选一致。
- 已上线行内长按录音、左滑取消、上滑锁定、暂停试听与继续录制；同步修复加号／语音／发送布局、占位对齐、可靠分类 GIF 再缩至上一版 60%、不同本机凭据的待建立空间删除、底部返回页转场、顶部爱心闪动与局部电流，以及在线样式选择即生效。边界见[需求 V2](docs/requirements/2026-09-28-voice-composer-refinement/README.md)。
- 最终候选 `49396a118f0e969c6f9a98ebfddb1b00d01428cb` 的本地 `check:full` 通过：构建、738 项单元／集成、47/47 浏览器专项。PR CI 在通话连接超时后，同一提交仅重跑失败分组一次通过；精确 main CI 未重跑。真实 iPhone／iOS 27 的键盘、权限、音频路由和动画手感尚未验收。
- 固定入口取得 `DEPLOY_VERIFIED` 并核对精确 SHA 回执；发布批次 `20260928T164711Z`，目录 `/opt/quiet-room/git-releases/20260928T164711Z-df2e0c265c1d`，冷备份 `data-20260928T164711Z-df2e0c265c1d.tar.gz` 已校验。切换前第二次容量检查通过：可用 4316536832 字节、使用率 89.19%；这是切换前读数，不代表发布后余量。服务器发布 135 秒；固定入口含等待 CI 总耗时 356342ms。前一生产为 `afbaa885e938f3063b9336952739778dd8025c37`。
- 独立 `READBACK_OK` 于 `2026-09-28T16:49:58.470Z` 完成，耗时 3002ms。线上 SHA、镜像 `sha256:5bb2691242c5247c074af78e5670956297152ddd709225408d903c6a9ae7af90`、HTTPS／数据库／存储、公开与容器产物及新 WebSocket 一致。应用运行且健康；备份和 TURN 运行但无健康探针；维护标记不存在，管理员与通话开关均为 1。
- 脱敏证据位于 `/private/tmp/quiet-room-voice-ui/.git/quiet-room-readback/20260928T164955467Z-df2e0c265c1d-success.json`；精确入口回执位于 `/private/var/folders/nb/srcr2n5d2l58l5nq123qb8xm0000gn/T/quiet-room-publish-1cwL14/.git/quiet-room-verified-sha`。独立文档克隆 `codex/voice-release-record` 未复制部署配置，仅对账发布、状态和同一需求记录；文档合并不再次部署。

## 动效欠项补齐已发布（2026-09-28 21:11）

- 用户确认发布精确 main 提交 `afbaa885e938f3063b9336952739778dd8025c37`，版本 `2026.09.28.7`；[PR #221](https://github.com/zdaiwmm/shui-IM/pull/221) 已合并，精确 main [完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/36425750038) 首次运行全部通过，合并树与已验证候选一致。
- 已上线消息位移节奏与删除收拢、回复协同、导航速度接续、邀请释放判断、图片来源展开返回、阅读器搜索／目录、控件短点、语音／通话／恢复阶段反馈，以及设备原位刷新和过期响应防护。M01–M22 的改动、保留理由和边界见[逐项清单](docs/requirements/2026-09-28-motion-system/coverage.md)。隐私移除、授权、持久化、媒体释放与真实进度不等待动效。
- 产品候选本地 738 项单元／集成、47/47 浏览器通过；独立同 SHA 原生通话、CallView 与20个合成弱网场景、桌面 WebKit 专项通过。PR 最终 CI 首次在冻结／恢复后的再次呼出断言超时，原样本地复现通过；未修改产品或断言，失败 CI 单次重跑通过（run `36424670526` attempt 2），根因未确认。
- 固定入口取得 `DEPLOY_VERIFIED`，外层核对精确回执成功；批次 `20260928T130905Z`，目录 `/opt/quiet-room/git-releases/20260928T130905Z-afbaa885e938`。切换前冷备份 `data-20260928T130905Z-afbaa885e938.tar.gz` 已校验。切换前容量预检通过，可用 4544483328 字节，使用率 88.62%；此为切换前读数。服务器部署 138 秒，固定入口总耗时 176868ms。
- 独立 `READBACK_OK` 于 `2026-09-28T13:11:33.079Z` 完成，耗时 2845ms；精确 SHA、镜像 `sha256:8ea58d93874187d64b2a362a1fd402bc6be9f5aabf599229a125e0aa6e461319`、HTTPS／数据库／存储、公开与容器产物及新 WebSocket 一致。应用运行且健康；备份与 TURN 运行但无健康探针；维护标记不存在，管理员和通话开关均为 1。
- 脱敏证据 `/Users/zhouding/ss/.git/worktrees/ss10/quiet-room-readback/20260928T131130232Z-afbaa885e938-success.json`；精确入口回执 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-WPbO3N/.git/quiet-room-verified-sha`。必要脱敏证据另存公共 Git 目录 `quiet-room-deliveries/motion-completion-release/`。
- USB 无可用 iPhone：真实中文键盘、连续手势、系统弹层返回、原生视频全屏与 Safari 原生栏／安全区仍受阻待验证，不能认定 22 类体验全部完成。发布及线上健康不代替真机验收。
- 对账使用不含部署配置的独立文档树，仅更新发布、状态和同一需求记录，不再次发布。独立验证树已归档；开发树保留本会话、依赖及证据；对账树在文档 PR 合并后可归档。下方均为此前发布快照。

## 空间移除与恢复交互已发布（2026-09-28 20:19）

- 用户在五项修复交付后明确“合并并发布生产”。[PR #220](https://github.com/zdaiwmm/shui-IM/pull/220) 已合并；本批固定应用 SHA `8d340c8edb3a1de5466ebafa0df860621d2778cc`，版本 `2026.09.28.6`。精确 main [完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/36420221479) 通过，合并树与已验证候选一致。
- 已上线持本人目录写能力移除旧待建立条目、说明布局修复、恢复计数右对齐与关闭取消、设置返回保留抽屉、恢复码说明页空间调整。目录移除不销毁服务端空间；目录写能力仍是前提。方案及权限边界见[需求记录](docs/requirements/2026-09-28-space-recovery-fixes/README.md)。本地构建、735 项单元／集成、分段 46/46 浏览器及 WebKit 专项通过；iPhone 真机未验收。
- 固定入口取得 `DEPLOY_VERIFIED`，外层精确回执核对成功；批次 `20260928T121626Z`，发布目录 `/opt/quiet-room/git-releases/20260928T121626Z-8d340c8edb3a`。冷备份 `data-20260928T121626Z-8d340c8edb3a.tar.gz` 已校验；切换前容量检查通过，可用 4758732800 字节、使用率 88.09%，并非发布后余量。服务器发布 139 秒。前一生产 SHA 为 `3e67f3a1a0bb66034430f6f3c8b194ac9123254a`。
- 独立 `READBACK_OK` 于 `2026-09-28T12:19:27.951Z` 通过，耗时 3481ms：精确提交、镜像、HTTPS／数据库／存储、公开与容器产物、新 WebSocket 一致。应用健康；备份与 TURN 运行但无健康探针；维护标记不存在，管理员与通话开启。镜像 `sha256:daf60450501aebae4344e40943652701d182db19f3d8820748185b41e8f26253`。
- 脱敏证据 `/Users/zhouding/ss/.git/worktrees/space-recovery-fixes/quiet-room-readback/20260928T121924469Z-8d340c8edb3a-success.json`；精确回执 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-Sv4saA/.git/quiet-room-verified-sha`。独立文档工作树未复制部署配置；文档对账不再次部署。开发树承载当前会话及回读证据、文档树承载本轮对账，均保留。

## 全站动效 V2 已发布（2026-09-28 19:09）

- 用户在完整实施交付后明确“发布生产”，随后更新 IP 白名单并要求重试。固定发布目标为 `3e67f3a1a0bb66034430f6f3c8b194ac9123254a`，版本 `2026.09.28.5`；[PR #217](https://github.com/zdaiwmm/shui-IM/pull/217) 已合并，精确 main [完整 CI 36410952833](https://github.com/zdaiwmm/shui-IM/actions/runs/36410952833) 通过。预检读取前一生产为 `6736d3818aadfb152ae8a8c4ec0f50c5a88ac598`。此前 SSH 超时均发生在只读预检，未执行切换；连接恢复后仅执行一次正式发布。
- 已上线完整方案 M01–M22：共享曲线与阻尼回位、导航／弹层／查看器中断接续、消息布局协同、控件及语音／通话状态反馈、网页根背景与安全区匹配。实施和刻意保留的边界见[覆盖清单](docs/requirements/2026-09-28-motion-system/coverage.md)。需求记录中的“生产未授权／未发布”为当时阶段，由本节更新；不补造旧原型确认或真机通过。
- 本地冻结产品候选 `6f94156` 通过构建、734 项单元／集成及 46/46 浏览器脚本，WebKit 动效与生命周期、20 个通话弱网场景另通过。后续 `d4374d5` 仅补测试失败诊断与验证文档，受影响回归及 PR CI 通过；合并产品源码与冻结候选相同。真实 iPhone 键盘、Safari 系统栏、手势质感与真实双端媒体未验收；网页不能保证原生 Safari 工具栏透明。
- 固定入口取得 `DEPLOY_VERIFIED`，外层核对精确回执成功；批次 `20260928T110629Z`，发布目录 `/opt/quiet-room/git-releases/20260928T110629Z-3e67f3a1a0bb`。冷备份 `data-20260928T110629Z-3e67f3a1a0bb.tar.gz` 已校验；切换前容量检查通过，可用 4974055424 字节、使用率 87.55%，并非发布后余量。服务器发布 136 秒，固定入口总耗时 191307ms。
- 独立 `READBACK_OK` 于 `2026-09-28T11:09:02.704Z` 完成，耗时 3135ms。精确 SHA、镜像 `sha256:e9841b21ca5b41b99991b4f849cbcae85dfebe2557bcf3a35220a23697724d88`、HTTPS／数据库／存储、公开与容器产物及新 WebSocket 一致。应用运行且健康，备份与 TURN 运行但无健康探针；维护标记不存在，管理员与通话开启。
- 脱敏证据 `/Users/zhouding/ss/.git/worktrees/motion-prototype-20260928/quiet-room-readback/20260928T110859567Z-3e67f3a1a0bb-success.json`；精确回执 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-uwAbRu/.git/quiet-room-verified-sha`。独立文档工作树未复制部署配置；文档对账不改变线上应用 SHA、不再次部署。
- 资源保留：`motion-prototype-20260928`／`codex/motion-prototype-20260928` 承载本会话、原型和独立回读证据；`motion-release-record`／`codex/motion-release-record` 承载本轮对账。发布隔离副本保留回执；不清理其他任务或服务器备份。以下均为历史发布快照。

## Emoji 与表情面板已发布（2026-09-28 18:11）

- 用户确认本次精确 SHA `6736d3818aadfb152ae8a8c4ec0f50c5a88ac598`，版本 `2026.09.28.4`。表情功能 [PR #215](https://github.com/zdaiwmm/shui-IM/pull/215) 与通话测试同步修复 [PR #216](https://github.com/zdaiwmm/shui-IM/pull/216) 均已合并。发布前线上为 `e8b9c5309944355bd1c22ad508f81370593cdbb1`。
- 新增完整 Unicode Emoji 分类与本地中文搜索、草稿插入；面板约六成屏高、紧凑 Tab；GIF 七列、可靠分类的新 GIF 聊天宽高为旧尺寸 60%，贴纸五列及原尺寸保持。旧消息与旧设备兼容边界见[需求记录](docs/requirements/2026-09-28-emoji-picker/README.md)。
- 表情候选干净工作树通过构建、732 项单元／集成、45/45 浏览器；WebKit 表情与媒体专项通过。通话测试修复另通过精确候选构建、732 项单元及 20 场景完整通话专项。修复的是测试重叠采样被跳过的竞态，保留原断言，未改正式通话实现。PR #216 CI 首次完整通过；精确主线 [CI 36406612791](https://github.com/zdaiwmm/shui-IM/actions/runs/36406612791) 全部通过，通话专项首次通过，独立的上传提醒超时保留日志并仅重跑失败分片一次后通过。
- 固定入口取得并核对 `DEPLOY_VERIFIED` 及精确成功回执。批次 `20260928T100838Z`，发布目录 `/opt/quiet-room/git-releases/20260928T100838Z-6736d3818aad`，冷备份 `data-20260928T100838Z-6736d3818aad.tar.gz` 已校验。切换前容量门禁通过，可用 5187244032 字节、使用率 87.01%；此值不是发布后容量。服务器发布 139 秒，入口总耗时 213180ms。
- 独立 `READBACK_OK` 于 `2026-09-28T10:11:32.788Z` 完成，耗时 3147ms。线上 SHA、镜像 `sha256:15982c7bf421b97b4d433e655c2997aa916efd1895683a222be9092af897ea20`、HTTPS／数据库／存储、公开与容器产物以及新 WebSocket 均一致。应用健康，备份和 TURN 运行但无健康探针；维护标记不存在，管理员与通话开启。
- 脱敏证据 `/Users/zhouding/ss/.git/worktrees/emoji-picker/quiet-room-readback/20260928T101129640Z-6736d3818aad-success.json`；入口回执 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-Lx34ok/.git/quiet-room-verified-sha`。
- iPhone 真机及真实 TURN 弱网未验收。对账在无部署配置的独立文档树 `codex/emoji-release-record` 完成，不再次部署。开发树承载当前会话、依赖和回读证据，文档树承载本轮对账，均保留待后续清理；不清理其他任务及服务器资源。下方为历史发布记录。

## 备份与恢复双入口已发布（2026-09-28 17:13）

- 用户在已交付 [PR #213](https://github.com/zdaiwmm/shui-IM/pull/213) 及精确合并提交后明确“发布”，本次目标为 `e8b9c5309944355bd1c22ad508f81370593cdbb1`，版本 `2026.09.28.3`。发布前生产为 `a428df932afbf3e7f277b906535555171501abf4`。本地 92 文件 / 729 项单元与分段 45/45 浏览器通过；精确 main [CI 36400466603](https://github.com/zdaiwmm/shui-IM/actions/runs/36400466603) attempt 1 全部通过。PR CI 曾有未改动表情用例失败，保留原失败并仅重跑失败分片一次后通过，main 全量未再复现。
- 上线本地／云端备份恢复双入口、自动加密备份开关和半屏隐私确认、静默备份、下载直接系统通行密钥验证、选文件后恢复码校验，以及本人授权的跨设备恢复。身份恢复材料独立维护，旧来源缺少授权时仍须补码，不改变普通新设备无旧历史的边界。详见[需求记录](docs/requirements/2026-09-28-backup-recovery/README.md)。
- 首次只读预检因任务树未配置部署目标退出；复用本机既有配置后通过，未更改配置。固定入口取得并核对 `DEPLOY_VERIFIED` 与精确回执；批次 `20260928T091035Z`，发布目录 `/opt/quiet-room/git-releases/20260928T091035Z-e8b9c5309944`，冷备份 `data-20260928T091035Z-e8b9c5309944.tar.gz` 已校验。切换前可用 5428510720 字节、使用率 86.41%，容量预检通过；不是发布后容量。服务器发布 139 秒，入口总耗时 197470ms。
- 独立 `READBACK_OK` 于 `2026-09-28T09:13:49.879Z` 完成，耗时 2933ms。精确 SHA、镜像 `sha256:db7cecaaa77f416c2c81da8f50824dec83e47f74a4dae996ba8081ee31a1d59d`、HTTPS／数据库／存储、公开与容器产物及新 WebSocket 一致。应用运行且健康，备份与 TURN 运行但无健康探针；维护标记不存在，管理员与通话开启。
- 脱敏证据 `/Users/zhouding/ss/.git/worktrees/backup-recovery-prototype/quiet-room-readback/20260928T091346945Z-e8b9c5309944-success.json`；入口精确回执 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-0f53PN/.git/quiet-room-verified-sha`。
- iPhone / iOS Safari 系统验证与选择器未真机验收。对账在不含部署配置的独立文档树 `codex/backup-release-record` 完成，不再次发布。开发树承载活动原型服务、依赖及回读证据，文档树用于本轮对账，均保留；不清理其他任务或服务器资源。下方为历史发布记录。

## 聊天连续性 V1 已发布（2026-09-28 15:00）

- 用户在本会话明确“合并并发布生产”，随后要求“继续”；[PR #211](https://github.com/zdaiwmm/shui-IM/pull/211) 已合并。精确线上应用 SHA `a428df932afbf3e7f277b906535555171501abf4`，版本 `2026.09.28.2`，与发布候选 `56f9a5f7311a88b04f2482b619e9b299fb9a2700` 文件树一致。聊天实现 `ebb771b` 的完整本地门禁通过（724 项单元／集成、44/44 浏览器）；发布元数据另通过构建及 17 项发布测试。候选 PR CI [36388186770](https://github.com/zdaiwmm/shui-IM/actions/runs/36388186770)、精确 main CI [36388668442](https://github.com/zdaiwmm/shui-IM/actions/runs/36388668442) 完整通过。
- 上线内容为历史聚焦保位、键盘打开时滚动、草稿版本与连续发送动效、引用返回／来源删除回退、本页新消息提示及表情位置恢复。菜单与媒体原有占位／重试逻辑保留；其他开放 PR 未纳入。发布前生产为 `4aae55b30f924540760dc80f77b2d232abb9a00e`。
- 固定入口取得并核对 `DEPLOY_VERIFIED` 与精确成功回执。批次 `20260928T065754Z`，发布目录 `/opt/quiet-room/git-releases/20260928T065754Z-a428df932afb`，冷备份 `data-20260928T065754Z-a428df932afb.tar.gz` 已校验。切换前容量预检通过，可用 5690998784 字节、使用率 85.75%；不是发布后容量。服务器发布 143 秒。
- 独立 `READBACK_OK` 于 `2026-09-28T07:00:41.624Z` 完成，耗时 2868ms；精确提交、镜像 `sha256:be00a8253cc1dcd03ee5855af910af2539e4faa42ae2215cd94a96feb46e440e`、HTTPS／数据库／存储、公开与容器产物、新 WebSocket 一致。应用健康，备份与 TURN 运行但无健康探针；维护标记不存在，管理员与通话开启。
- 脱敏证据 `/Users/zhouding/ss/.git/worktrees/chat-interaction-continuity/quiet-room-readback/20260928T070038755Z-a428df932afb-success.json`；发布入口回执 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-rbSCyj/.git/quiet-room-verified-sha`。
- 无可用 USB iPhone，原生键盘、浏览器栏与合成层尚未真机验收；自动化与线上健康回读不等于真机无闪烁。详见[需求记录](docs/requirements/2026-09-28-chat-continuity/README.md)。对账在不含部署配置的独立文档工作树进行，不再次发布。开发树含活动原型服务、依赖与回读证据，文档树用于本轮对账，均保留，不清理其他任务资源。

## iPhone 输入、空间与备份修复已发布（2026-09-28 14:06）

- 用户在四项修复交付后明确“发布生产”，批准精确提交 `4aae55b30f924540760dc80f77b2d232abb9a00e`，版本 `2026.09.28.1`；[PR #209](https://github.com/zdaiwmm/shui-IM/pull/209) 已合并。精确 main CI [36378582482 attempt 2](https://github.com/zdaiwmm/shui-IM/actions/runs/36378582482/attempts/2) 完整成功；首次通话浏览器用例超时，检查失败日志后仅重跑失败任务，未改代码或断言。PR CI、本地 724 项单元／集成、43/43 浏览器及 WebKit 备份专项均通过。
- 发布前只读核验实际生产为 `933586ec81810f264d6f1249b967ab6b6388b30f`，已高于下方历史文档记录。本次增量为输入框高度测量、原生占位提示、本人设备待建立空间管理授权及目录同步、备份读取竞态和错误分类；沿用已有生产配置。
- 首次入口在本地配置预检退出，未接触生产；引用本机既有配置后，固定入口取得并核对 `DEPLOY_VERIFIED`。批次 `20260928T060415Z`，发布目录 `/opt/quiet-room/git-releases/20260928T060415Z-4aae55b30f92`，冷备份 `data-20260928T060415Z-4aae55b30f92.tar.gz` 已校验。切换前可用 5947326464 字节、使用率 85.11%，容量预检通过；该值不是发布后容量。服务器部署 139 秒，固定入口总耗时 201242ms。
- 独立 `READBACK_OK` 于 `2026-09-28T06:06:45.694Z` 完成，耗时 3227ms；精确提交、镜像 `sha256:812d48d8bff5708dbd98b46f88192802a981fceb3341d63b09b62afd5bd928db`、HTTPS／数据库／存储、公开与容器产物及新 WebSocket 均核对通过。应用健康；备份与 TURN 容器运行但无健康探针；维护标记不存在，管理员和通话开关均为 1。运行状态不代替真实通话媒体验收。
- 脱敏证据 `/Users/zhouding/ss/.git/worktrees/iphone-composer-space-backup/quiet-room-readback/20260928T060642466Z-4aae55b30f92-success.json`；精确发布回执位于 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-VxfTYD/.git/quiet-room-verified-sha`。
- 原线上第 4 项已由 iPhone 真机复现；修复版尚未真机验收。旧待建立空间需原设备更新并验证一次以自动补齐管理授权。需求记录中的候选／未发布为当时阶段，以本节为后续发布事实；详见[需求记录](docs/requirements/2026-09-28-iphone-composer-space-backup/README.md)。
- 对账在不含部署配置的独立工作树进行，仅修改发布与状态文档，不再次部署。开发树保留活动会话、依赖和独立回读证据；文档树仍承载本轮对账，发布隔离副本保留精确回执，不清理其他任务资源。

## 备份与空间同步已发布（2026-09-24 11:49）

- 用户在本任务修复交付后要求发布生产；固定发布目标为 `15c40a6d8c1c00e99699442f8ad61c8edfde1d08`，版本 `2026.09.24.1`，对应 [PR #206](https://github.com/zdaiwmm/shui-IM/pull/206)。精确 main 完整 CI [35951685969](https://github.com/zdaiwmm/shui-IM/actions/runs/35951685969) 通过。预检读取的前一生产 SHA 为 `ce50265df16be500cc6c2649dd3e96095390c455`。
- 已上线：WebKit 临时文件存储不可用时的有界密文备份输出、待对方加入空间的原子删除与加密目录删除标记、本人在线已解锁设备的列表刷新及离线重连同步。浏览器认可不单独授予空间删除权限；此同步不代表远程销毁历史备份。
- 固定入口取得并核对 `DEPLOY_VERIFIED`；批次 `20260924T034624Z`，发布目录 `/opt/quiet-room/git-releases/20260924T034624Z-15c40a6d8c1c`。切换前冷备份 `data-20260924T034624Z-15c40a6d8c1c.tar.gz` 已校验；切换前容量预检通过，可用 6757474304 字节，使用率 83.08%。此为切换前读数，不是发布后剩余空间。
- 独立 `READBACK_OK` 于 `2026-09-24T03:49:10.665Z` 完成，耗时 2947ms。精确线上 SHA、镜像 `sha256:7a2623c0b698bf8b0025ae778961890259bf05b9673e7d27377fc4c3152c97bc`、HTTPS／数据库／存储、公开与容器产物、公开 WebSocket 均通过。应用运行且健康；备份容器运行，无健康探针；维护标记不存在，管理员开启，通话关闭，TURN 不存在。
- 脱敏回读证据：`/Users/zhouding/ss/.git/worktrees/backup-space-sync-20260924/quiet-room-readback/20260924T034907717Z-15c40a6d8c1c-success.json`。固定发布副本的精确回执位于 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-KbzKHp/.git/quiet-room-verified-sha`。
- Chromium／WebKit 自动备份下载与多设备删除同步回归已通过；iPhone / iOS 27 / Safari 真机仍未验证。下方记录均为历史发布；此次对账只更新文档，不再次发布。当前开发树承载活动会话、依赖与证据，文档树承载本轮对账，保留并按固定清理入口核验。

## 发布余量门禁 4 GiB 已发布（2026-09-23 07:16）

- 用户确认先合并发布磁盘可用门禁降至 4 GiB，再发布该精确提交，再做安全腾空间。[PR #201](https://github.com/zdaiwmm/shui-IM/pull/201) 已合并；线上应用 SHA `3a9b6eb0a59cdb6740bfbd14cb0e5069a1db1cb3`（与 GitHub `main` 一致）。精确 main 完整 CI [35757370350](https://github.com/zdaiwmm/shui-IM/actions/runs/35757370350) 通过。前一生产 SHA `bc026e399df3e23418c343d53d024c43e48c1565`。
- 本提交仅调整发布预检可用下限为 `max(4 GiB, 2×最大冷归档 + 2 GiB)`；持续备份准入仍为 8 GiB。应用内 `release.json` 仍为 `2026.09.22.3`（ops 门禁变更，未新增用户可见版本说明），文档对账不触发第二次部署。
- 切换前使用率 80.45%（`DISK_HIGH`）。安全清理约释放 570 MiB（journal vacuum 约 168 MiB、已轮转旧 messages/kern 日志约 186 MiB、一层悬空镜像层）；之后约 79.0%／可用约 7.9 GiB。官方 `quiet-room-capacity` 清理几乎未释放空间。受保护备份与失败切换归档未删；未做 docker builder prune。
- 固定入口核对 `DEPLOY_VERIFIED`（`sha=3a9b6eb0a59cdb6740bfbd14cb0e5069a1db1cb3`，`url=https://ai.shui.click`）；批次 `20260922T231448Z`，发布目录 `/opt/quiet-room/git-releases/20260922T231448Z-3a9b6eb0a59c`。
- 独立 `READBACK_OK` 于 `2026-09-22T23:16:20.209Z`，耗时 2950ms；镜像 `sha256:abeeeede502111674efcd90df76a9bb2e0b267682191bef35c84624de055a1f1`，容器 `quiet-room-app:3a9b6eb0a59cdb6740bfbd14cb0e5069a1db1cb3` 健康；HTTPS／数据库／存储、公开与容器产物、公开 WebSocket 通过。备份容器运行且健康探针为 `none`；维护标记不存在，管理员开启，通话关闭，TURN 不存在。证据：`/Users/achilles/Documents/Codex/shui-IM/.git/quiet-room-readback/20260922T231617258Z-3a9b6eb0a59c-success.json`。
- iPhone / WeChat 未验证。本次知识库对账不再次部署、不改磁盘门禁、不删服务器数据。

## 通行密钥命名与管理已发布（2026-09-22 22:14）

- 用户在看到完整提交后确认发布 `bc026e399df3e23418c343d53d024c43e48c1565`，版本 `2026.09.22.3`；产品 [PR #198](https://github.com/zdaiwmm/shui-IM/pull/198) 已合并，精确 main 完整 CI [35737486184](https://github.com/zdaiwmm/shui-IM/actions/runs/35737486184) 通过。
- 已上线：首次通行密钥可读命名、设置入口直接系统验证、同页改名弹窗与保存时独立验证、首页创建优先和现存空间接入入口、接入等待重选；密钥设置完成自动创建空间，已解锁空间继续复用原密钥。凭据、加密材料、两层授权和新设备历史边界不变。
- 固定入口取得并核对 `DEPLOY_VERIFIED`；批次 `20260922T141158Z`，发布目录 `/opt/quiet-room/git-releases/20260922T141158Z-bc026e399df3`，冷备份 `data-20260922T141158Z-bc026e399df3.tar.gz` 已校验。入口总耗时 179350ms。
- 独立 `READBACK_OK` 于 `2026-09-22T14:14:30.371Z` 完成，耗时 3051ms，证据 `quiet-room-readback/20260922T141427319Z-bc026e399df3-success.json`。精确提交、HTTPS／数据库／存储、公开与容器产物、公开 WebSocket 均核对通过；镜像 `sha256:5592fa2f1328db7e690f8f637c06d7bbe2f24447acdd1ee00b711bc6c3a86004`。应用健康，备份容器运行且无健康探针；维护标记不存在，管理员开启，通话关闭，TURN 不存在。
- 构建前与切换前容量预检通过；切换前可用 9005809664 字节、使用率 77.46%。发布后只读复查可用 8207511552 字节（约 7.64 GiB）、使用率 79.45%、可用内存约 1.32 GiB，因低于 8 GiB 返回 `DISK_HEADROOM_LOW`，下一次发布需先处理余量。本次独立服务回读通过，不因后续容量门禁重新部署或回滚；持续备份与受保护数据未手工清理。既有异地备份、外部通知与独立审计缺口保留。
- 独立 iPhone 实验已由用户确认系统名称实际变更；正式 UI 的 iPhone 键盘与原生验证流程仍未完成真机验收，发布确认时已披露，不把自动回归记作真机通过。开发树承载当前会话与独立回读证据，文档树仍在执行对账，两者保留。知识库提交不再次部署。当前生产已由上方 4 GiB 门禁发布接替。

## 容量治理发布与独立回读（2026-09-22 19:32）

- 精确应用提交 `52c582c646f1b3c760337dcf6f58a17927b2a92c` 已获用户确认；PR [#196](https://github.com/zdaiwmm/shui-IM/pull/196)，main 完整 CI [35721010459](https://github.com/zdaiwmm/shui-IM/actions/runs/35721010459) 通过，本地最终 85 文件／693 项测试通过。
- 固定发布入口 `DEPLOY_VERIFIED`；批次 `20260922T112930Z`，冷备份 `data-20260922T112930Z-52c582c646f1.tar.gz` 已校验；镜像 `sha256:bd2f7a1c201710c081cc7ed22aad7fcb581e311b328f2462638acca7f4d4a0d9`。独立 `READBACK_OK` 证据 `quiet-room-readback/20260922T113221167Z-52c582c646f1-success.json`，2740ms，HTTPS／公开与容器产物／WebSocket 均通过。
- 主机容量工具与发布 helper 按受控校验安装，原配置保存在 `/etc/quiet-room/pre-capacity-5da2d3f`。三个定时器启用；两个生产容器已确认 `json-file max-size=10m,max-file=3`。发布后可用约 9.6 GiB，实际使用率 74.4%，可用内存约 1.36 GiB。
- 当前保留：发布前快照最新 3 份并额外保护失败事件关联快照；当前及两个成功旧版本、全部容器引用、失败事件镜像受保护；连续备份与业务数据不进入自动清理。每 5 分钟本机检查、每日定向保留、每小时 Nginx 轮转、journal 300 MiB／7 天。外部通知未接通。
- 在线 builder prune 在此次小内存主机导致服务失联，已取消自动缓存清理；正常重启后恢复。不得再次将带过滤条件的 prune 视为低资源操作，不直接删除 Docker 层目录。
- 持续备份检查暴露历史附件索引缺失。用户另行确认后，保留完整冷快照硬链接、修复前数据库副本与原字段，只补齐一个附件的两条分块索引及大小计数，未改写附件文件。回滚目录 `/opt/quiet-room/backups/maintenance/attachment-index-20260922T113830Z`；持续备份 `quiet-room-2026-09-22T11-38-32-625Z` 已生成并校验通过。生成备份及修复副本后可用约 8.6 GiB（使用率 76.9%）；本机告警为容量偏高及异地复制缺失。未配置外部通知，不宣称已有异地灾备。
- 下方“未启用”策略是本轮实施前历史记录；当前事实以上述记录及容量治理需求为准。本次文档对账不再次发布应用。

## 多浏览器接入已发布与容量恢复（2026-09-22 18:24）

- 用户确认发布精确提交 `2b724dc721d4c4b810e0d506b172a60c52d14dff`，版本 `2026.09.22.2`；PR [#192](https://github.com/zdaiwmm/shui-IM/pull/192) 的两层授权功能和 PR [#194](https://github.com/zdaiwmm/shui-IM/pull/194) 的运行镜像依赖修复均已上线。通行密钥后由在线旧端认可新浏览器，再按空间申请对方批准；申请十分钟有效、同排入口可重开、到期清理提示。新设备无加入前历史，原设备继续可用。
- 精确 main CI [35699744004](https://github.com/zdaiwmm/shui-IM/actions/runs/35699744004) 完整通过；修复候选本地 687 项单元测试和 40/40 浏览器脚本通过。固定发布入口取得并核对 `DEPLOY_VERIFIED`；批次 `20260922T102241Z`，发布目录 `/opt/quiet-room/git-releases/20260922T102241Z-2b724dc721d4`，校验后的冷备份 `/opt/quiet-room/backups/predeploy/data-20260922T102241Z-2b724dc721d4.tar.gz`。镜像构建 19 秒，冷备份 49 秒，服务器部署 109 秒，入口总耗时 186918ms。
- 独立 `READBACK_OK` 证据 `quiet-room-readback/20260922T102451927Z-2b724dc721d4-success.json`，总耗时 3457ms；精确线上提交、镜像 `sha256:755e743acc7469677dd4433ada25d517bb7e1b22ef612e3d3b59515be08622aa`、公开产物、HTTPS 数据库/存储健康、新 WebSocket 均核对通过。应用健康，备份容器运行。真机 Safari/WebView、真实推送和独立安全审计仍未验证。
- 发布前已依用户逐项确认删除旧 saas 代码、PM2 应用、两个容器、独立数据库卷和专属镜像；删除 12 份旧 `data-*.tar.gz`，共 6,967,308,703 字节，清理时保留最新 3 份。连续备份、失败切换快照和当前数据均保留。恢复经服务器正常重启完成；Docker 单独重启未取得完成回执。曾有全量 Docker 统计期间的严重守护进程内存压力，后续停止全量扫描。
- 清理后发布前根分区可用约 8.2 GiB；本次发布后可用约 7.3 GiB、使用率 81%，内存可用 1394 MiB。新发布又产生一份冷备份；自动保留配置未修改，不能将手动保留 3 份记为已启用自动策略。
- 增长来源包括约 9.8 GiB 的原发布快照、累积历史镜像、约 2 GiB 日志和旧项目。实际在线备份配置为每 24 小时一次、14 份，容器启动也创建备份；应用日志为无轮转选项的 `json-file`。发布 helper 默认保留 14 份发布前快照和 5 个发布目录，不清理镜像/构建缓存。镜像共享层未作物理空间完整统计，不直接累加标称大小。
- 用户要求发布后输出保留策略；下方策略是待实施建议，本次未新增自动清理或监控，未调整生产 helper/Compose/系统日志配置。当前相关开发与发布工作树仍承载本会话证据，保留；本次文档对账不触发再次部署。

## 容量保留策略建议（2026-09-22，未启用）

| 对象 | 建议保留及触发规则 |
| --- | --- |
| 发布前快照 | 最新 3 份已校验快照，保护当前切换关联快照；预算 3 GiB，超额告警不强删最后恢复点 |
| 失败切换快照 | 未结案全部保留；结案、转存并校验后，本机保留 7 天，预算 1 GiB |
| 在线备份 | 异地备份和恢复验证完成后，本机保留最新 3 份（预算 3 GiB）；异地保留 14 个日、4 个周、3 个月恢复点。此前不缩减现有连续备份 |
| 应用镜像/发布目录 | 当前版本及最近 2 个成功版本，另保护容器引用、正在发布和未结案资源；按不可变 ID 定向清理 |
| 构建缓存 | 最近 7 天、目标上限 2 GiB，低负载与发布互斥清理 |
| 日志 | journal 300 MiB/7 天；容器每文件 10 MiB、3 份；Web 日志每天轮转、最多 7 份、20 MiB 触发提前轮转，日志合计目标 1 GiB |
| 业务数据 | 不进入磁盘自动清理；增长超过预算时迁移或扩容 |

- 目标磁盘使用率不高于 70%；75% 告警，80% 或可用不足 4 GiB 时阻止新的发布构建，90% 紧急处置。还须按新备份、构建峰值、失败归档与 2 GiB 应急余量计算单次发布空间；4 GiB 不是足够空间的保证。当前 81% 已超过建议门禁，应在下次发布前处理。
- 每 5 分钟轻量监控分区/inode/可用内存/备份新鲜度，避免全量 Docker 空间扫描；可用内存低于 400 MiB 持续 5 分钟告警，暂停额外构建。发布与独立回读成功后、每日低负载窗口定向清理，保护规则与容量目标冲突时先告警/迁移/扩容。
- 连续备份超过 36 小时或异地复制超过 24 小时未成功时告警；每月隔离恢复演练。在线备份数量不等于覆盖天数；异地备份须独立权限、版本化和删除保护。
- 先确认策略，再分步实施监控/发布门禁、轮转和定向保留；在线备份缩减必须满足异地前提。验收包括连续发布、失败保护、低容量拒绝、轮转实效、备份失败保留旧快照与发布互斥。当前没有承诺 40 GiB 可容纳无限业务增长。
- [Docker 官方说明](https://docs.docker.com/engine/logging/configure/)确认默认 json-file 无自动轮转；已有容器须重建才应用新日志选项。

## 多浏览器接入首次发布失败并回滚（2026-09-22）

- 用户确认发布主线精确提交 `9cf595c9f670cd8faebcbb87d16ad2c5ed2deded`（PR #192，包含此前已发布的 #191）；精确 main CI 35695610152 通过。固定入口构建镜像并校验切换前冷备份后，新应用容器无法通过健康检查。发布器验证失败切换归档，恢复原备份并返回 `ROLLBACK_OK`、`RELEASE_BLOCKED`，未取得 `DEPLOY_VERIFIED`。
- 失败源于 Docker 运行阶段未复制新服务端模块 `src/lib/browser-access-proof.mjs`。回滚后只读检查显示应用与备份容器运行、应用健康、维护标记不存在，服务器应用 SHA 和镜像为上一批 `013617cc81f96b79a8450543ea4c42471173a190`。独立回读在公开大文件下载时连接中断，故完整 `READBACK_OK` 尚未取得；脱敏失败证据 `quiet-room-readback/20260922T070551404Z-013617cc81f9-failure.json` 和二次回读 `quiet-room-readback/20260922T071402110Z-013617cc81f9-failure.json`。容器直接下载 CSS 完整，公开入口中断；服务器根分区已满（40 GB、可用 0），发布前备份约 9.8 GB。未删除任何备份或镜像，公开资源可用性仍待恢复和回读。
- 修复在独立工作树补齐运行镜像文件并增加回归检查。新的精确主线 SHA 需再次获得用户生产发布确认；本段仅记录失败和回滚，不触发部署。

## 空间抽屉预览与密钥复用已发布（2026-09-22 14:14）

- 用户确认合并并发布生产。PR [#191](https://github.com/zdaiwmm/shui-IM/pull/191) 已合并，线上应用 SHA `013617cc81f96b79a8450543ea4c42471173a190`，版本 `2026.09.22.1`。产品提交 `5f74da7da4187a3322e180be93fa3045a8ae13d8` 与发布提交文件树一致。
- 空间列表预览改为本机已解密的最新可见消息，包含未读；已解锁时，创建空间和切换同一设备密钥的空间不再额外验证通行密钥。列表标题改为“其他空间”，日间描边对齐夜间，右上角爱心按视觉重心对齐按钮。
- PR CI [35693124006](https://github.com/zdaiwmm/shui-IM/actions/runs/35693124006) 与精确 main CI [35693450384](https://github.com/zdaiwmm/shui-IM/actions/runs/35693450384) 全部通过。产品提交前本地 `npm run check` 通过 81 个文件／665 项，`tests/spaces.e2e.mjs` 通过。
- 固定入口取得 `DEPLOY_OK`、`DEPLOY_VERIFIED` 并核对精确回执。批次 `20260922T061216Z`，发布目录 `/opt/quiet-room/git-releases/20260922T061216Z-013617cc81f9`，切换前冷备份 `/opt/quiet-room/backups/predeploy/data-20260922T061216Z-013617cc81f9.tar.gz` 已校验。镜像构建 46 秒，冷备份 53 秒，服务器部署 139 秒，固定入口总耗时 366417ms，其中等待 main CI 170836ms。
- 独立 `READBACK_OK` 于 `2026-09-22T06:14:58.888Z` 核对线上 SHA、镜像 `sha256:1108c9cd33e723437316cf802f3992367fcdef060ec30c83cf10df19f3791f84`、HTTPS／数据库／存储、公开产物及新建 WebSocket 一致。应用运行且健康，备份容器运行但无健康探针，维护标记不存在；管理员开启，通话关闭，TURN 不存在。脱敏证据 `quiet-room-readback/20260922T061455724Z-013617cc81f9-success.json`，回读耗时 3163ms。
- iPhone / iOS 27 / Safari 真机尚未验证。本次对账不触发再次部署。

## 多私密空间与抽屉精修已发布（2026-09-22 02:21）

- 用户确认集成、合并并发布；PR [#188](https://github.com/zdaiwmm/shui-IM/pull/188) 的多空间能力及 PR [#189](https://github.com/zdaiwmm/shui-IM/pull/189) 的 S6 交互已随精确提交 `5cc445d7be86847065f9d6713222fa09581ae38b` 上线，版本 `2026.09.21.3`。本次不包含跨浏览器便捷接入与加密恢复方案。
- 冻结候选 `36d6adeae75d8fa7706f378b828e2a860394838a` 与发布提交文件树一致；本地 `check:full` 通过 81 个测试文件／665 项和 39/39 浏览器脚本。精确 main CI [35637008372](https://github.com/zdaiwmm/shui-IM/actions/runs/35637008372) 全部通过。
- 固定入口取得 `DEPLOY_OK`、`DEPLOY_VERIFIED` 并核对精确回执；批次 `20260921T181833Z`，发布目录 `/opt/quiet-room/git-releases/20260921T181833Z-5cc445d7be86`，切换前冷备份 `/opt/quiet-room/backups/predeploy/data-20260921T181833Z-5cc445d7be86.tar.gz` 已校验。镜像构建 51 秒，服务器部署 145 秒，固定入口总耗时 174169ms。
- 独立 `READBACK_OK` 于 `2026-09-21T18:21:30.855Z` 核对线上 SHA、镜像 `sha256:34f448fcd932079da02e5f567d3071ca9b8241c4d0cd7dc752b5931e3ffe52c8`、HTTPS／数据库／存储、公开产物及新建 WebSocket 一致。应用运行且健康，备份容器运行但无健康探针，维护标记不存在；管理员开启，通话关闭，TURN 不存在。脱敏证据 `quiet-room-readback/20260921T182127730Z-5cc445d7be86-success.json`，回读耗时 3124ms。
- iPhone 15 Pro / iOS 27 / Safari 真机尚未验证；独立审计等既有高安全门槛未完成。发布后在不含部署配置的独立文档工作树对账；文档提交不改变线上应用 SHA，不再次部署。

## 入口页版式统一已发布（2026-09-20 21:08）

- 用户确认将当时远端 `main` 发布到生产；精确应用 SHA `b26b5c0953a223e6dee4895fa012cf3168979836`，版本 `2026.09.20.2`。产品来自 PR [#184](https://github.com/zdaiwmm/shui-IM/pull/184)，版本元数据 PR [#185](https://github.com/zdaiwmm/shui-IM/pull/185) 已合并。统一欢迎、访问密钥、邀请、备份与恢复等入口页的图标、标题、说明和底部操作区位置，短屏与长内容自动适配。
- 精确 main CI [35506242775](https://github.com/zdaiwmm/shui-IM/actions/runs/35506242775) 全部通过。固定入口返回 `DEPLOY_OK`、`DEPLOY_VERIFIED` 并核对精确成功回执。批次 `20260920T130426Z`；发布目录 `/opt/quiet-room/git-releases/20260920T130426Z-b26b5c0953a2`；切换前冷备份 `/opt/quiet-room/backups/predeploy/data-20260920T130426Z-b26b5c0953a2.tar.gz` 已校验。镜像构建约 120 秒，服务器部署总计约 212 秒。
- 独立只读回读于 `2026-09-20T13:08:08Z` 返回 `READBACK_OK`：线上 SHA、应用／备份镜像 `sha256:b331ac632e7e86a771e719c655361ff84b60343ae5532ba69fe0e8b6c87fadf7`、HTTPS `ok/database/storage`、公开产物与新建 WebSocket 全部一致；维护标记不存在。应用运行且健康，备份容器运行但无健康探针；管理员功能开启，通话关闭，TURN 容器不存在。证据 `quiet-room-readback/20260920T130805091Z-b26b5c0953a2-success.json`。
- 实体 iPhone / iOS 27 / Safari 与真实用户数据交互未在本次自动回读中验收；独立密码学／应用安全审计、异地不可变备份等高安全门槛仍未完成。本次对账为独立文档变更，不触发再次部署。

## 双人恢复、本地备份与保存入口已发布（2026-09-20 14:49）

- 用户确认发布精确提交 `72e85c2c4bce56293baf7b8cb20c9268e277966d`，版本 `2026.09.20.1`；双人共同恢复、本地加密历史备份、恢复码与邀请修复、保存／备份／恢复入口改版均已纳入。版本元数据由 PR [#182](https://github.com/zdaiwmm/shui-IM/pull/182) 合并，发布准备提交 `7e1104f74dbb155ce1d07d897df9b26c7815d016` 的本地 `npm run check` 通过 80 个测试文件、658 项测试。
- 精确 main CI [35494077066](https://github.com/zdaiwmm/shui-IM/actions/runs/35494077066) attempt 2 全部通过。首次 attempt 仅 `Browser regression group 2 shard 3/4` 的表情夹具报 `Installed pack original changed`；同一文件树的 PR CI、其他 main 分片及一次有界重试均通过，没有修改产品代码或绕过门禁。
- 固定入口返回 `DEPLOY_OK`、`DEPLOY_VERIFIED` 并核对精确成功回执。批次 `20260920T063516Z`；发布目录 `/opt/quiet-room/git-releases/20260920T063516Z-72e85c2c4bce`；切换前冷备份 `/opt/quiet-room/backups/predeploy/data-20260920T063516Z-72e85c2c4bce.tar.gz` 已校验。服务器镜像构建耗时约 715 秒，生产切换入口总计约 809 秒。
- 独立只读回读于 `2026-09-20T06:49:02Z` 返回 `READBACK_OK`：线上 SHA、应用／备份镜像 `sha256:a27be5926d321ad91dd366b5fa8f039024c4abca42aa4b2897fc82ad03a61deb`、HTTPS `ok/database/storage`、公开产物与新建 WebSocket 全部一致；维护标记不存在。应用运行且健康，备份容器运行但无健康探针；管理员功能开启，通话关闭，TURN 容器不存在。证据 `quiet-room-readback/20260920T064859734Z-72e85c2c4bce-success.json`。
- 实体 iPhone / iOS 27 / Safari、真实用户恢复材料与生产管理员逐项操作未在本次自动回读中验收；独立密码学／应用安全审计、异地不可变备份等高安全门槛仍未完成。本次对账为独立文档变更，不触发再次部署。

## 保险箱需求复验修复已发布（2026-09-15 10:18）

- 用户确认发布精确提交 `4ae9ff88c057b49edcee3d08f7f4f4f84e3f877a`，PR [#166](https://github.com/zdaiwmm/shui-IM/pull/166) 已合并，版本 `2026.09.15.2`。与验收候选 `0a99bf6f3e9abc7dc026bd59e721dcbeac10794d` 文件树完全一致；本地 `check:full` 通过（78 个测试文件、646 项测试、35/35 浏览器脚本，`clean=true`）。WebKit 文件/保险箱交互专项通过，精确 main CI [34920062374](https://github.com/zdaiwmm/shui-IM/actions/runs/34920062374) 的 12 项检查全部通过。
- 本批修复保险箱误用聊天删除投影，补齐旧媒体与恢复记录的独立密文副本；验证双向删除互不影响、双 tab 完整计数、骨架占位、系统式视频布局、照片/视频删除确认与旧备份分类统计。此前 `92d6ea2` 的部署记录不代表这些需求当时已验收。
- 固定入口返回 `DEPLOY_OK`、`DEPLOY_VERIFIED` 并核对精确成功回执。批次 `20260915T021606Z`；发布目录 `/opt/quiet-room/git-releases/20260915T021606Z-4ae9ff88c057`；切换前冷备份 `/opt/quiet-room/backups/predeploy/data-20260915T021606Z-4ae9ff88c057.tar.gz` 已校验。
- 独立回读于 `2026-09-15T02:18:53Z` 返回 `READBACK_OK`：线上 SHA、应用/备份镜像、HTTPS `ok/database/storage`、公开产物及新建 WebSocket 均通过；维护标记不存在。应用运行且健康，备份容器运行但无健康探针；管理员功能开启，通话关闭。证据：`quiet-room-readback/20260915T021850744Z-4ae9ff88c057-success.json`。
- 实体 iPhone / iOS 27 / Safari 尚未验收；生产回读不等于用户真实数据或真机交互验收。本次对账为独立文档变更，不触发再次部署，线上应用保持上述提交。

## 保险箱独立存储与媒体播放器已发布（2026-09-15）

- 用户要求完成聊天与保险箱数据分离、备份统计、保险箱媒体删除及视频播放器交互；PR [#163](https://github.com/zdaiwmm/shui-IM/pull/163) 合并后，补充版本元数据 PR [#164](https://github.com/zdaiwmm/shui-IM/pull/164) 已合并。
- 生产应用提交：`92d6ea26ecd5ef98fe59f3e87af038918f348e00`；版本：`2026.09.15.1`。精确 main CI [34912158997](https://github.com/zdaiwmm/shui-IM/actions/runs/34912158997) 的构建、645 项测试、浏览器回归、通话专项、凭据扫描、文档检查和生产依赖审计全部通过。
- 固定入口返回 `DEPLOY_OK` 与 `DEPLOY_VERIFIED`。发布目录：`/opt/quiet-room/git-releases/20260915T001741Z-92d6ea26ecd5`；切换前冷备份：`/opt/quiet-room/backups/predeploy/data-20260915T001741Z-92d6ea26ecd5.tar.gz`，已校验。
- 独立回读于 `2026-09-15T00:20:03Z` 返回 `READBACK_OK`：线上 SHA、应用与备份容器镜像、HTTPS `ok/database/storage`、公开构建产物及 WebSocket 全部匹配；维护标记不存在。应用容器运行且健康，备份容器运行但无健康探针，TURN 不存在。证据文件：`quiet-room-readback/20260915T002000196Z-92d6ea26ecd5-success.json`。
- 本批功能包括：聊天与保险箱媒体独立投影及互不联动删除、备份聊天/保险箱数量、进入保险箱立即展示两类数量、相册骨架加载、图片/视频详情删除确认、系统播放器式视频控件。实体 iPhone / iOS 27 / Safari 仍未验收。

## 媒体气泡状态一致性修复已发布（2026-09-14 23:56）

- 用户要求发布本次修复，PR [#161](https://github.com/zdaiwmm/shui-IM/pull/161) 已合并。线上应用 SHA `b85093e53623c6394d41e04946ad99a717e9126c`，版本 `2026.09.14.9`，与冻结候选 `1bbd52e6280fd98a5bd986085a08ecfe747ab95d` 文件树一致。精确 main CI [34864289446](https://github.com/zdaiwmm/shui-IM/actions/runs/34864289446) 通过；本地 `check:full` 通过（645 项测试、35/35 浏览器脚本，`clean=true`），最终 WebKit 媒体专项及长按截图核验通过。
- 上传、加载和完成状态共享原始尺寸与四角；长按预览保持内容尺寸，上传预览保留到正式缩略图就绪，角落状态平滑淡出。极窄媒体由消息行提供触摸空间；旧消息若既无尺寸清单又无已解码缓存，首次解码前仍无法精确占位。附件协议和能力门禁未变，旧 PR #117 未纳入。
- 固定入口取得 `DEPLOY_OK`、`DEPLOY_VERIFIED` 并核对精确成功回执。批次 `20260914T155348Z`，发布目录 `/opt/quiet-room/git-releases/20260914T155348Z-b85093e53623`，切换前冷备份 `/opt/quiet-room/backups/predeploy/data-20260914T155348Z-b85093e53623.tar.gz` 已校验。
- 独立 `READBACK_OK` 于 `2026-09-14T15:56:30Z` 确认线上 SHA、镜像、HTTPS／数据库／存储、公开产物及新建 WebSocket 均通过。应用运行且健康，备份容器运行但无健康探针，维护标记不存在。证据 `quiet-room-readback/20260914T155627150Z-b85093e53623-success.json`。
- 实体 iPhone / iOS 27 / Safari 仍未验收。本次对账不触发再次部署，后续文档 main 提交不代表线上应用 SHA 改变。

## 媒体上传气泡已发布（2026-09-14 22:52）

- 用户要求发布生产，PR [#159](https://github.com/zdaiwmm/shui-IM/pull/159) 已合并。线上应用 SHA `a4db1c2d3d52d6c528ee9b90c47d69a66e1a19fc`，版本 `2026.09.14.8`；与冻结候选 `241c029c6739836842484cc1f1a7a24ae10cc9cd` 文件树完全一致。精确 main CI [34857581222](https://github.com/zdaiwmm/shui-IM/actions/runs/34857581222) 通过；本地 `check:full` 通过（645 项测试、35/35 浏览器脚本，冻结证据 `clean=true`），Chromium／WebKit 媒体上传专项通过。
- 图片、相册、表情和视频提交后立即进入消息列表，在气泡右下角显示加载进度，失败时原位重试；关闭选择弹窗不取消已提交上传。图片、视频和自动隐藏表情默认使用模糊预览，普通表情保持可见；重试复用消息 ID、文件和隐藏策略，锁定时清理内存草稿。
- 固定发布入口取得 `DEPLOY_OK`、`DEPLOY_VERIFIED` 并核对精确成功回执。批次 `20260914T144959Z`，发布目录 `/opt/quiet-room/git-releases/20260914T144959Z-a4db1c2d3d52`，切换前冷备份 `/opt/quiet-room/backups/predeploy/data-20260914T144959Z-a4db1c2d3d52.tar.gz` 已校验。
- 独立 `READBACK_OK` 于 `2026-09-14T14:52:35Z` 核对线上 SHA、镜像、HTTPS／数据库／存储、公开产物和新建 WebSocket 全部通过。应用运行且健康，备份容器运行但无健康探针，维护标记不存在。证据 `quiet-room-readback/20260914T145232876Z-a4db1c2d3d52-success.json`。
- 实体 iPhone / iOS 27 / Safari 仍未验收；本次文档对账不触发再次部署。

## 恢复数量与本机回读核验已发布（2026-09-14 21:12）

- 用户明确要求将 PR [#157](https://github.com/zdaiwmm/shui-IM/pull/157) 合并并发布生产。验收提交 `872e951ae2fc335697dfe2d387f685bc17e5d25e` 合并为线上应用 SHA `6ce31baadf314e995e3dcea270f320149e4b8c59`，两者文件树完全一致；版本 `2026.09.14.7`。精确 main CI [34846426008](https://github.com/zdaiwmm/shui-IM/actions/runs/34846426008) 的 12 项检查全部通过。本地 `check:full` 通过（645 项测试、34/34 浏览器脚本，438 秒，冻结候选证据 `clean=true`），WebKit 恢复专项通过。
- 本批增加导入后的本机回读与备份摘要核验，缺失或冲突时保留任务并提示重试；分别展示备份总数、本机原有、本次补入、可见/隐藏数量和新增可见内容的原日期范围。沿用既有撤回、隐藏和权限规则，报告仅在本机内存中。合成回归证明：此前恢复成功后移除真实本机行，即使备份上传游标靠后，再次恢复仍重新比较并补回，不依赖“已恢复”标记。
- 固定入口返回 `DEPLOY_OK`、`DEPLOY_VERIFIED` 并核对精确成功回执；批次 `20260914T130352Z`，发布目录 `/opt/quiet-room/git-releases/20260914T130352Z-6ce31baadf31`，切换前冷备份 `/opt/quiet-room/backups/predeploy/data-20260914T130352Z-6ce31baadf31.tar.gz` 已校验。镜像构建耗时 389 秒，期间 SSH 握手和公开健康探测曾超时，恢复连接时主机 1 分钟负载约 37；不能仅凭该观察断言根因。同一次发布随后正常完成，没有重发、回滚或调整生产配置。
- 独立 `READBACK_OK` 于 `2026-09-14T13:12:22Z` 核对线上 SHA、镜像、HTTPS/数据库/存储、公开产物和新建 WebSocket 均通过。应用运行且健康，备份容器运行但无健康探针，维护标记不存在。证据 `quiet-room-readback/20260914T131219723Z-6ce31baadf31-success.json`。
- 用户报告同一码恢复完成后仅 40 条且未见新增的真实现场未验收，不能以合成测试或生产健康回读断言其记录已恢复。实体 iPhone / iOS 27 / Safari 仍未验证；本次对账不触发再次部署。

## 历史恢复批量读取与持久重试上线（2026-09-14 20:23）

- 用户明确要求将 PR [#155](https://github.com/zdaiwmm/shui-IM/pull/155) 合并并发布生产。修复提交 `21942b3534838a12be5400f0e1b9c95a81291524` 合并为线上应用 SHA `8f18cc19381a6878bd8fcc4cff732949c16aa632`，两者文件树一致；版本 `2026.09.14.6`。精确 main CI [34842403406](https://github.com/zdaiwmm/shui-IM/actions/runs/34842403406) 全部通过。本地构建、645 项测试与 34/34 浏览器脚本通过，Chrome／WebKit 另通过恢复专项。
- 修复合法表情被归档校验拒绝的问题；同归档每次最多读取 20 段／4 MiB，保留逐段认证；自动备份合并不足 100 条的短时增量。恢复核验比较本机差异，展示待恢复数量，应用删除投影后逐片提交。恢复任务和输入码仅保存在本机加密保险库，离页或锁定暂停后可以重试，完成或主动取消才清除；不进入云端检查点或恢复导出。输入弹窗移除粘贴与提示行，并适配短视口。
- 固定入口取得 `DEPLOY_OK`、`DEPLOY_VERIFIED` 并通过外层精确回执核验。批次 `20260914T122052Z`，发布目录 `/opt/quiet-room/git-releases/20260914T122052Z-8f18cc19381a`，切换前冷备份 `/opt/quiet-room/backups/predeploy/data-20260914T122052Z-8f18cc19381a.tar.gz` 已校验。
- 独立 `READBACK_OK` 于 `2026-09-14T12:23:21Z` 确认 SHA、镜像、HTTPS／数据库／存储、公开产物和新建 WebSocket 一致。应用运行且健康，备份容器运行但无健康探针，维护标记不存在。证据 `quiet-room-readback/20260914T122318543Z-8f18cc19381a-success.json`。
- 未验证实体 iPhone / iOS 27 / Safari 或用户真实恢复材料。旧码在换码后不能继续在线取件；旧归档仍需核验全部删除投影后才导入，不能承诺第一条下载完便显示；旧备份缺失的删除标记无法追溯。既有高安全发布门槛未因此完成。本次后续文档对账不触发再次发布。

## 统一历史恢复修复上线（2026-09-14 18:47）

- 用户明确要求将 PR [#153](https://github.com/zdaiwmm/shui-IM/pull/153) 合并并发布生产。修复提交 `cbcb50600dcc46a4c16f626b6299e0ef2bd017f2` 已正常合并为 `51bae9d15796b5cc232e9f63d8631625c2f6f752`，两者文件树一致；版本 `2026.09.14.5`。精确 main CI [34834359692](https://github.com/zdaiwmm/shui-IM/actions/runs/34834359692) 全部通过。
- 本批统一历史恢复入口，沿用项目视觉和弹窗动画，增加聚焦输入、粘贴和可收起再打开的真实进度；创建者一起恢复聊天和保险箱直传内容。请求增加超时反馈，修复恢复前 IndexedDB 清理异常，新备份保存保险箱删除投影并在恢复内容前应用。
- 首次固定入口仅在本地配置预检退出，未触碰生产；复用原项目已有配置后，固定入口返回 `DEPLOY_OK`、`DEPLOY_VERIFIED` 并通过外层精确回执核验。批次 `20260914T104533Z`，发布目录 `/opt/quiet-room/git-releases/20260914T104533Z-51bae9d15796`，已校验冷备份 `/opt/quiet-room/backups/predeploy/data-20260914T104533Z-51bae9d15796.tar.gz`。
- 独立回读于 `2026-09-14T10:47:59Z` 返回 `READBACK_OK`：线上 SHA、镜像、HTTPS 健康、数据库、存储、公开产物与新建 WebSocket 均通过。应用容器运行且健康；备份容器运行但无健康探针；维护标记不存在。证据 `quiet-room-readback/20260914T104756675Z-51bae9d15796-success.json`。
- 未进行实体 iPhone / iOS 27 / Safari 或真实用户恢复材料验收。旧备份未保存且本机已丢失的删除标记无法追溯；恢复计数不是原图下载数。既有独立审计等高安全门槛仍未完成。此后文档对账不触发再次发布。

## 历史恢复限流修复上线（2026-09-14 17:02）

- 用户确认的线上应用 SHA 为 `5c75678eab393ccd543f458729ccbb962faff715`，PR [#151](https://github.com/zdaiwmm/shui-IM/pull/151) 已合并，版本 `2026.09.14.4`。精确 main CI [34823276916](https://github.com/zdaiwmm/shui-IM/actions/runs/34823276916) 全部通过；相同文件树的本地 `check:full` 通过（78 个测试文件／642 项，浏览器 33/33）。
- 本次修复大量历史恢复触发 429 限流后中断：服务端返回等待时间，客户端可取消地等待后重试同一片段，超过预算才显示限流失败；已导入记录保留。恢复码验证、片段完整性验证与历史访问边界未改变。
- 固定入口返回 `DEPLOY_OK` 与 `DEPLOY_VERIFIED`，外层精确回执核验成功。批次 `20260914T090002Z`，发布目录 `/opt/quiet-room/git-releases/20260914T090002Z-5c75678eab39`，冷备份 `/opt/quiet-room/backups/predeploy/data-20260914T090002Z-5c75678eab39.tar.gz` 已校验。
- 独立回读于 `2026-09-14T09:02:48Z` 返回 `READBACK_OK`，线上 SHA、HTTPS、数据库、存储、公开产物和新建 WebSocket 均通过。应用容器运行且健康，备份容器运行但无健康探针，维护标记不存在。证据 `quiet-room-readback/20260914T090244818Z-5c75678eab39-success.json`。
- 未进行实体 iPhone / iOS 27 / Safari 验收，未读取用户真实恢复码或消息；生产健康回读不等于原始用户数据恢复验收。既有独立审计和异地备份等高安全门槛仍未完成。本次文档对账不触发再次发布。

## 文档对账批次生产发布（2026-09-14 16:15）

- 用户确认的精确生产 SHA 为 `90edf16b04944b2197f846cdf26613f441af49fe`，PR #149 已合并；完整 main CI [34819418850](https://github.com/zdaiwmm/shui-IM/actions/runs/34819418850) 通过。
- 固定入口返回 `DEPLOY_OK`、`DEPLOY_VERIFIED`，外层回执核验成功。批次 `20260914T081333Z`，发布目录 `/opt/quiet-room/git-releases/20260914T081333Z-90edf16b0494`，冷备份 `/opt/quiet-room/backups/predeploy/data-20260914T081333Z-90edf16b0494.tar.gz` 已校验。
- 独立回读 `READBACK_OK` 验证线上 SHA、容器、HTTPS 健康、数据库、存储、公开产物及公开 WebSocket。证据 `quiet-room-readback/20260914T081515040Z-90edf16b0494-success.json`。
- 本批只发布对账文档，无新增应用行为；应用版本仍为 `2026.09.14.3`，上一批版本元数据遗漏和真机验证缺口仍存在。本记录无需再次部署。

## 恢复授权修复生产回读（2026-09-14 15:43）

- PR #148 已合并；用户确认的线上应用提交为 `b9f15d759feaa37ef61e9d7dd336aa260d4c18d9`。精确 main CI [34816573786](https://github.com/zdaiwmm/shui-IM/actions/runs/34816573786) 在失败作业重跑后通过。
- 固定发布入口执行期间会话中断，未保留外层成功回执；未重发。独立回读 `READBACK_OK` 确认实际生产已切换至该 SHA，批次 `20260914T073955Z`，发布目录 `/opt/quiet-room/git-releases/20260914T073955Z-b9f15d759fea`。
- HTTPS、数据库、存储、容器及公开产物一致性和新建公开 WebSocket 均通过。证据：`quiet-room-readback/20260914T074301655Z-b9f15d759fea-success.json`。
- 本批新增恢复授权弹窗和恢复前本会话本地数据清理确认。已部署提交仍使用版本 ID `2026.09.14.3`，未更新用户可见版本说明，属于版本元数据遗漏；不能声称已打开客户端会收到新版本提示。真机验收与截图所示 MLS 绑定错误的原始现场复现仍缺少证据。
- 本记录只对账实际线上状态，不再次发布。

新版本发布前将上一版 `release.json` 的原始内容追加到 `release-history.json`，按发布顺序保留唯一 ID。
应用以已查看版本或旧客户端迁移基线合并后续说明，去重相同条目；仅停留遮蔽页不会推进已查看基线。
构建及容器均需包含该历史文件，未知旧基线展示仓库内可用历史，不编造更早记录。

<a id="release-20260914-0643"></a>

## 当前线上发布记录（2026-09-14 14:43）

- 用户确认发布精确 main 提交 `3e1f5cc4614cdbecf779361b25bdd62c554aa574`；PR #146 已合并，应用版本为 `2026.09.14.3`。精确 main CI [34813696088](https://github.com/zdaiwmm/shui-IM/actions/runs/34813696088) 全部通过。
- 固定发布入口返回 `DEPLOY_VERIFIED`；服务器批次为 `20260914T063849Z`，发布目录为 `/opt/quiet-room/git-releases/20260914T063849Z-3e1f5cc4614c`，切换前冷备份为 `/opt/quiet-room/backups/predeploy/data-20260914T063849Z-3e1f5cc4614c.tar.gz`，已完成校验。
- 独立只读回读于 `2026-09-14T06:41:35Z` 返回 `READBACK_OK`；线上 SHA、应用和备份容器、HTTPS 健康、数据库／存储、公开产物及公开 WebSocket 均匹配。证据保存在 `quiet-room-readback/20260914T064135274Z-3e1f5cc4614c-success.json`。
- 本次上线支持恢复历史内容时合并同一会话多个设备的有效 QR3 恢复码，聊天和保险箱归档自动去重，并在没有新增记录时显示明确原因。仍需每台设备的有效恢复码；服务端不保存恢复码或明文内容。实体 iPhone / iOS 27 / Safari、生产管理员逐项操作、OSS 异地备份、外部监控告警、独立密码学审计和高安全发布门槛仍未完成。

<a id="release-20260914-0431"></a>

## 当前线上发布记录（2026-09-14 12:31）

- 用户确认发布精确 main 提交 `c2bf8ee032df15e1a5b4b64ac6a649abfb4b7256`；修复代码 PR #142 与版本元数据 PR #143 已合并，应用版本为 `2026.09.14.2`。main CI [34805585974](https://github.com/zdaiwmm/shui-IM/actions/runs/34805585974) 首次浏览器通话用例超时，按失败日志仅重跑失败 job 后同一 attempt 全部通过。
- 固定入口返回 `DEPLOY_OK` 与 `DEPLOY_VERIFIED`；服务器批次为 `20260914T042821Z`，发布目录为 `/opt/quiet-room/git-releases/20260914T042821Z-c2bf8ee`，切换前冷备份为 `/opt/quiet-room/backups/predeploy/data-20260914T042821Z-c2bf8ee.tar.gz`，已完成校验。
- 独立只读回读于 `2026-09-14T04:37:50Z` 返回 `READBACK_OK`；线上 SHA、应用与备份容器、HTTPS 健康、数据库／存储、公开产物及公开 WebSocket 均匹配。成功证据保存在 `quiet-room-readback/20260914T043750183Z-c2bf8ee032df-success.json`。
- 本次上线修复设备修复授权阻塞：发起方可在设备管理中看到待授权请求并核对六位安全码后批准替换；修复方打开邀请后可看到安全码，成员验证和会话加入完成后从新加入边界接收消息。既有加密、设备历史边界和附件完整性边界保持不变。实体 iPhone / iOS 27 / Safari、生产管理员逐项操作、OSS 异地备份、外部监控告警、独立密码学审计和高安全发布门槛仍未完成；文档提交不代表再次部署。

<a id="release-20260914-0207"></a>

## 当前线上发布记录（2026-09-14 10:07）

- 用户确认发布精确 main 提交 `ad47f0faa9faa7459bbfe042afcead846d0128b2`；PR #140 已合并，应用版本为 `2026.09.14.1`。精确 main CI [34797058185](https://github.com/zdaiwmm/shui-IM/actions/runs/34797058185) 全部通过。
- 固定发布入口首次到达生产部署阶段时被已有部署互斥锁拦截；随后只读检查确认目标 SHA 已完成切换，重试被安全地拒绝为“已经部署”，没有重复切换。服务器批次为 `20260914T020142Z`，发布目录为 `/opt/quiet-room/git-releases/20260914T020142Z-ad47f0faa9fa`。
- 独立只读回读于 `2026-09-14T02:07:07Z` 返回 `READBACK_OK`；线上 SHA、应用和备份容器、HTTPS 健康、数据库／存储、公开产物及公开 WebSocket 均匹配。成功证据保存在回读工作树 Git 元数据的 `quiet-room-readback/20260914T020703855Z-ad47f0faa9fa-success.json`。
- 本次版本修复小屏幕下备份与恢复页面按钮裁切、待发送消息隐藏提示、通话不可用原因和表单焦点边框显示。保险箱入口辨认度与横竖屏限制保持未变；实体 iPhone / iOS 27 / Safari、生产管理员逐项操作、OSS 异地备份、外部监控告警、独立密码学审计和高安全发布门槛仍未完成。后续文档提交不代表再次部署。

<a id="release-20260913-2314"></a>

## 当前线上发布记录（2026-09-13 23:14）

- 用户确认发布精确 main 提交 `8f946e78a6603155f221a96eb085d15510ddd1cf`；集成 PR #129、#131、#132 及版本元数据 PR #133 已合并，应用版本为 `2026.09.13.1`。
- 精确 main CI [34764358330](https://github.com/zdaiwmm/shui-IM/actions/runs/34764358330) 全部 12 项通过；集成工作树 `npm run check:full` 通过（78 个测试文件、638 个测试，浏览器套件 33/33）。
- 固定入口对该 SHA 返回 `DEPLOY_OK` 与 `DEPLOY_VERIFIED`；服务器批次为 `20260913T151432Z`，发布目录为 `/opt/quiet-room/git-releases/20260913T151432Z-8f946e78a660`，切换前冷备份为 `/opt/quiet-room/backups/predeploy/data-20260913T151432Z-8f946e78a660.tar.gz`，已完成校验。
- 独立只读回读于 `2026-09-13T15:17:10Z` 返回 `READBACK_OK`；线上 SHA、应用和备份容器、HTTPS 健康、数据库／存储、公开产物及公开 WebSocket 均匹配。成功证据保存在调用工作树 Git 元数据的 `quiet-room-readback/20260913T151710632Z-8f946e78a660-success.json`。
- 本次上线包含聊天媒体发送后的默认模糊与点击显露、表情发送占位稳定，以及一次性设备修复邀请和六位安全码核对后的故障设备替换流程；既有加密、设备历史边界和附件完整性边界保持不变。实体 iPhone / iOS 27 / Safari、生产管理员逐项操作、OSS 异地备份、外部监控告警、独立密码学审计和高安全发布门槛仍未完成；后续文档提交不代表再次部署。


<a id="release-20260913-2"></a>

## 当前线上发布记录（2026-09-13 21:12）

- 用户确认发布精确 main 提交 `232af20cd130ad9008faea063401d5f462d0cc23`；PR #127、精确 main CI `34751890061` 全部通过。
- 本批仅更新流程入口与发布对账文档，不包含新的用户可见产品代码变化；应用版本元数据仍为 `2026.09.12.3`，未制造空版本。固定入口返回 `DEPLOY_OK` 与 `DEPLOY_VERIFIED`。
- 服务器批次为 `20260913T130735Z`，发布目录为 `/opt/quiet-room/git-releases/20260913T130735Z-232af20cd130`，切换前冷备份为 `/opt/quiet-room/backups/predeploy/data-20260913T130735Z-232af20cd130.tar.gz`，已完成校验。
- 独立只读回读于 `2026-09-13T13:11:45Z` 返回 `READBACK_OK`；线上 SHA、应用/备份容器、HTTPS 健康、公开产物和公开 WebSocket 均匹配。回读证据保存在发布副本 Git 元数据的 `quiet-room-readback/`。
- 应用健康，备份容器运行中且无健康探针，记录为 `none`；后台开关 `1`，通话覆盖 `0`，TURN 容器不存在。实体 iPhone / iOS 27 / Safari、生产管理员逐项操作、OSS 异地备份、外部监控告警、独立密码学审计和高安全发布门槛仍未完成。

<a id="release-20260913-1"></a>

## 当前线上发布记录（2026-09-13 17:42）

- 用户确认发布精确 main 提交 `5bc057dad24a6043ac4d36757c2e99029e6c042a`；PR #125、精确 main CI `34732455717` 全部通过。
- 本批仅更新 Alibaba OIDC/SAS doctor 工作流的 CLI 参数，不包含用户可见产品代码变更；固定入口返回 `DEPLOY_OK` 与 `DEPLOY_VERIFIED`。
- 服务器批次为 `20260913T094232Z`，发布目录为 `/opt/quiet-room/git-releases/20260913T094232Z-5bc057dad24a`，切换前冷备份为 `/opt/quiet-room/backups/predeploy/data-20260913T094232Z-5bc057dad24a.tar.gz`，已完成校验。
- 独立只读回读于 `2026-09-13T09:45:04Z` 返回 `READBACK_OK`；线上 SHA、应用/备份容器、HTTPS 健康、公开产物和公开 WebSocket 均匹配。证据保存在调用工作树 Git 元数据的 `quiet-room-readback/`。
- 生产应用版本元数据仍为上一用户可见版本；实体 iPhone / iOS 27 / Safari、生产管理员逐项操作、OSS 异地备份、外部监控告警、独立密码学审计和高安全发布门槛仍未完成。

<a id="release-20260912-3"></a>

## 当前线上发布记录（2026-09-12 23:57）

- 用户确认发布精确 main 提交 `e8ff6bed2f5d0c0d7143966cf882410c8c565baa`；PR #115、精确 main CI `34700242179` 全部通过。
- 固定入口返回 `DEPLOY_OK` 与 `DEPLOY_VERIFIED`；服务器批次为 `20260912T145723Z`，发布目录为 `/opt/quiet-room/git-releases/20260912T145723Z-e8ff6bed`，切换前冷备份已校验。
- 独立只读回读于 `2026-09-12T15:10:29Z` 返回 `READBACK_OK`，证据保存在发布调用工作树 Git 元数据的 `quiet-room-readback/`；线上 SHA、应用/备份镜像、HTTPS 健康、公开 WebSocket 和版本化公开产物均匹配。
- 本次版本 `2026.09.12.3`：后台贴纸列表直接切换自动隐藏；已安装合集发送前读取最新服务端设置；聊天表情无额外背景、边框和阴影；快捷入口增量拖动使用 `requestAnimationFrame`，修复右边缘同手势反向回弹。
- 生产应用与备份容器运行且应用健康；备份容器无健康探针，记录为 `none`。后台开关 `1`，通话覆盖 `0`，TURN 容器不存在。实体 iPhone / iOS 27 / Safari 及生产管理员逐项操作仍未验收。
## 先更新用户可见版本说明

CI 镜像与独立环境的发布参数见 [部署说明](DEPLOYMENT.md#ci-images-and-independent-environments)。
命名环境使用 `node scripts/publish.mjs --environment <名称> --sha <完整获批SHA>`，
独立回读也必须指定同一环境。旧单环境入口保留兼容。CI 保存 AMD64／ARM64 镜像，发布器
只下载精确最新成功 main 完整 CI 的对应 run／attempt 产物；传输及服务器校验后才切换，
生产不再构建。过期或缺失产物须重跑同一精确提交的 CI，不改发其他提交。
根权限 helper 必须先按部署文档独立安装已审阅版本，普通发布不自更新 helper。
缓存维护遵循 [监督维护步骤](OPERATIONS.md#supervised-build-cache-maintenance)，不由发布自动触发。

每个包含用户可见变化的发布候选都必须先更新根目录 `release.json`：使用新的唯一 `id`，并以
简洁语句逐条填写本次 `notes`。构建会校验该文件，把同一个版本 ID 同时注入应用和
Service Worker；复用旧 ID 会让已经打开的客户端无法识别新版本。纯发布记录文档不需要修改
该文件，也不能为了触发更新提示制造空版本。

版本生成与固定批次入口见 [工作流](docs/context/workflow.md#固定批次发布2026-09-10)。工具改进不制造空的用户可见版本，也不自动发布。

## 本机一次性初始化

在每台受信计算机上完成一次 GitHub CLI 和部署配置初始化；配置使用系统凭据存储和本机路径，
不进入 Git：

```bash
gh auth login -h github.com --web --git-protocol https
npm run deploy:setup -- --host <production-host> --user <deploy-user> \
  --server-key /absolute/path/to/production-key
```

日常同步固定使用 `npm run repo:doctor`、`npm run repo:pull` 和 `npm run repo:push`。发布仍必须
由精确 main SHA 授权，不能自动发布“当前最新”提交；配置会被所有 worktree/clone 复用，不需要
每次重新填写。

## 每次只用这个入口

用户明确要求发布后，确认需要上线的完整 GitHub `main` 提交号，再执行：

```bash
node scripts/publish.mjs --sha <40位提交号>
```

当前源码会将入口及隔离临时目录转换为真实路径，支持 Mac 的 `/var/folders`、
`/tmp` 等目录别名。旧版入口的临时目录兼容方式仍保留，必要时使用同一固定入口：

```bash
TMPDIR=/private/tmp node scripts/publish.mjs --sha <40位提交号>
```

2026-09-04 已复现：默认临时目录经过 `/var/folders` 别名时，隔离副本中
`scripts/release.mjs` 的入口判断将参数路径与 `import.meta.url` 的
`/private/var/folders` 真实路径直接比较，可能未执行发布主体便以 0 退出。
早期发布通过单次指定 `TMPDIR=/private/tmp` 避开该问题；它只选择临时副本位置，
不更换发布入口或修改源码中的发布门槛。当前修复另有目录／文件符号链接入口、
无网络合成发布和缺少成功回执的自动回归。2026-09-04 的 `b299824` 发布已使用
默认临时目录完成真实路径规范化、隔离发布和成功回执验证，见[该次历史发布记录](#release-20260904-2209)。

该入口依次执行：只读预检 → 核对 GitHub main → 等待该提交完整 CI 成功 →
新建独立发布副本（仅 main 历史，按需取 blob）→ 校验祖先并固定获批提交 →
调用已有服务器发布程序 → 回读线上提交号并保存隔离副本内的成功回执。
不会把本地未提交文件复制过去，也不会切分支、stash、重置或覆盖开发工作区。
隔离克隆包含当前文件树的下载，固定等待上限为10分钟；超时在进入服务器发布前停止，
不自动重试。该上限不改变预检、精确CI、祖先校验或成功回执门禁。
GitHub main 在准备期间正常前进时继续发布已确认批次，不擅自改发新版；候选不再属于 main 时拒绝。生产已为同版时仅做独立回读，生产领先或分叉时拒绝常规发布。发布仍须单写者，不自动回退生产。

本地待合并改动仍须先审阅、测试并合并；该入口只发布已合并内容，不自动合并。
已经完成且失败的 CI 不会自动重跑，先读取失败原因再处理。

## 发布后知识库对账

服务器切换不负责修改知识库。隔离副本中的 `release.mjs` 会在回读线上 `current-sha`
后写精确 SHA 回执并输出 `DEPLOY_VERIFIED`；外层 `publish.mjs` 还必须核对该回执与批准
SHA 完全相同。只有外层核对成功并且后续独立只读生产回读得到 `READBACK_OK`，才将知识库
生产层级更新为完整回读通过。对账在维护窗口
之外执行，依次更新 `RELEASING.md` 的发布证据与 `docs/context/status.md` 的当前生产快照，
清理过时的候选状态；再运行 `node scripts/check-docs.mjs`、`git diff --check`，由 CI 执行
凭据扫描，并人工或由代理审阅跨文档语义。语义规则见
[知识库维护规则](./docs/context/maintenance.md#发布后的固定触发点)与
[D-021](./docs/context/decisions.md#d-021生产回读后对账知识库语义变化继续审阅)。

发布后对账必须在第二个独立克隆或单独 `git worktree` 中执行，不复用含部署配置的发布
副本，也不复制 `.deploy.local.json`、密钥相关环境或未脱敏原始回执。只显式纳入允许的
文档，不能使用 `git add .`，不能直接推送 `main`，也不能修改调用发布的工作树。有差异
才建立文档 PR；无差异时记录检查成功。相同发布/回读证据重复运行应幂等，不重复追加。
文档 PR 合并造成 GitHub main SHA 晚于线上应用 SHA 是正常状态，该文档提交不需要发布。

独立回读已有仓库内固定入口。外层 `publish.mjs` 精确核对成功回执后，另行执行：

```bash
npm run deploy:readback -- --sha <本次获批并已发布的40位提交号>
```

保存证据通过 `git rev-parse --absolute-git-dir` 定位当前工作树独立的 Git 元数据目录，
支持普通克隆与 linked worktree；该目录仍需执行权限。旧版本入口不支持 linked worktree 时，在已有精确发布克隆中执行同一入口，先以
`npm ci --omit=dev --ignore-scripts --no-audit --no-fund` 准备锁定依赖，通过环境传入现有配置，
不复制凭据、不再次部署。该限制不能记作生产失败或静默跳过证据保存。

该命令每次重新读取生产，不复用旧绿色结果；只执行服务器状态/容器检查、公开 HTTPS、
运行容器与公开产物逐字节摘要核对及新的 WebSocket 连接，不调用发布 helper，不开关维护门，
也不读取真实消息、附件或备份内容。成功时输出 `READBACK_OK`，并将版本化、脱敏 JSON 证据以
0600 权限原子写入当前仓库的 `.git/quiet-room-readback/`，不会污染工作树。结构化回读成功
仍不等于知识库已对账、CI 通过、真机通过或独立安全审计通过；无人值守文档 PR 对账器尚未
落地，执行发布的任务仍须按本页顺序完成人工/代理审阅与对账。

若应用已经 `DEPLOY_VERIFIED`/`READBACK_OK`，但文档生成、检查、推送或 PR 失败，生产发布
仍然成功。记录 `CONTEXT_SYNC_BLOCKED` 与可重试的同一份证据，只重试知识库对账；禁止为
修复文档状态再次调用服务器发布程序。

固定入口成功但独立回读超时、探针失败或证据无法保存时，分别记录“固定入口已验证”和
“独立回读待完成”，只用同一目标 SHA 重跑上述只读入口及后续对账。回读失败固定输出
`READBACK_BLOCKED class=<分类> phase=<阶段> retry=readback-only`；安全续跑不会调用或重试
生产切换。发布进入过非只读阶段后连接中断、开放
流量后的检查失败或未取得精确回执时，先标记 `PRODUCTION_STATE_UNRESOLVED` 并调查真实
生产状态；在查明前不得假定回滚成功，也不得再次执行切换。

固定入口核对目标线上 SHA、`deployed-at`、精确发布目录与维护标记，分别记录容器
`running` 和实际健康探针结果，核对实际 Image ID/不可变镜像引用、HTTPS
`ok`/`database`/`storage`、首页、Service Worker、首页引用的版本化产物及公开 WebSocket。
没有健康探针时明确记录 `none`，不能写 `healthy`。任何阶段失败都不能产生 `READBACK_OK`；
无法取得的字段保持未验证。

回读阶段固定为 `server-state`、`validate-state`、`https-health`、`public-artifacts`、
`container-artifacts` 和 `public-websocket`，另有总耗时；每行 `READBACK_TIMING` 只包含阶段、
结果、失败分类（仅失败时）和毫秒数。失败分类固定区分用法/配置、连接、服务器检查、生产
元数据、容器状态、镜像、HTTPS 健康、公开产物、WebSocket 与本地证据写入。原始 SSH、HTTP
或 WebSocket 错误不进入结构化计时与证据。

## CI 与分段耗时

发布等待的轮询间隔为 5 秒。发布入口和隔离副本都会检查精确 `main` SHA 的
`.github/workflows/ci.yml`，只接受 `push` 或 `workflow_dispatch` 事件中最新的 run，
并要求该 run 已完成且成功、同一次 attempt 的 `verify` 汇总 job
已完成且成功。查询读取所有分页；取回 job 证据后再次核对最新 run 和 attempt，
较新的失败、取消、排队或运行中结果都不能回退到旧绿色结果。

严格限定的纯文档提交可以通过轻量 CI，但这不能作为应用发布证据。若确实需要发布
这样的精确提交，先确认 GitHub `main` 仍是用户批准的完整 SHA，再手动运行：

```bash
gh api repos/zdaiwmm/shui-IM/commits/main --jq .sha
gh workflow run ci.yml --repo zdaiwmm/shui-IM --ref main
gh run list --repo zdaiwmm/shui-IM --workflow ci.yml --branch main --event workflow_dispatch --limit 5 --json databaseId,headSha,status,conclusion,url
```

核对新 run 的 `headSha` 与批准版本逐字相同，并在 GitHub Actions 中确认完整 job
成功后，仍使用本页开头的 `publish.mjs --sha <40位提交号>`。入口可等待仍在运行的
完整 CI，但不会自动触发或重跑它。手工 dispatch 仍针对当时的 main；不能拿后续 main 的 CI 替代冻结提交的 CI。确需变更目标时重新审阅并确认，手工运行 CI 本身不构成发布授权。

本地输出 `RELEASE_TIMING`，分别记录预检、CI 等待／校验、克隆、服务器发布和线上
回读耗时；服务器 helper 输出 `DEPLOY_TIMING`，记录源码获取、镜像构建、Compose
预检、维护门、停止容器、冷备份、启动、健康验证、元数据发布、公开 WebSocket
验证、清理及必要的回滚阶段。每条计时只包含固定阶段名、成功／失败和毫秒数；服务器
使用 Bash 内置秒计时，毫秒值精度为 1 秒，不增加命令参数或环境内容日志。

失败阶段也保留耗时和原退出状态；成功回滚仍代表本次发布失败。清理失败仍按原策略
输出警告，不撤销已验证的发布。阶段顺序、发布锁、冷备份校验、维护门和开放流量后
禁止恢复旧数据的要求保持原样。

服务器计时只有在经独立审阅、按 `DEPLOYMENT.md` 安装新版 root helper 后才生效。
2026-09-04 已独立安装并用于 `b299824` 发布，取得下述首次分段实测；普通代码推送
或应用发布仍不会自动更新它。该次耗时不是与旧生产流程的同条件对照，不据此宣称生产
提速百分比。

## 已完成的一次性配置

- GitHub CLI 已安装；账户已授权，凭据由系统钥匙串保存，不写入代码。
- `.deploy.local.json` 保存生产地址、用户名和专用 SSH 密钥路径；已排除出 Git。
- 生产 SSH 已验证可从当前国内出口直连，仅放行获批的单地址，不开放全网。
- 2026-09-04 已按 `DEPLOYMENT.md` 独立审阅并原子更新 root 发布程序，当前版本包含可选通话中继、后台持久 Compose 覆盖及分段计时支持；精确提交、摘要和旧副本路径见[2026-09-04 helper 安装记录](#release-20260904-2209)。普通应用发布不会自动替换它，后续发布仍需核对安装版本。
- 日常诊断入口：`npm run deploy:doctor`，仅读取状态。

## Mac 锁屏与手机远程

发布入口只调用 Node、Git、GitHub CLI 和 SSH，不使用浏览器、网页终端、鼠标、
桌面自动化或交互式密码输入。`--sha` 是本次准确版本的非交互确认，不是跳过检查。
本次生产发布已完整通过命令行完成；尚未进行人为锁屏状态下的端到端验收，
不要把“无 GUI 依赖”写成“所有锁屏配置下已验证成功”。

Mac 必须保持开机、联网、应用在线且未睡眠。按官方说明，在应用的连接设置中使用
“Keep this Mac awake”，接通电源；不要把锁屏与睡眠、合盖、关机混为一谈。
远程任务继承主机权限，必要的命令批准仍可能需要在手机上确认。
参考：https://learn.chatgpt.com/docs/remote-connections

若钥匙串被单独锁定、凭据撤销或过期，预检可能失败；不导出明文令牌规避保护。
若家庭/办公公网出口变化，SSH 白名单需要重新核对。当前单地址规则不能保证换网后
自动恢复。永久固定出口或受控私网通道应另行授权配置，不能临时改为全网开放。

## 失败处理

- CI 未通过：不发，查看对应失败步骤；审计服务异常不等于安全审计通过。
- CI 的生产依赖审计由 `node scripts/audit-production.mjs` 执行原 npm 审计，仍以 high/critical 为阻断阈值。仅对明确的临时网络或官方接口错误最多尝试三次，间隔五秒；漏洞、认证/配置错误、无效报告和重试耗尽均失败。只有 npm 返回真实、有效的成功报告才算审计通过，不使用替代漏洞库或跳过检查。
- SSH 超时：核对生产目标和实际国内出口，不能用访问 GitHub 的代理出口代替。
- 发布中连接断开：先检查线上 SHA、维护标记和服务器日志；不得盲目重发。
- 进程退出码为 0，但缺少服务器 `DEPLOY_OK` 或入口 `DEPLOY_VERIFIED`：不算发布成功。新发布入口另外要求隔离副本的 `.git/quiet-room-verified-sha` 回执与批准 SHA 相同；它只在服务器调用成功且线上 SHA 回读匹配后生成，子程序静默退出会被拒绝。先检查线上 SHA、维护标记和服务器日志；不因退出码或旧回执而推断已上线，也不盲目重发。
- 发布副本保留在工具打印的临时目录，便于诊断；不在故障时自动清理证据。
- 服务器程序负责冷备份、临时阻断业务流量、切换、健康与 WebSocket 验证。
  开放流量后不自动恢复旧数据，避免抹掉新消息。

## 本次线上发布记录

- 日期：2026-09-12（Asia/Shanghai）；服务器批次 `20260912T075839Z`，独立回读于
  `2026-09-12T08:04:57Z` 成功。应用提交
  `b9ec6754ef6dbaf3d0ac348654ec2bf9fa8ec088`，版本 `2026.09.12.2`；PR #113 已合并。
- 本批修复后台 GIF/贴纸自动隐藏未传递到聊天发送的问题，移除聊天表情的额外背景和边框，并优化贴纸快捷入口拖动的帧率与右边缘反向滑动；更新日志已随 `release.json` 发布。
- 精确 main CI
  [34681349485](https://github.com/zdaiwmm/shui-IM/actions/runs/34681349485) 全部通过，覆盖构建与单元/集成测试、浏览器回归四分片、原生通话、依赖审计、凭据扫描和 `verify` 汇总。
- 固定入口 `node scripts/publish.mjs --sha b9ec6754ef6dbaf3d0ac348654ec2bf9fa8ec088` 返回
  `DEPLOY_OK`／`DEPLOY_VERIFIED`；发布目录
  `/opt/quiet-room/git-releases/20260912T075839Z-b9ec6754ef6d`，冷备份
  `/opt/quiet-room/backups/predeploy/data-20260912T075839Z-b9ec6754ef6d.tar.gz`。
- 独立 `READBACK_OK` 总耗时 2,709ms：线上 SHA、维护标记、容器状态和公开/容器产物一致；应用健康，
  备份容器运行中且无健康探针；HTTPS `ok`／`database`／`storage` 与新建公开 WebSocket 均通过。运行镜像摘要为
  `sha256:668b8f2e3cbc9138c165ba8279d64605684992d0cefe1e7db5a62a7cc343ed03`。
- iPhone / iOS 27 / Safari 真机、生产管理员逐项操作、独立密码学审计和高安全发布门槛仍未完成；文档提交不代表应用再次部署。

- 日期：2026-09-12（Asia/Shanghai）；服务器批次 `20260912T020340Z`，独立回读于
  `2026-09-12T02:06:08Z` 成功。应用提交
  `28cf70d380406d9a699873608f8df0430d2e8db2`，版本 `2026.09.12.1`；PR #110 已合并。
- 本批上线表情面板最近使用、媒体本地缓存与失败重试、贴图入口拖拽和边缘手势修复、发送后保持面板打开、
  弹窗遮蔽层竞态与发热控制，以及 GIF/贴纸自动隐藏管理开关。完整应用 CI
  [34665526770](https://github.com/zdaiwmm/shui-IM/actions/runs/34665526770) 已通过。
- 固定入口 `node scripts/publish.mjs --sha 28cf70d380406d9a699873608f8df0430d2e8db2` 返回
  `DEPLOY_OK`／`DEPLOY_VERIFIED`；服务器部署总计 127,000ms。发布目录
  `/opt/quiet-room/git-releases/20260912T020340Z-28cf70d38040`，冷备份
  `/opt/quiet-room/backups/predeploy/data-20260912T020340Z-28cf70d38040.tar.gz`。
- 独立 `READBACK_OK` 总耗时 3,451ms：线上 SHA、维护标记、容器状态和公开/容器产物一致；应用容器运行且健康，
  备份容器运行中且无健康探针；目标与运行镜像摘要均为
  `sha256:94c70012a4c0f247a9efd3674e0e4fe2ce33724bfe85136ea0105d62f9328c99`。HTTPS
  `ok`／`database`／`storage` 与新建公开 WebSocket 均通过；后台开关为 `1`，通话覆盖为 `0`，TURN 容器不存在。
- iPhone / iOS 27 / Safari 真机、生产管理员逐项操作、独立密码学审计和高安全发布门槛仍未完成；文档对账提交不代表应用再次部署。

- 日期：2026-09-11（Asia/Shanghai）；服务器批次 `20260911T072608Z`，独立回读于
  `2026-09-11T07:29:10Z` 成功。应用提交
  `c0e2921f3bf0bc25af37d7c768b50e4839262c32`，版本 `2026.09.11.3`。
  本批按用户要求纳入 PR #96、#97、#98、#99、#100；其中 #100 在发布前按 squash 合并。
- 本批范围包括：已读回执与送达状态分离、多设备未读同步、视频上传本地占位与进度/重试/取消；
  GIF 表情列表稳定尺寸、贴纸快捷入口惯性拖动与边缘回弹、拖动误触修复；录音停止前保持本地；
  既有版本说明随 `release.json` 版本 `2026.09.11.3` 发布。消息加密、设备历史边界、附件完整性、
  恢复与服务端密文边界保持既有契约。
- PR 合并提交分别为：#96 `2f4b22d6cbf18d014f8dc70ee37cc2574a30c487`、#97
  `17ae0d8e890c4ae3b2443f324b48311f2a83a347`、#98
  `98eeb1d18936b983a5b901a305db7fca57df5860`、#99
  `9228187491fdafda42835c1b1faf420c80fa55e3`、#100
  `c0e2921f3bf0bc25af37d7c768b50e4839262c32`。精确 main CI
  [34572989626](https://github.com/zdaiwmm/shui-IM/actions/runs/34572989626) 对最终提交全部通过，
  包含构建与单元/集成测试、浏览器回归四分片、原生通话、依赖审计、凭据扫描和 `verify` 汇总。
- 固定入口 `node scripts/publish.mjs --sha c0e2921f3bf0bc25af37d7c768b50e4839262c32` 返回
  `DEPLOY_OK`／`DEPLOY_VERIFIED`；入口总耗时 171,166ms，服务器部署阶段 126,000ms。
  发布目录 `/opt/quiet-room/git-releases/20260911T072608Z-c0e2921f3bf0`，冷备份
  `/opt/quiet-room/backups/predeploy/data-20260911T072608Z-c0e2921f3bf0.tar.gz`。
- 独立 `READBACK_OK` 总耗时 2,816ms：线上 SHA、维护标记、容器状态和公开/容器产物一致；
  应用健康，备份容器运行中且无健康探针；HTTPS `ok`／`database`／`storage` 与新建公开
  WebSocket 均通过。运行镜像摘要为 `sha256:4b8a842e103be9292eb6320c3a07a46f887c4101a8495e9c1e01e4b2efbe3cf2`。
- iPhone / iOS 27 / Safari 真机、生产管理员逐项操作、独立密码学审计和高安全发布门槛仍未完成。
  文档对账提交不代表应用再次部署。

- 日期：2026-09-11（Asia/Shanghai）；服务器批次 `20260911T043006Z`，独立回读于 12:34:45 成功。
  应用提交 `17ae0d8e890c4ae3b2443f324b48311f2a83a347`，版本 `2026.09.11.2`。
  代码通过 [PR #96](https://github.com/zdaiwmm/shui-IM/pull/96) 合并，发布说明通过
  [PR #97](https://github.com/zdaiwmm/shui-IM/pull/97) 合并；用户已明确授权本次直接完成发布。
- 本批修复消息已读与送达语义混淆：对方设备解密并保存不再直接显示双勾，文字／语音／文件在
  前台可见后发送精确加密已读回执，媒体须完成校验、加载并显露；多设备遮蔽层未读计数按同参与者
  已读范围合并并遵守加入边界；视频发送保留本地占位、首帧封面、上传进度、失败重试和取消。
- 冻结候选 `8624d33757f113835a82648f40c147d268d690e7` 的 `npm run delivery:evidence -- run check:full`
  通过：78 个测试文件、637 项测试、33/33 浏览器入口；浏览器总计 410.49 秒。最终 main CI
  `34561926453` 对精确应用提交全部通过。
- 固定入口总耗时 286,308ms，服务器切换 250,000ms；取得 `DEPLOY_OK`／`DEPLOY_VERIFIED`。
  发布目录 `/opt/quiet-room/git-releases/20260911T043006Z-17ae0d8e890c`，冷备份
  `/opt/quiet-room/backups/predeploy/data-20260911T043006Z-17ae0d8e890c.tar.gz`。
- 独立 `READBACK_OK` 耗时 2,873ms：线上 SHA、维护标记、容器状态和镜像一致；应用健康，备份容器
  运行中且无健康探针；HTTPS `ok`／`database`／`storage`、公开版本化产物和新建 WebSocket 均通过。
  运行镜像摘要为 `sha256:b5c6077d45d13e3e7f179f894eb1898dece317093e079d746b88a6fab4095703`；
  后台开关 `1`，通话覆盖 `0`，TURN 容器不存在。
- iPhone / iOS 27 / Safari 真机仍未验证；生产管理员逐项操作、独立密码学审计和高安全发布门槛
  仍按既有文档保持。文档对账提交不代表应用再次部署。

- 日期：2026-09-10（Asia/Shanghai）；服务器批次 `20260910T113538Z`，独立回读于 19:38:11 成功。
  应用提交 `e3e4eed9e2a6a4a5516d184c55f76b2d801b9e6f`，版本 `2026.09.10.4`。用户明确要求聊天反馈与后台上传修复一起集成、合并、直接发布，并明确本次不再重复确认；本任务固定该精确目标后执行。
  [集成 PR #89](https://github.com/zdaiwmm/shui-IM/pull/89) 已合并，源提交为聊天 `299e7418d0c8ee768d8905b68c71ad6d2d4f8840`（PR #87）与后台上传 `8c557225918694ed8d0567e555766c91b962b65b`。
- 候选 `89f5a608cb7155aa8256b6d93fd86e555ccc4bb9` 完整组合验证通过：78 文件／635 项单元测试、31/31 浏览器入口（398.95 秒）；[PR CI 34471148826](https://github.com/zdaiwmm/shui-IM/actions/runs/34471148826) 与精确 main [CI 34471738691](https://github.com/zdaiwmm/shui-IM/actions/runs/34471738691) 全部通过，合并文件树与候选一致。
- 本批上线爱心合拢、在线收发电流和空闲心跳增强、浅灰输入占位、500ms 长按录音防误触，以及加密已读双勾。文字／语音／文件须在前台可见，图片／视频还须校验、加载并显露；语音已读不表示已听完。后台整包上限对齐 50 MiB，异常 HTTP 响应显示可理解错误。
- 固定入口核对 `DEPLOY_VERIFIED`，总耗时 321,404ms（含等待 main CI）；冷备份已校验。发布目录 `/opt/quiet-room/git-releases/20260910T113538Z-e3e4eed9e2a6`，冷备份 `/opt/quiet-room/backups/predeploy/data-20260910T113538Z-e3e4eed9e2a6.tar.gz`。
- 后台 Nginx 独立安装了该提交的配置：实际 `/etc/nginx/conf.d/admin-mijiu.conf` 精确上传路由从 12m 改为 70m，其他路由仍为 64k。安装前旧摘要校验、同部署锁、备份、安装后 `nginx -t`、reload、active 与加载配置回读均通过。新文件 SHA-256 `fdfbaeaf3880ce6cace2614b99064968d6cda7e81112c27b987bfc25c3fc6290`，旧配置备份 `/opt/quiet-room/deploy-state/nginx-backups/admin-mijiu-20260910T113750Z-e3e4eed9e2a6.conf`；未更换部署 helper。
- 在应用与 Nginx 更新后，独立 `READBACK_OK` 耗时 2,737ms：线上 SHA、镜像、容器及公开产物一致；维护标记不存在，应用健康，备份容器运行中（无健康探针）；HTTPS ok/database/storage 和新建 WebSocket 均通过。后台开关 `1`，通话覆盖 `0`，TURN 容器不存在。脱敏证据保存于公共 Git 目录 `quiet-room-release-evidence/e3e4eed9e2a6/`。
- iPhone / iOS 27 / Safari 真机仍未验证；未使用管理员凭据在生产导入测试包。配置生效与自动合成上传验收不等于生产管理页面逐项验收。对账文档单独提交，不再次部署。

- 日期：2026-09-10（Asia/Shanghai）；服务器批次 `20260910T105954Z`，独立回读于 19:06:39 成功。
  应用提交 `b8be26c563430a98ffeade5a07ef815f6f87d169`，版本 `2026.09.10.3`；用户确认该完整提交后发布。
  [PR #84](https://github.com/zdaiwmm/shui-IM/pull/84) 已合并，精确 main [CI 34468072163](https://github.com/zdaiwmm/shui-IM/actions/runs/34468072163) 完整通过（含 632 项测试、浏览器回归、通话专项、依赖审计与凭据扫描）。
- 本批上线最多三个并行采集任务、持久任务进度与预计耗时、完整校验后自动上架、列表分页优化、Noto 多码点原图与 Signal 封面修复，以及表情搜索的过期返回动画和初始焦点竞态修复。
- 固定入口取得并核对 `DEPLOY_VERIFIED`，总耗时 414,455ms；镜像构建 302 秒，期间一次只读 SSH 检查超时，随后公网健康和构建恢复，未重试生产切换。冷备份已校验；发布目录 `/opt/quiet-room/git-releases/20260910T105954Z-b8be26c56343`，备份 `/opt/quiet-room/backups/predeploy/data-20260910T105954Z-b8be26c56343.tar.gz`。
- 独立 `READBACK_OK` 耗时 2,729ms：线上 SHA、镜像、容器和公开产物一致；维护标记不存在；应用健康，备份容器运行中（无健康探针）；HTTPS ok/database/storage 与新建 WebSocket 全部通过。后台开关为 `1`，通话覆盖开关为 `0`，TURN 容器不存在。脱敏证据保存于公共 Git 目录 `quiet-room-release-evidence/b8be26c56343/`。
- 真实 Chrome 临时数据库验证 Signal 20 张合集、Noto 白旗、刷新后任务恢复和自动上架，Signal 首页 24/24 封面解码；不等于生产管理页面逐项验收。iPhone / iOS Safari 真机未验证。对账文档单独提交与合并，不再次部署。

- 日期：2026-09-10（Asia/Shanghai）；服务器批次 `20260910T093547Z`，独立回读于 17:38:18 成功。
  应用提交 `e30a0cd1e876a4e8c152c34b2d833494b5078e71`，版本 `2026.09.10.2`；用户对该精确提交确认发布。
  [PR #82](https://github.com/zdaiwmm/shui-IM/pull/82) 已合并，精确 main [CI 34460331818](https://github.com/zdaiwmm/shui-IM/actions/runs/34460331818) attempt 1 完整通过。
- 本批包含媒体已读后 10 秒隐藏、向右拖拽隐藏与圆角、弱网通话恢复和语音优先、语音消息幂等重试，以及后台表情管理和 Signal / Noto 采集改进。
- 固定入口取得 `DEPLOY_VERIFIED`，总耗时 206,579ms；冷备份已校验。发布目录为 `/opt/quiet-room/git-releases/20260910T093547Z-e30a0cd1e876`，冷备份为 `/opt/quiet-room/backups/predeploy/data-20260910T093547Z-e30a0cd1e876.tar.gz`。
- 独立 `READBACK_OK` 耗时 3,001ms：线上 SHA、镜像、容器与公开产物一致；维护标记不存在；应用健康，备份容器运行中且无健康探针；HTTPS 的 ok/database/storage 和新建公开 WebSocket 均通过。脱敏证据持久保存于公共 Git 目录 `quiet-room-release-evidence/e30a0cd1e876/`。
- 最终组合本地 `check:full` 76 文件 / 620 项单元测试和 30/30 浏览器入口通过；通话及弱网专项证据见已有验收报告。iPhone / iOS Safari、真实多地域 TURN 与 Wi-Fi/蜂窝切换未验收。生产通话覆盖开关仍为 `0`、TURN 容器不存在；应用发布未配置中继基础设施。
- 对账文档单独提交与合并，不改变上述线上应用 SHA，也不再次部署。

- 日期：2026-09-10（Asia/Shanghai）；服务器批次 `20260909T232408Z`，独立回读于 07:27:26 成功。
  应用提交 `bc5893092fc8051750319bf38b77302e166d0194`，版本 `2026.09.09.10`；[PR #70](https://github.com/zdaiwmm/shui-IM/pull/70) 已合并，精确 main CI [34379775756](https://github.com/zdaiwmm/shui-IM/actions/runs/34379775756) 全部成功。
- 本批合并后台会话、表情管理和贴图导入修正：响应式控制台、状态筛选、批量操作、分页、上传反馈、详情预览、失败重试与键盘导航，以及含 `title.txt` 的 `.wastickers` 导入和封面排除。
- 固定入口取得 `DEPLOY_VERIFIED`，服务器发布目录为 `/opt/quiet-room/git-releases/20260909T232408Z-bc5893092fc8`，冷备份为 `/opt/quiet-room/backups/predeploy/data-20260909T232408Z-bc5893092fc8.tar.gz`。独立 `READBACK_OK` 核对线上 SHA、容器与公开产物、HTTPS 健康和公开 WebSocket 一致；脱敏证据位于独立发布 clone 的 `.git/quiet-room-readback/`。iPhone / iOS 27 / Safari 真机未验证。

- 日期：2026-09-09（Asia/Shanghai）；服务器批次 `20260909T121009Z`，独立回读于 20:14:25 成功。
  应用提交 `1f42ea0f6ec649bee87320107e481a188bdb4d50`，版本 `2026.09.09.9`；
  PR #62（代码）与 PR #63（发布说明）已合并，精确 main CI `34348514538` 全部成功。
- 本批将后台 GIFs 与贴图分为独立资源库，移除资源搜索和自动获取；手动上传直接打开文件选择器，
  按格式自动分类，使用文件名初始化名称并默认上架，修复 `.wastickers` 上传后的上架问题。
  Apple Liquid Glass 视觉优化分支明确排除。
- 固定入口取得 `DEPLOY_VERIFIED`；独立 `READBACK_OK` 总耗时 2,540ms，证据位于
  `/private/tmp/quiet-room-publish-2oiFDb/.git/quiet-room-readback/20260909T121425674Z-1f42ea0f6ec6-success.json`。
- 线上 SHA、容器与公开产物、HTTPS 健康和公开 WebSocket 独立回读一致。iPhone / iOS 27 / Safari
  真机未验证。

- 日期：2026-09-09（Asia/Shanghai）；服务器批次 `20260909T084220Z`，独立回读于 16:46:45 成功。
  应用提交 `ff828dc4476defc907c1f6daac144a7d6322b335`，版本 `2026.09.09.7`；
  PR #59 已合并，精确 main CI `34329323339` attempt 1 全部成功。
- 本批缩短空输入框和录音按钮的长按启动等待，并加快取消录音退出反馈；管理员表情、阅读器及移动交互
  已在基线中，Apple Liquid Glass 三个分支明确排除。
- 固定入口取得 `DEPLOY_VERIFIED`，独立 `READBACK_OK` 总耗时 2,892ms；
  生产发布目录为 `/opt/quiet-room/git-releases/20260909T084220Z-ff828dc4476d`，
  冷备份为 `/opt/quiet-room/backups/predeploy/data-20260909T084220Z-ff828dc4476d.tar.gz`。
- 线上 SHA、容器与公开产物、HTTPS 健康和公开 WebSocket 独立回读一致。iPhone / iOS 27 / Safari
  真机录音延迟尚未验证。

- 日期：2026-09-09（Asia/Shanghai）；服务器批次 `20260909T072358Z`，独立回读于 15:35:21 成功。
  应用提交 `7136b15c495ce7bfa4265a093c9e1f12c16d8b19`，版本 `2026.09.09.6`；
  PR #58 已合并，main 精确 CI `34322813712` 全部成功。
- 本批将动图和贴纸原图移出应用包，客户端改为读取服务器已上架资源；新增资源管理的自动获取配置弹窗，
  支持动图／贴纸合集、数量目标、关键词、错误重试和待上架审核。旧公开素材缓存随 Service Worker 升级清理。
- `admin.mijiu.cloud` 已配置 DNS A 记录、可信证书（有效期至 2026-12-08）和 Certbot 自动续期；
  原有管理员配置通过生产同版非特权容器校验并以只读方式挂载。后台上线后回读：首页 200、未认证 API 401、
  跨域请求 403、`/ws` 404；旧 `sao.shui.click` 已停用并返回 410。
- 固定入口取得 `DEPLOY_VERIFIED`，容器、冷归档和公开 WebSocket 检查通过。独立
  `READBACK_OK` 总耗时 3,207ms，证据位于独立回读 clone 的 `.git/quiet-room-readback/`；
  生产镜像 `sha256:e2e7e79ed0023ad3e5b88f3a3e9b89e08fde491d7121f335a3e1646384913373`。
- 本机构建及 68 个测试文件的 528 项测试通过，30 个 CI 浏览器入口通过；表情 WebKit 专项、后台合成登录／上传／审核、
  数量校验及失败重试通过。iPhone / iOS 27 / Safari 真机仍未验证。

- 日期：2026-09-09（Asia/Shanghai）；服务器批次 `20260908T235336Z`，最终独立回读于 08:02:06 成功。
  应用提交 `ab3c04ef49d19fe8f1d4b70ff5c5df4747ce670b`，版本 `2026.09.09.5`。
  用户在精确 SHA 已列明后确认未发布则继续发布及资源同步。
  [PR #56](https://github.com/zdaiwmm/shui-IM/pull/56) head 为 `35ed4bae681695d69808fa2f24ac2465e29e9df3`。
- 本批包含更新说明、输入占位、状态栏、表情手势和菜单、收藏与备份布局、消息媒体稳定性、
  EPUB 全书页码与跨章节连续翻页、单行阅读器工具栏及 PDF 翻页修正。
  新增 400 张 Google Noto 普通动画（原始 WebP，CC BY 4.0），未新增合集，露骨色情素材未纳入。
- 本地构建、68 个文件的 529 项测试及 30 个浏览器入口分段通过；Chrome / WebKit 专项、
  触摸跟手与状态栏画布像素检查通过；iPhone / iOS 27 / Safari 真机未验证。
  [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34290709451) 通过；
  [精确 main CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34290750485) 首次贴纸搜索超时，
  同树 PR 及 CI 同版浏览器本地复测通过后重跑失败作业，attempt 2 全部成功。
- 固定入口一次实际发布成功，外层核对精确回执；总耗时 182,868ms，服务器发布 136 秒。
  发布目录 `/opt/quiet-room/git-releases/20260908T235336Z-ab3c04ef49d1`，已校验冷归档
  `/opt/quiet-room/backups/predeploy/data-20260908T235336Z-ab3c04ef49d1.tar.gz`。
- 公开素材批次 `noto-gifs-20260909` 事务新增 400、跳过 0，生产已上架动画 500、合集 30。
  400 份新增原图共 132,633,304 字节，逐份 SHA-256、批次标记及数据库 quick_check 均通过。
  导入前停机冷归档 `/opt/quiet-room/backups/expression-import-20260909T000026Z-ab3c04ef49d1/data.tar.gz`
  已校验；未同步测试数据库。SQLite 快照及只读挂载校验曾失败并自动恢复服务，改用既有冷归档后导入成功，
  后置校验在运行容器中以数据库只读模式续做，未重复导入或再次发布。
- 最终独立 `READBACK_OK` 耗时 2,614ms，SHA、镜像、HTTPS 产物与 WebSocket 一致，维护门不存在。
  应用健康，备份运行且无健康探针；实际镜像为
  `sha256:92020cd6ca1afbb0038eee77357e4f4abdc9b2ee1b3b164cb6526b59152b4f31`。
  后台、通话与 TURN 未启用。公共 Git 目录证据
  `quiet-room-readback/20260909T000204069Z-ab3c04ef49d1-success.json`。
  上一批已知的在线逻辑备份附件索引异常未在本批修复，不将冷归档和容器运行记为在线逻辑备份成功。
  对账在独立工作树完成，文档合并不触发再次部署。

## 历史线上发布记录（2026-09-09 06:27）

- 日期：2026-09-09（Asia/Shanghai）；服务器批次 `20260908T221713Z`，最终独立回读于 06:27:35 成功。
  应用提交 `46e4b77fee27df1ad30cb32cf4a45e1fd01186d0`，版本 `2026.09.09.4`。
  用户明确授权本批修复、合并和生产发布；自动审批要求精确 SHA 后，用户确认发布及公开表情库初始化。
  [PR #54](https://github.com/zdaiwmm/shui-IM/pull/54) head 为 `d3fd45121f65bfad60b0ee82f4da004d6d766993`。
- 本批同时纳入本机 main 已集成但此前未发布的表情资源库、文档阅读器和媒体控件。
  修正表情自动分页及安装合集管理、全屏展开与跨 tab 定位；逐屏文档阅读、滚动模式、翻页动画、搜索与封面；
  更新日志、回复焦点、照片连续退出、离线电流反馈和移动竖屏保护。产品与隐私边界见 [PRODUCT.md](PRODUCT.md)、
  [MEMES.md](MEMES.md)、[SECURITY.md](SECURITY.md)。Safari 不支持方向锁时采用横屏保护，不声称能锁定系统旋转。
- 本地构建、527 项单元/集成测试、30 个浏览器入口通过；进程组回收 `kill EPERM` 后分段续跑，
  不记为 check:full 单次零退出。Chrome 专项与 WebKit 阅读器、表情、照片和回复交互通过，
  移动/桌面截图及几何检查通过；iPhone / iOS 27 / Safari 真机未验证。
  [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34281004905) 与
  [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34282202538) 全部成功。
- 固定入口一次实际发布成功，外层核对精确成功回执；总耗时 135,289ms，服务器发布 107 秒。
  发布目录 `/opt/quiet-room/git-releases/20260908T221713Z-46e4b77fee27`；发布前冷归档
  `/opt/quiet-room/backups/predeploy/data-20260908T221713Z-46e4b77fee27.tar.gz` 已校验。
- 经用户授权，另以维护锁、停机冷归档及仓库原子初始化器完成公开素材入库：30 个已上架合集、100 张 GIF，
  883 份去重原图、56,948,375 字节，新增 130、跳过 0，完成标记与数量回查一致。
  使用仓库静态素材，未同步测试数据库；后续代码版本不自动导入测试后台新增资源。
  公开文件只读权限预检通过后才进入最终维护，初始化冷归档为
  `/opt/quiet-room/backups/predeploy/catalog-20260908T222618Z-46e4b77fee27.tar.gz`，未修改原始聊天数据。
- 初始化后独立 `READBACK_OK` 耗时 2,967ms，目标 SHA、批次、发布目录、HTTPS 健康与公开资源一致，
  WebSocket 连接成功，维护标记不存在。应用健康，备份运行且无健康探针；两者镜像为
  `sha256:2a6d5cab1098907f22cbb052db15943228e34acc3bee57970758279d3f3e55b5`。
  后台、通话与 TURN 未启用。脱敏证据为公共 Git 目录中的
  `quiet-room-readback/20260908T222732300Z-46e4b77fee27-success.json`。
- 初始化前在线逻辑备份报告附件索引不完整，未自动修复或删除数据；备份代码未变，索引异常仍需独立调查。
  上述冷归档校验不等于在线逻辑备份成功。早期 SSH 白名单问题由用户修复；公开素材权限失败事务未提交且服务已恢复，
  最终预检及初始化成功后再次完成生产回读。本机 main 原 HTTPS 来源已回读同一应用代码；
  发布后对账只修改文档，不触发再次部署。

## 历史线上发布记录（2026-09-09 00:22）

- 日期：2026-09-09（Asia/Shanghai）；服务器批次 `20260908T161957Z`，00:22:14 独立回读成功。
  应用提交 `01f7ab0b60aded47e04bef5e34e42ddb9300cade`，版本 ID `2026.09.08.6`。
  用户明确授权本轮 11 项修复优化、合并并发布，无需再次审核；精确目标在发布前展示。
  [PR #52](https://github.com/zdaiwmm/shui-IM/pull/52) head 为
  `c703adef6acf08445021dc7ae1733504f5cc8bbf`，从远端 `733e794` 构建，未包含本地专用调试工具。
- 统一五列表情容器、缩小定位图标与表情消息、清晰长按预览、录音热区动画、工具背景、
  保险箱浮动显隐、顶部自适应 toast；表情不自动进入保险箱；文件阅读器被拦截时静默停留。
  跨版本说明按历史记录合并去重。新加密表情标记须所有活动设备更新，旧自定义图片不推测分类；
  真实后台与原始附件校验继续生效。详见 [D-037](docs/context/decisions.md#d-037表情呈现文件阅读器与跨版本说明)。
- 本地构建、518 项单元／集成测试通过，28 个浏览器入口分段续跑通过，不记为 check:full 单次零退出。
  WebKit 表情／文件／系统界面、原生 WebRTC／通话 UI、移动及桌面截图通过；本轮无 iPhone 真机通过证据。
  [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34248542602) 和
  [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34249429553) 均成功。
- 固定入口一次成功，`DEPLOY_OK`、`DEPLOY_VERIFIED` 与隔离克隆精确回执一致；总耗时 582,322ms
  （含等待 CI 399,755ms），服务器发布 73 秒。发布目录
  `/opt/quiet-room/git-releases/20260908T161957Z-01f7ab0b60ad`，冷备份
  `/opt/quiet-room/backups/predeploy/data-20260908T161957Z-01f7ab0b60ad.tar.gz` 已校验。
- 独立 `READBACK_OK` 耗时 2,816ms：目标 SHA、批次和发布目录匹配，维护标记不存在；
  应用运行且健康，备份运行且无健康探针，两者镜像均为
  `sha256:372b94b8e538d3c3c269a8b34233923addcb9085a8ea0a696a2a27719f203be5`。
  HTTPS 健康三项全 true，首页、Service Worker、JS、CSS 与 preload 摘要匹配容器，WebSocket 成功。
  后台、通话和 TURN 未启用。
- 本机 main 以 `d650fe8` 集成并保留本地调试工具；可信 HTTPS 源码和健康后端回读通过。
  对账在不含部署配置的第二个独立工作树完成，文档提交不触发再次部署；共享源目录未提交改动保留。

## 历史线上发布记录（2026-09-08 23:28）

- 日期：2026-09-08（Asia/Shanghai）；服务器批次 `20260908T152725Z`，23:28:44 独立回读成功。
  应用提交 `9728183734c602f3602a07cbdcac4643501cb6ed`，版本 ID `2026.09.08.5`。
  用户本轮明确授权修复输入框键盘故障、合并并发布生产，无需再次审核。
  [PR #49](https://github.com/zdaiwmm/shui-IM/pull/49) head 为
  `8a8b205c7fdae88747c4c600be767a268a3c3ffd`；主线期间仅新增上一版文档对账，已核对应用文件一致。
- 空输入框短按改在 `touchend` 同步聚焦，保留鼠标释放、长按录音和取消行为；
  处理 `pointerup` 后隐式丢失捕获的事件顺序。WebKit 真实触摸对比确认旧版在 `pointerup` 聚焦、
  新版在 `touchend` 聚焦。未修改密码学、存储、键盘布局 CSS 或服务器发布程序。
- 本地 `npm run check:full` 单次通过构建、514 项单元／集成测试和 28／28 浏览器入口
  （浏览器总计 410.00 秒）。[PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34242462548)
  及[精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34243283577) 均成功。
  USB iPhone16,1 / iOS 27.0 可连接，但当时处于浏览器连接错误页；本次没有真机键盘通过证据。
- 首次发布在 `stop-containers` 阶段检测到旧容器仍运行，固定程序回滚成功；未进入冷备份及
  数据替换阶段。独立 `READBACK_OK` 确认旧版 `cf95d2d` 健康（3,289ms），再只读检查容器停止／退出事件。
  对同一精确 SHA 的一次有限重试成功，未修改发布入口或 helper。该停止状态时序问题保留为运维观察项。
- 成功重试取得 `DEPLOY_OK`、`DEPLOY_VERIFIED` 并由外层核对精确回执；入口耗时 155,296ms，
  服务器阶段 48 秒。发布目录 `/opt/quiet-room/git-releases/20260908T152725Z-9728183734c6`，
  冷备份 `/opt/quiet-room/backups/predeploy/data-20260908T152725Z-9728183734c6.tar.gz` 已校验。
- 独立 `READBACK_OK` 耗时 2,734ms：SHA、发布目录和镜像一致，维护标记不存在；
  应用运行且健康，备份运行且无健康探针，镜像为
  `sha256:9c1136b6fcb399a0ca996386e93399a196689699b619892b9e4de7320ae8f461`。
  HTTPS 健康三项全 true；首页、Service Worker、JS、CSS 与 preload 摘要匹配容器，WebSocket 成功。
  后台、通话和 TURN 未启用。本机 main `ff61522` 已集成，可信 HTTPS 源码和后端健康回读通过。
- 对账使用不含部署配置的独立工作树；文档提交不触发再次部署。既有四个未提交文件未纳入。

## 历史线上发布记录（2026-09-08 23:03）

- 日期：2026-09-08（Asia/Shanghai）；服务器批次 `20260908T150136Z`（23:01:36），
  23:03:39 独立回读成功。应用提交 `cf95d2dfb4b3169c8affef38f27db1c0cbee67fb`，
  版本 ID `2026.09.08.4`。用户本轮明确授权合并近期完成分支、推送 main 并自行发布，无需再次确认。
  [PR #48](https://github.com/zdaiwmm/shui-IM/pull/48) head 为
  `f9cabc5def84be08736c7d6138a59423f83121e9`，合并后文件树与该候选完全一致。
- 包含键盘修复 `4f65f77`、模糊位图 `744fd1d`、标题栏、相册与图片属性，以及
  贴纸/GIF `f3778bd`、聊天工具/附件收藏/输入框录音 `1fc84d4`。
  键盘核心模块、视口运动模块与原布局 CSS 相对本机基线 `83dd21e` 逐字节不变。
  合并修复空输入框录音释放重复聚焦，以及页面过渡的临时坐标覆盖历史阅读位置；
  保护仅用于保存位置恢复，普通分页仍允许聚焦输入框回到最新消息。
- [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34239954968) 与
  [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34240917913) 全部成功。
  最终候选本地 `CI=1 npm run check:full` 单次通过构建、514 项单元／集成测试和
  28／28 浏览器入口（315.16 秒）；原生通话、通话 UI、WebKit 聊天工具与系统界面专项通过。
  CI 补装实际需要的 WebKit；浏览器入口计数、对话框聚焦夹具与浮点高度断言已同步。
  没有新增真机验收，既有换行偶发闪动暂缓项继续保留。
- 固定 `publish.mjs --sha` 返回精确 `DEPLOY_OK`／`DEPLOY_VERIFIED`，外层核对回执成功。
  入口耗时 632,034ms（含等待 main CI 420,120ms），服务器阶段 93 秒。
  发布目录 `/opt/quiet-room/git-releases/20260908T150136Z-cf95d2dfb4b3`，已校验冷备份
  `/opt/quiet-room/backups/predeploy/data-20260908T150136Z-cf95d2dfb4b3.tar.gz`。
- 独立 `READBACK_OK` 耗时 2,990ms：线上 SHA、批次、发布目录一致，维护标记不存在；
  应用运行且健康，备份运行且无健康探针，二者实际镜像均匹配
  `sha256:df76d19c62fec31c935ab646e89666bf3e342c4ad46ac59fa59ea2544e54a3b0`。
  HTTPS 健康三项全 true；首页、Service Worker、JS、CSS 与 preload 摘要匹配容器，
  新建 WebSocket 连接成功。`admin-enabled=0`、`calls-enabled=0`，TURN 不存在。
  未读取真实消息、附件或备份内容；发布前旧版本为 `18e07b08e3c1422ac693a7f98a6a66ac1277ef85`。
- 本机 main 保留并行完成的 iPhone 调试工具 `b15a453`，以 `8f6a753` 集成此应用。
  前后端 cwd 均为 `/Users/zhouding/quiet-room-local-main`，原可信 HTTPS 来源健康与新源码回读通过。
  原开发目录四个未提交文件未纳入。对账在不含部署配置的独立文档工作树完成，文档不触发重新部署。

## 历史线上发布记录（2026-09-08 14:02）

- 日期：2026-09-08（Asia/Shanghai）；服务器批次 `20260908T060001Z`（14:00:01），
  14:02:06 独立回读成功。用户确认的精确应用提交为
  `18e07b08e3c1422ac693a7f98a6a66ac1277ef85`，版本 ID `2026.09.08.3`。
  [PR #46](https://github.com/zdaiwmm/shui-IM/pull/46) 的 head 为
  `60d0bcd1b83d6471b4fc2dd265e2e16c728acec4`。发布提交也包含已合并的
  [PR #44](https://github.com/zdaiwmm/shui-IM/pull/44) 工作流文档，应用与测试文件和候选一致。
- 本次修复聊天进入保险箱、设备管理、备份与恢复及返回时重复淡入造成的闪烁；
  聊天图片、视频封面、相册缩略图和聊天遮挡背景统一为 48px 模糊。原图、显露手势、
  附件校验、权限和密钥边界保持原契约。来源提交为 `8b35afac605c717a2a433c489c810c6adc55a15e`
  与 `94714618c77533035cc35419adb258fd49383e1a`，均为本次应用提交祖先。
- [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34187013152) 与
  [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34187412121) 全部成功，
  包含两组浏览器、原生通话、依赖审计、凭据扫描及完整汇总。本地最终组合
  `npm run check:full` 通过 58 个文件、473 项测试和 24／24 浏览器入口（292.01 秒）；
  WebKit 页面切换、原生通话和通话界面专项也通过。没有新增真机验收。
- 固定 `publish.mjs --sha` 返回精确 `DEPLOY_OK`／`DEPLOY_VERIFIED`，外层核对成功回执。
  入口耗时 111,670ms，隔离发布与入口回读 78,791ms，服务器阶段 64 秒。
  发布目录 `/opt/quiet-room/git-releases/20260908T060001Z-18e07b08e3c1`，已校验冷备份
  `/opt/quiet-room/backups/predeploy/data-20260908T060001Z-18e07b08e3c1.tar.gz`。
- 独立 `READBACK_OK` 耗时 2,759ms：线上提交、批次和发布目录一致，维护标记不存在；
  应用运行且健康，备份运行且无健康探针，两者实际镜像均匹配目标
  `sha256:b0ecc02159d7ace38cc15f15f555b3ba16490a047c8566f7a9cd7592fc7d32bc`。
  HTTPS 健康三项全为 true；首页、Service Worker、应用 JS、CSS 和 preload 与容器产物摘要一致，
  独立 WebSocket 连接成功。`admin-enabled=0`、`calls-enabled=0`，TURN 不存在。
  未读取真实消息、附件或备份内容。发布前预检确认旧版本为 `a493aa06459c86a89049978e1df218245cce3836`。
- 对账在不含部署配置的独立文档工作树完成；文档提交不代表应用再次部署。

## 历史线上发布记录（2026-09-08 12:13）

- 日期：2026-09-08（Asia/Shanghai）；服务器批次 `20260908T041211Z`（12:12:11），
  12:13:56 独立回读成功。用户明确授权本次修复合并并发布生产；目标应用提交为
  `a493aa06459c86a89049978e1df218245cce3836`，版本 ID `2026.09.08.2`。
  [PR #43](https://github.com/zdaiwmm/shui-IM/pull/43) 的精确 head 为
  `b49af39189ec1f95178aa370685fc9a5baae6b1a`，合并后文件树与候选一致。
- 本次修复分页外旧消息回执反复请求空同步，以及空同步重建相册、返回动画期间误重开
  退场相册的问题。旧回执从本机加密历史读取，签名、消息绑定和角色校验继续有效；
  历史缺失失败关闭，不跳过回执或重复推进 MLS。没有新增真机验收。
- [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34185394350) 与
  [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34185773418)
  全部成功，包含构建、两组浏览器、原生通话、依赖审计、凭据扫描与完整汇总。
  修复本地 `npm run check:full` 通过 58 个文件的 473 项单元／集成测试及
  24／24 浏览器入口（289.24 秒）；版本说明变更后构建与更新提示专项也通过。
- 固定 `publish.mjs --sha` 返回精确 `DEPLOY_OK`／`DEPLOY_VERIFIED`，外层成功核对回执。
  总耗时 387,651ms，其中等待 main CI 297,569ms、隔离发布与入口回读 74,702ms，
  服务器阶段 62 秒。发布目录 `/opt/quiet-room/git-releases/20260908T041211Z-a493aa06459c`，
  已校验冷备份 `/opt/quiet-room/backups/predeploy/data-20260908T041211Z-a493aa06459c.tar.gz`。
- 独立 `READBACK_OK` 耗时 3,108ms：线上提交、批次和发布目录一致，维护标记不存在；
  应用运行且健康，备份运行且无健康探针，二者实际镜像均匹配目标
  `sha256:7bc15bbfba26b8101ff15b57f7569fc2c19aefef9f33f2a754c466c5e19dec7b`。
  HTTPS 的 `ok`／`database`／`storage` 全为 true；首页、Service Worker、应用 JS、CSS
  和 preload 与容器产物逐字节摘要一致，独立 WebSocket 连接成功。
  `admin-enabled=0`、`calls-enabled=0`，TURN 不存在。未读取真实消息、附件或备份内容。
- 发布前只读预检确认旧应用为 `0d835dc78030e9f9ba8ef7d25af36e63314ada13`。
  发布后对账在不含部署配置的独立文档 worktree 完成；文档提交不代表再次部署。

## 历史线上发布记录（2026-09-08 11:20）

- 日期：2026-09-08（Asia/Shanghai）；服务器批次 `20260908T031931Z`（11:19:31），
  11:20:53 独立回读成功。用户确认的应用提交为
  `0d835dc78030e9f9ba8ef7d25af36e63314ada13`，版本 ID `2026.09.08.1`，
  [PR #41](https://github.com/zdaiwmm/shui-IM/pull/41) 的 head 为
  `527a94435e84b4fa70386f9344216c60f91f9142`。
- 本批发布已在 main 的 iPhone 键盘跟随、输入区域定位、可续传附件提醒修复及固定发布入口，
  同时更新版本 ID，使旧客户端识别新版本。原共享目录四个未提交文件未纳入。
  本轮没有新增真机验收，既有列表末尾闪动等缺口继续保留。
- [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34182031335) 与
  [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34182411954)
  全部成功，包含两组浏览器、原生通话、依赖审计、凭据扫描与完整汇总。
  候选本地 `npm run check:full` 通过 58 个文件、473 项单元／集成测试、24／24 浏览器入口
  （287.35 秒）；首次受限运行因本地端口 `EPERM` 失败，获端口权限后的完整重跑通过。
- 本次实时预检回报生产为 `a2fa6336f9ff080c71442ea9b53d283961044c28`，与上一轮较早的
  `fd7a8ab` 快照不同；该预检只证明当时运行 SHA，不补造中间版本的独立发布证据。
- 固定 `publish.mjs --sha` 入口返回精确 `DEPLOY_OK`／`DEPLOY_VERIFIED`，外层成功核对回执。
  总耗时 94,003ms，隔离发布与入口回读 73,544ms，服务器发布 60 秒。发布目录
  `/opt/quiet-room/git-releases/20260908T031931Z-0d835dc78030`，已校验冷备份
  `/opt/quiet-room/backups/predeploy/data-20260908T031931Z-0d835dc78030.tar.gz`。
- 独立 `READBACK_OK` 耗时 2,748ms：线上 SHA、批次和发布目录一致，维护标记不存在；
  应用运行且健康，备份运行且无健康探针，二者镜像均为
  `sha256:3862fecef4e3d6b1629b95dba829829e146e4e765c6352b28833fef24e8e1c65`。
  HTTPS 的 `ok`／`database`／`storage`、公开与容器产物逐字节摘要和 WebSocket 均通过。
  `admin-enabled=0`、`calls-enabled=0`，TURN 不存在。检查未读取真实消息或备份内容。
- 对账在不含部署配置的独立文档 worktree 完成，文档提交不代表再次部署。

## 上次线上发布记录（2026-09-07 08:57）

- 日期：2026-09-07（Asia/Shanghai）；服务器批次 `20260907T005618Z`（08:56:18），
  08:57:28 独立回读成功。应用提交 `fd7a8ab7732afff98c4f0a6a3b60c31ea67bf213`，由
  [PR #37](https://github.com/zdaiwmm/shui-IM/pull/37) 合并，候选 head
  `5125c383b1ba990000aeb62a4b6868d9c8b1e81e`。
- 本批上线首次加入与新增设备绑定的 WebAuthn 回焦续接、图片边缘缩放和回复左滑阻尼、备份与
  恢复页视觉层级、蓝牙音频授权交接，以及 iOS 发送滚动期间固定栏定位和延迟视口回调抑制。
  离线密文入队、消息／MLS 原子持久化、普通重试密文复用、设备历史、恢复权限和原始附件校验
  边界保持不变。
- 用户提供的 iPhone／iOS 27／Safari 专项真机回归覆盖多行输入、单行／多行发送和输入框高度
  复位期间的标题栏与输入工具栏稳定；本机调试后端没有既有房间授权，因此不证明消息真实网络
  送达。首次加入／设备绑定修复后的真机复测、Tesla 蓝牙、Android 和其他系统表面仍未验证。
- 精确 main 的[完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34050348842)全部成功，
  通过构建和单元／集成测试、两组浏览器回归、原生通话、凭据扫描、文档检查、生产依赖审计、
  `Full application verification` 与最终 `verify`。各来源工作树的本地 `npm run check:full`
  证据见状态页，不能替代该精确 main CI。
- 固定入口 `node scripts/publish.mjs --sha fd7a8ab7732afff98c4f0a6a3b60c31ea67bf213`
  返回精确 `DEPLOY_OK`、`DEPLOY_VERIFIED`，外层回执核对成功。入口总耗时 92,173ms，其中
  隔离发布与入口回读 73,333ms；服务器发布 59 秒，获取源码 5 秒、构建镜像 13 秒、维护门
  1 秒、停止容器 1 秒、冷备份 6 秒、启动及健康等待 31 秒、门内验证 1 秒。发布目录
  `/opt/quiet-room/git-releases/20260907T005618Z-fd7a8ab7732a`，已校验冷备份
  `/opt/quiet-room/backups/predeploy/data-20260907T005618Z-fd7a8ab7732a.tar.gz`。
- 08:57:28 独立只读回读返回 `READBACK_OK`，总耗时 2,987ms：线上 SHA、批次和发布目录一致，
  维护标记不存在；应用运行且健康，备份容器运行且无健康探针；应用与备份实际镜像均匹配
  `sha256:4b52b219a0cfad66da1a1aca4dd0f54d90056f3fa0b55c7be72476d7f2be9972`。HTTPS 的 `ok`、
  `database`、`storage` 均为 true，首页、Service Worker、版本化公开／容器产物和公开 WebSocket
  均通过；`admin-enabled=0`、`calls-enabled=0`，TURN 不存在。检查未读取真实消息、附件或备份
  内容；公开高安全声明仍受 `PRODUCTION_SECURITY_GATE.md` 阻塞。
- 发布后在不带部署配置的第二个独立 worktree 对账本记录与状态页；文档 PR 不代表再次部署。

## 上次线上发布记录（2026-09-06 21:03）

- 日期：2026-09-06（Asia/Shanghai）；服务器批次 `20260906T130200Z`（21:02:00），
  21:03:09 独立回读成功。应用提交 `fc3c0cdd28f5acac81f32e30b8c57b28536b0f2c`，由
  [PR #35](https://github.com/zdaiwmm/shui-IM/pull/35) 合并，候选 head
  `50f33a05e0645fc4097b30da258e429c06e1d9bb`。
- 本批修复多行输入和发送时的聊天布局抖动：输入栏按底边定位，输入框高度、消息插入与列表
  位移由同一逐帧动画驱动，标题栏和输入工具栏保持固定；连续组词、伸展途中发送、多行发送后
  复位及阅读旧消息锚点均从当前可见位置衔接。消息／MLS 原子持久化、普通重试密文复用、设备
  历史、恢复和原始附件校验边界不变。
- 最终本地 `npm run check:full` 通过构建、54 个测试文件／454 项单元集成及 24／24 个 Chromium
  浏览器入口（265.30 秒），WebKit 输入栏专项也通过。PR 首轮
  [CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34033689900)的浏览器第 1 组暴露既有图库
  返回用例在滚动账务提交前读取基线的竞态；产品断言保持不变，夹具等待两个动画帧后再记录
  基线。修订后的 [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34034272592)
  和精确 main [完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34034568250)全部成功。
- 固定入口 `node scripts/publish.mjs --sha fc3c0cdd28f5acac81f32e30b8c57b28536b0f2c`
  返回精确 `DEPLOY_OK`、`DEPLOY_VERIFIED`，外层核对成功。入口总耗时 362,808ms，其中等待
  main CI 276,063ms、隔离克隆 7,804ms、部署与入口回读 71,883ms；服务器部署 58 秒，获取
  源码 4 秒、构建镜像 15 秒、停止容器 1 秒、冷备份 6 秒、启动及健康等待 31 秒、门控验证
  1 秒。发布目录 `/opt/quiet-room/git-releases/20260906T130200Z-fc3c0cdd28f5`，已校验冷备份
  `/opt/quiet-room/backups/predeploy/data-20260906T130200Z-fc3c0cdd28f5.tar.gz`。
- 21:03:09 独立只读回读返回 `READBACK_OK`，总耗时 2,661ms：线上 SHA、批次和目录一致，
  维护标记不存在；应用运行且健康，备份容器运行且无健康探针；应用与备份实际镜像均匹配
  `sha256:1dd0dbdd60dec11d8ec7c92c917e61a4c1afb88ba868632739d6fc27def9762b`。HTTPS 健康、
  首页、Service Worker、版本化公开／容器产物和公开 WebSocket 均通过；`admin-enabled=0`、
  `calls-enabled=0`，TURN 不存在。检查未读取真实消息、附件或备份内容；真实 iPhone／Android、
  长期运维和独立安全审计仍未验证。
- 首次从不带部署配置的任务 worktree 调用固定入口时，预检因缺少 `serverHost` 在 24ms 内阻断，
  未进入任何生产阶段；随后从已有配置的原始工作区对同一精确 SHA 执行成功。回读后在不带部署
  配置的独立 worktree 对账本记录与状态页；文档 PR 不代表重新部署。

## 上次线上发布记录（2026-09-06 19:37）

- 日期：2026-09-06（Asia/Shanghai）；服务器批次 `20260906T113628Z`（19:36:28），
  19:37:32 独立回读成功。应用提交 `981b21612b16bc5b9d1e4007ed051f17a3170256`，由
  [PR #31](https://github.com/zdaiwmm/shui-IM/pull/31) 集中合并用户可见改动，
  [PR #33](https://github.com/zdaiwmm/shui-IM/pull/33) 补齐生产 Docker 构建所需的
  `release.json`；两者之间的 PR #32 仅对账上一批发布文档。
- 本批上线遮蔽长按后的 Safari 静默焦点观察、回复手势可见宽度上限、相册翻页与缩放归位、
  已验证密文媒体缓存、语音录制文案与消息时间对比度、textarea 与聊天布局同步动画，以及
  `release.json` 驱动的 Service Worker 新版本广播、聊天更新条和有序版本说明。消息／MLS
  原子持久化、普通重试密文复用、设备历史、恢复和原始附件校验边界不变。
- PR #31 的[完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34029235057)与 PR #33 的
  [完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34029933055)均成功。本地集中组合
  `npm run check:full` 通过 54 个测试文件／453 项单元集成及 24／24 个浏览器入口；Docker
  修复后 `npm run check` 通过 54 个文件／454 项测试。精确 main 的
  [完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34030231719)首次仅浏览器第 1 组的
  图库返回聊天锚点时序断言失败；同一源码树此前 PR CI 已通过，且并行进入 main 的变更仅为
  文档。读取日志后只重跑该 SHA，浏览器两组、完整应用汇总与最终 `verify` 全部成功。
- 首次尝试发布前一合并提交 `624abe606674140b0c3de5a44043c8b273ad5e02` 时，Docker 构建
  因未复制 `release.json` 在 TypeScript 阶段失败；发布停在 `build-image`，尚未进入维护门、
  停容器、冷备份或流量切换，生产未变化。修复经新 PR 和新 main SHA 的完整 CI 后才重新执行
  固定入口，没有盲目重发失败 SHA。
- 固定入口 `node scripts/publish.mjs --sha 981b21612b16bc5b9d1e4007ed051f17a3170256`
  返回精确 `DEPLOY_OK`、`DEPLOY_VERIFIED`，外层核对成功。入口总耗时 88,711ms，其中隔离
  发布与入口回读 69,888ms；服务器部署 56 秒，获取源码 5 秒、构建镜像 13 秒、停止容器 1 秒、
  冷备份 5 秒、启动及健康等待 31 秒。发布目录
  `/opt/quiet-room/git-releases/20260906T113628Z-981b21612b16`，已校验冷备份
  `/opt/quiet-room/backups/predeploy/data-20260906T113628Z-981b21612b16.tar.gz`。
- 19:37:32 独立只读回读返回 `READBACK_OK`，总耗时 2,794ms：线上 SHA、批次和目录一致，
  维护标记不存在；应用运行且健康，备份容器运行且无健康探针；实际镜像匹配
  `sha256:0d8bc95ce285143a9cffe6dfa82dafd4300ef643ae9afe14ca8a1f286e9b17ff`。HTTPS 健康、
  首页、Service Worker、版本化公开／容器产物和公开 WebSocket 均通过。检查未读取真实消息、
  附件或备份内容；真实 iPhone／Android、长期运维和独立安全审计仍未验证。
- 回读后在不带部署配置的第二个独立 worktree 对账本记录与状态页；文档 PR 不代表重新部署。

## 上次线上发布记录（2026-09-06 19:10）

- 日期：2026-09-06（Asia/Shanghai）；服务器批次 `20260906T110806Z`（19:08:06），
  19:10:59 独立回读成功。应用提交 `b2c1b65e6a3ee80dcd6eb4b158e3e8182e2f0e49`，由
  [PR #30](https://github.com/zdaiwmm/shui-IM/pull/30) 于 19:02:50 merge 合并，候选 head
  `6855fa5e7a42a6065e8c1fec7cef04c304ce3ea9`；合并前后文件树一致。
- 本批增加交付前主线同步、任务分支推送和共享交接登记规则，以及默认只检查、按精确 SHA
  条件执行的开发资源清理脚本。未修改聊天运行时代码、生产 helper 或安全契约；登记仍由 agent
  执行，未实现自动领取队列、后台持续集成或自动模型切换。
- [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34028794067) 与
  [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34029104686) 全部成功。
  本地最终 `npm run check:full` 通过 53 个文件／447 项单元集成及 23／23 个浏览器入口，
  浏览器总计 254.60 秒；26 项清理专项只在临时仓库测试。CI 另通过通话、凭据扫描、
  生产依赖审计及完整汇总。
- 固定 `publish.mjs --sha b2c1b65e6a3ee80dcd6eb4b158e3e8182e2f0e49` 返回精确 `DEPLOY_OK` 与
  `DEPLOY_VERIFIED`，外层与独立读取的隔离副本回执均匹配。总耗时 344,208ms，其中等待
  main CI 254,826ms、克隆 7,747ms、部署与入口回读 74,847ms；服务器部署 61 秒。
  发布目录 `/opt/quiet-room/git-releases/20260906T110806Z-b2c1b65e6a3e`，已校验冷备份
  `/opt/quiet-room/backups/predeploy/data-20260906T110806Z-b2c1b65e6a3e.tar.gz`。
- 固定独立回读返回 `READBACK_OK`，耗时 2,457ms：维护标记不存在，应用运行且健康，
  备份运行且无健康探针；实际 Image ID 均匹配
  `sha256:e9b6d54e3ed5bb03b5f8efacd008de075c6433dbbdf7d9bdc7a649a781bd75c3`。
  HTTPS 三项健康均为 true；首页、Service Worker、应用 JS/CSS 与 preload 产物和容器一致，
  公开 WebSocket 新连接成功。`admin-enabled=0`、`calls-enabled=0`；不外推真机或独立审计。
- 首次独立回读所有远端检查通过，但在 linked worktree 的 `.git` 文件下保存证据失败。
  随后在已有精确发布克隆补齐锁定的生产依赖，仅重跑独立回读并取得成功证据；没有再次部署。
  该兼容问题保持待修复，操作要求见本页回读入口说明。
- 发布记录在独立文档 worktree 对账，不携带部署配置，不因文档合并重新发布。
  当前任务仍活跃且开发目录含依赖/构建缓存，按清理规则保留本任务开发资源；不清理其他会话。

## 上次线上发布记录（2026-09-06 17:09）

- 日期：2026-09-06（Asia/Shanghai）；`deployed-at=20260906T090746Z`（17:07:46 发布批次），
  17:09:06 前完成独立回读。应用版本 `e359476ce6bffee85ae355bdf93b34b14a544dc2`，由
  [PR #28](https://github.com/zdaiwmm/shui-IM/pull/28) 于 17:01:04 以 merge commit 合并；
  合并前冻结 head 为 `f3b763d4aa9c12a0ecbae235cec7be5932ab7397`，合并提交第二父树与
  head 树逐字节一致。用户明确授权向私有仓库推送、创建 PR、合并并发布到正式来源。
- [PR #28 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34023207250) 与
  [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34023450500) 均成功：
  构建、52 个测试文件／421 项单元集成、两组共 23 个浏览器入口、原生通话、凭据扫描、
  生产依赖审计及 `Full application verification`／`verify` 汇总全部通过。本地最终组合
  `npm run check:full` 从头通过，浏览器汇总 254.96 秒；合并期间暴露的回复手势／消息删除
  竞态夹具已按 window 级松手监听修正，定向和完整套件均通过。自动化不替代真实 iPhone 验收。
- 本次集中纳入：通行密钥回焦与遗留请求中止、聊天媒体准备阶段和默认遮蔽、图片查看器适配
  与手势、松手前持续跟随的左滑回复、可回拖的语音发送／取消反馈，以及任务隔离规则和独立
  只读生产回读入口。早先已由 PR #26 合并的 patch 等价遮蔽激活提交未重复引入。消息／MLS
  原子持久化、普通重试密文复用、设备历史、原始附件校验、恢复与创建者权限边界不变。
- 固定入口 `node scripts/publish.mjs --sha e359476ce6bffee85ae355bdf93b34b14a544dc2`
  从独立浅克隆执行，再次核对 GitHub main 与上述最新完整 CI；服务器返回精确 `DEPLOY_OK`，
  外层核对回执并返回 `DEPLOY_VERIFIED`。入口总耗时 95,986ms：预检 5,962ms、核对 main
  1,419ms、CI 复核 4,159ms、隔离克隆 8,163ms、隔离发布及入口回读 76,277ms。服务器阶段
  总计 62 秒，其中获取源码 5 秒、构建镜像 19 秒、维护门 1 秒、冷备份 5 秒、启动及健康等待
  32 秒，分项有嵌套。
- 发布目录 `/opt/quiet-room/git-releases/20260906T090746Z-e359476ce6bf`；已校验冷备份
  `/opt/quiet-room/backups/predeploy/data-20260906T090746Z-e359476ce6bf.tar.gz`。
- 17:09:06 前由本版本新增的固定只读入口取得 `READBACK_OK`，总耗时 2,679ms：版本、批次、
  目录一致且维护标记不存在；应用容器运行且健康，备份容器运行且没有健康探针；两者 Image ID
  与目标镜像均为 `sha256:9bd4fafb734a4c4280511500c0801c576d1969f80b2292c7ce145c85daabb205`。
  HTTPS `ok`／`database`／`storage` 全为 true；首页、`/sw.js`、
  `/assets/app-Co95iXoj.js`、`/assets/app-DJkFQLSk.css` 与 preload 脚本和运行容器产物逐字节
  一致，公开 WebSocket 新连接成功。检查未读取真实消息、附件或备份内容；结构化脱敏证据以
  0600 权限写入发布调用仓库的 `.git/quiet-room-readback/`。
- 本次回读 `admin-enabled=0`、`calls-enabled=0`，后台和 TURN 仍未启用。回读后在不带部署
  配置的独立文档 worktree 对账；该文档 PR 不代表重新部署。修复后真实 iPhone Safari、
  长期运维与独立安全审计边界保持不变。

## 上次线上发布记录（2026-09-06 13:38）

- 日期：2026-09-06（Asia/Shanghai）；`deployed-at=20260906T053714Z`（13:37:14 发布批次），
  13:38:29 独立回读完成。应用版本 `6cce8b017c98cf270729e28bfabae0ee3e551570`，由
  [PR #26](https://github.com/zdaiwmm/shui-IM/pull/26) 于 13:31:13 squash 合并；合并前功能
  提交为 `e579ea806ab6f1e422e1b349a0d1d6b5ccdedce9`。范围仅为遮蔽层长按进入验证页后，Safari
  偶发不弹系统密码验证的问题：遮蔽空闲期预读加密的 v3 保险箱包装，使受信长按完成后能在
  用户激活仍有效时同步发起 WebAuthn；实际解锁仍在生命周期锁内重新读取当前持久记录。
- [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34013956905) 与
  [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34014192269) 均成功：
  构建、52 个测试文件／419 项单元集成、两组共 23 个浏览器入口、原生通话、凭据扫描、
  生产依赖审计与 `Full application verification`／`verify` 汇总通过。本地最终
  `npm run check:full` 从头通过，浏览器汇总 250.01 秒；覆盖虚拟 CTAP2.1/PRF、Chromium、
  Playwright WebKit、系统表面和生命周期时序。真实 iPhone iOS 27 Safari 的系统验证弹窗
  仍待真机验收，自动化结果不外推为真机通过。
- 固定入口 `node scripts/publish.mjs --sha 6cce8b017c98cf270729e28bfabae0ee3e551570`
  从独立浅克隆执行，再次核对 GitHub main 与该 SHA 的最新完整 CI；服务器返回精确
  `DEPLOY_OK`，外层核对回执并返回 `DEPLOY_VERIFIED`。入口总耗时 88,183ms，隔离发布与
  入口回读 70,328ms；服务器部署总计 56 秒，其中获取源码 4 秒、构建镜像 14 秒、维护门
  1 秒、冷备份 5 秒、启动及健康等待 32 秒，分项有嵌套。
- 发布目录 `/opt/quiet-room/git-releases/20260906T053714Z-6cce8b017c98`；已校验冷备份
  `/opt/quiet-room/backups/predeploy/data-20260906T053714Z-6cce8b017c98.tar.gz`。
- 13:38:29 独立只读回读 `READBACK_OK`，总耗时 2,572ms：版本、批次和目录一致，维护标记
  不存在；应用容器运行且健康，备份容器运行、没有健康探针；两者 Image ID 与目标镜像均为
  `sha256:f05f256b587db9b4cc7d5691b5b93b90be60099ef9302003452f4e23f762e1cb`。
  HTTPS `ok`／`database`／`storage` 全为 true；首页、`/sw.js`、
  `/assets/app-CIOXv7kU.js`、`/assets/app-CmgLvIKV.css` 与 preload 脚本和容器产物逐字节
  一致，公开 WebSocket 新连接成功。检查未读取真实消息、附件或备份内容；
  `admin-enabled=0`、`calls-enabled=0`，TURN 仍未启用。
- 回读后在不带部署配置的独立文档 worktree 对账本记录和状态页；文档 PR 不代表重新部署
  应用。真实 iPhone/Android、长期运维与独立安全审计边界保持不变。

## 上次线上发布记录（2026-09-06 10:32）

- 日期：2026-09-06（Asia/Shanghai）；`deployed-at=20260906T023118Z`（10:31:18 发布批次），
  10:32:18 独立回读完成。应用版本 `f7c2f1daa41c00a107685750d4be62cc892c15f2`，由
  [PR #24](https://github.com/zdaiwmm/shui-IM/pull/24) 于 10:18:09 squash 合并。范围为录屏
  键盘白屏、标题抖动、收键盘时工具栏中途显现与输入区材质一致性；生命周期边界见 D-026。
- [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34005889972) 与
  [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/34006132442) 均成功：
  构建、51 个测试文件／413 项单元集成、两组共 23 个浏览器入口、原生通话、凭据扫描、
  生产依赖审计与 `Full application verification`／`verify` 汇总通过。本地最终
  `npm run check:full` 从头通过，浏览器汇总 251.43 秒；通话两项与 WebKit 前端生命周期、
  系统表面、回到底部专项另行通过。真实 iPhone/Android 仍未验收。
- 首次切换在停止容器后仍检测到备份容器运行，保护检查拒绝进入冷备份与新容器启动；
  返回 `ROLLBACK_OK`，没有创建该次冷备份或恢复数据。Docker 事件显示停止完成后由回滚
  重启旧容器；10:30:19 独立 `READBACK_OK` 确认旧 SHA、镜像、健康与产物一致。现有证据
  与停止状态同步的瞬时问题相符，但未证明根因。旧版状态明确后对同一 SHA 有界重试一次，
  保留全部安全检查；未改写 root helper，其摘要仍为
  `d95bbe225f593732d68bd555228c8ebf1cad29420988d9c40fb681cbfbaf78fe`。
- 第二次固定入口 `node scripts/publish.mjs --sha f7c2f1daa41c00a107685750d4be62cc892c15f2`
  返回精确 `DEPLOY_OK`、`DEPLOY_VERIFIED`，外层核对成功回执。总耗时 75,669ms，隔离发布
  与入口回读 56,109ms，服务器阶段 42 秒（停止检查通过、冷备份 5 秒、启动健康等待 31 秒）。
- 发布目录 `/opt/quiet-room/git-releases/20260906T023118Z-f7c2f1daa41c`；已校验冷备份
  `/opt/quiet-room/backups/predeploy/data-20260906T023118Z-f7c2f1daa41c.tar.gz`。
- 10:32:18 独立只读回读 `READBACK_OK`：版本、批次、目录一致，维护标记不存在；应用
  容器运行且健康，备份容器运行、没有健康探针；两者 Image ID 与目标镜像均为
  `sha256:a847d5f786daecc972df2988e1148f092de58fa0785308eea4913f8e2810ef41`。
  HTTPS `ok`／`database`／`storage` 全为 true；首页、`/sw.js`、
  `/assets/app-CX7MDSBJ.js`、`/assets/app-CmgLvIKV.css` 与 preload 脚本和容器产物
  逐字节一致，公开 WebSocket 连接成功。本机访问正式来源遭连接重置，因此公开 HTTPS
  与 WSS 探针从生产主机访问正式域名，独立于发布程序执行；不声称异网络客户端验证。
  未读取真实消息、附件或备份内容。`admin-enabled=0`、`calls-enabled=0`。
- 回读后在不带部署配置的独立文档工作树对账发布记录、状态页、D-026 与测试证据；
  文档 PR 不代表重新部署应用。真机与长期运维／独立安全审计边界保持不变。

## 上次线上发布记录（2026-09-05 18:08）

- 日期：2026-09-05（Asia/Shanghai）；服务器 `deployed-at=20260905T100553Z`（18:05:53
  发布批次），18:08 前完成独立回读。
- 应用版本：`2738893b395082504603d4fb0a6360e85d4c4a3f`。由
  [PR #22](https://github.com/zdaiwmm/shui-IM/pull/22) 于 17:59:04 squash 合并；合并前功能
  提交为用户明确批准推送的 `f50ab003fd917d910857adb92074cc0770ed3dfa`，后续仅补充浏览器
  时序、受信点击链路和可移植测试夹具。发布前重新读取并锁定合并后的精确 `main` SHA。
- [PR #22 最终完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33959213106) 与
  [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33959422621) 均成功；通过
  构建、51 个测试文件／402 项单元集成、两组共 23 个浏览器入口、原生通话、凭据扫描、
  生产依赖审计及 `Full application verification`／`verify` 汇总。此前三次 PR CI 分别暴露
  弹窗 URL 断言过早、异步解密后丢失浏览器用户激活以及 CI Chromium 没有内置 PDF 阅读器；
  产品实现改为在受信点击中先开系统阅读器窗口，随后才解密和校验，CI 阅读器夹具改用
  `text/plain`，PDF/JSON/文本白名单继续由单元测试覆盖，没有用应用内任意渲染器绕过边界。
- 冻结候选最终本地 `npm run check:full` 从头通过，包含 51 个测试文件、402 项测试和
  23／23 个浏览器入口，浏览器汇总 223.86 秒；系统阅读器、文件交互、视频与浏览器专项
  另在本机系统 Chrome 通过。自动化不能替代真实 iPhone/Android 对键盘、蓝牙录音、手势、
  系统验证弹窗和系统文件阅读器的验收。
- 固定入口 `node scripts/publish.mjs --sha 2738893b395082504603d4fb0a6360e85d4c4a3f`
  从独立浅克隆执行；服务器返回 `DEPLOY_OK`，外层核对精确回执并返回 `DEPLOY_VERIFIED`。
  发布入口总耗时 89,010ms，其中隔离发布及入口回读 70,373ms；服务器发布总计 57 秒，
  取源码 5 秒、构建镜像 14 秒、停止容器 1 秒、冷备份 5 秒、启动及健康等待 31 秒、门内验证
  1 秒，分项有嵌套。
- 发布目录为 `/opt/quiet-room/git-releases/20260905T100553Z-2738893b3950`，已校验冷备份为
  `/opt/quiet-room/backups/predeploy/data-20260905T100553Z-2738893b3950.tar.gz`。
- 独立只读生产回读返回 `READBACK_OK`：线上 SHA、批次和发布目录一致，维护标记不存在；
  应用容器运行且健康，备份容器运行且没有健康探针。两者实际 Image ID 均匹配目标镜像
  `sha256:070b2adae9261dca00d69c4e3c1220a6e140cd8d3ed7552c84cc0512a53df363`。
  HTTPS `ok`／`database`／`storage` 全为 true；首页、`/sw.js`、
  `/assets/app-B18y3jGk.css`、`/assets/app-CHnKAoOL.js` 和
  `/assets/modulepreload-polyfill-B5Qt9EMX.js` 与运行中容器产物逐字节一致，公开 WebSocket
  独立连接成功。检查未读取真实消息、附件或备份内容。
- 本次回读 `admin-enabled=0`、`calls-enabled=0`；后台和 TURN 仍未启用。真实 iPhone/Android
  动画手感、键盘/系统表面、蓝牙录音、系统阅读器差异与长期运维/独立审计待办不变。

## 上次线上发布记录（2026-09-05 13:48）

- 日期：2026-09-05（Asia/Shanghai）；服务器 `deployed-at=20260905T054846Z`（13:48:46
  发布批次），13:50 前完成独立回读。
- 应用版本：`434e5203dd0fbe504a1df8d8d8807395571d6755`。由
  [PR #20](https://github.com/zdaiwmm/shui-IM/pull/20) 于 13:43:09 squash 合并；合并前按
  `c4d79e6e01532b3e07a8a5e854e10965f6faf570` 精确 head 锁定。用户明确确认推送、合并和发布。
- [PR #20 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33947701146) 与
  [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33947937368) 均成功；通过
  构建、50 个测试文件／400 项单元集成、两组共 23 个浏览器入口、原生通话、凭据扫描、生产
  依赖审计及 `Full application verification`／`verify` 汇总。
- 冻结候选最终本地 `npm run check:full` 从头通过，浏览器汇总 200.55 秒；
  `npm run test:calls:e2e` 两项通过，WebKit 底部定位与前端生命周期专项通过。底部按钮专项在
  Chromium/WebKit 均保持键盘、选区和固定标题，22/46 帧动画仅读取目标布局 3 次；双端主流程
  实际长按语音播放器并完成本机删除。自动化不替代真实 iPhone/Android 验收。
- 固定入口 `node scripts/publish.mjs --sha 434e5203dd0fbe504a1df8d8d8807395571d6755`
  从独立浅克隆执行；服务器返回 `DEPLOY_OK`，外层核对精确回执并返回 `DEPLOY_VERIFIED`。
  总耗时 89,531ms：预检 5,621ms、核对 main 969ms、CI 复核 4,396ms、隔离克隆 7,536ms、
  隔离发布及入口回读 71,002ms。服务器发布总计 70,969ms，其中部署 57,644ms；取源码 4 秒、
  构建镜像 14 秒、维护门 1 秒、停止容器 1 秒、冷备份 5 秒、启动及健康等待 31 秒、门内验证
  1 秒，分项有嵌套。
- 发布目录为 `/opt/quiet-room/git-releases/20260905T054846Z-434e5203dd0f`，已校验冷备份为
  `/opt/quiet-room/backups/predeploy/data-20260905T054846Z-434e5203dd0f.tar.gz`。
- 独立只读生产回读返回 `READBACK_OK`：线上 SHA、批次和发布目录一致，维护标记不存在；
  应用容器运行且健康，备份容器运行且没有健康探针。两者实际 Image ID 均匹配目标镜像
  `sha256:020481276435bfc4190322b7713877c73e4b5c34947237130ffc7c1dce5a5470`。
  HTTPS `ok`／`database`／`storage` 全为 true；首页、`/sw.js`、
  `/assets/app-BQYeiGmm.css`、`/assets/app-BNsCx6Ck.js` 和
  `/assets/modulepreload-polyfill-B5Qt9EMX.js` 与运行中容器产物逐字节一致，公开 WebSocket
  独立连接成功。检查未读取真实消息、附件或备份内容。
- 本次回读 `admin-enabled=0`、`calls-enabled=0`；后台和 TURN 仍未启用。真实 iPhone/Android
  键盘帧率、手势、权限、播放器与长期运维/独立审计待办不变。

## 上次线上发布记录（2026-09-05 11:00）

- 日期：2026-09-05（Asia/Shanghai）；服务器 `deployed-at=20260905T030000Z`（11:00:00
  发布批次），11:06 前完成独立回读。
- 应用版本：`98aee2aa7491564d30c9a93cc3869c5f758610a3`。主体由
  [PR #17](https://github.com/zdaiwmm/shui-IM/pull/17) 于 10:27:30 squash 合并为
  `694cc06a1d3a0ce2ab3ca539c2c2bcf525185aa5`；跨字体测试夹具由
  [PR #18](https://github.com/zdaiwmm/shui-IM/pull/18) 于 10:49:49 squash 合并为最终应用
  SHA。用户明确确认推送、合并和发布该仓库；发布前重新读取 GitHub main 并锁定完整提交。
- [PR #17 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33938924491)、
  [PR #18 最终完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33939464149) 与
  [精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33940176339) 均成功。
  最终 main run 约 4 分钟，通过构建、50 个测试文件／400 项单元集成、两组共 23 个浏览器
  入口、原生通话、凭据扫描、生产依赖审计及 `Full application verification`／`verify` 汇总。
- 合并 PR #17 后的 main run
  [33939125012](https://github.com/zdaiwmm/shui-IM/actions/runs/33939125012) 仅因 Linux CJK/emoji
  字体回退下回应气泡后续位移为 4.920654296875px、夹具固定要求大于 8px 而失败；300ms
  FLIP、首帧零跳动、DOM 保留、最终移除和 reduced-motion 均满足。PR #18 把距离阈值改为
  兼容字体行框且仍排除无位移的值，未修改应用代码。其首次执行又在 Playwright 安装阶段
  长时间无进展后取消；同一提交重跑完整成功，没有用基础设施重跑掩盖测试失败。
- 冻结候选本地 `npm run check:full` 通过 50 个 Vitest 文件、400 项测试和 23／23 个浏览器
  入口，浏览器汇总 200.34 秒。夹具修正后定向 `node tests/frontend-lifecycle.e2e.mjs` 通过；
  最终精确 PR/main CI 提供 Linux Chromium 全量证据。自动化不能代替真实 iPhone/Android。
- 第一次固定入口在服务器调用前的隔离浅克隆阶段等待 120,011ms 后超时，总计 137,104ms；
  临时目录未形成 Git 仓库，生产仍为旧 SHA。随后同协议只读 `git ls-remote` 在 5.3 秒内
  成功，确认可安全重试。没有在结果不明或进入非只读阶段后重发。
- 成功固定入口 `node scripts/publish.mjs --sha 98aee2aa7491564d30c9a93cc3869c5f758610a3`
  从独立浅克隆执行；服务器返回 `DEPLOY_OK`，外层核对精确回执并返回 `DEPLOY_VERIFIED`。
  成功入口总耗时 145,543ms：预检 6,143ms、核对 main 819ms、CI 复核 4,694ms、隔离克隆
  61,664ms、隔离发布及入口回读 72,217ms。服务器阶段 58 秒：取源码 5 秒、构建镜像 15 秒、
  维护门 1 秒、冷备份 5 秒、启动及健康等待 31 秒、公开 WebSocket 1 秒；分项有嵌套。
- 发布目录为 `/opt/quiet-room/git-releases/20260905T030000Z-98aee2aa7491`，已校验冷备份为
  `/opt/quiet-room/backups/predeploy/data-20260905T030000Z-98aee2aa7491.tar.gz`。
- 独立只读生产回读返回 `READBACK_OK`：线上 SHA、批次和发布目录一致，维护标记不存在；
  应用容器运行且健康，备份容器运行且没有健康探针。两者实际 Image ID 均匹配目标镜像
  `sha256:1e7aa9cbdeac8089600581d7b7fbe5a63cf6a2a7013b7cdfe74dadfed0f06a6b`。
  HTTPS `ok`／`database`／`storage` 全为 true；首页、`/sw.js`、
  `/assets/app-BQYeiGmm.css`、`/assets/app-BEGaEWXm.js` 和
  `/assets/modulepreload-polyfill-B5Qt9EMX.js` 与运行中容器产物逐字节一致，公开 WebSocket
  独立连接成功。检查未读取真实消息、附件或备份内容。
- 本次回读 `admin-enabled=0`、`calls-enabled=0`；后台和 TURN 仍未启用。真实 iPhone/Android
  的键盘、浏览器工具栏、原生选择器、权限、播放器、后台恢复、手势手感、证书无人值守续期、
  异故障域备份、外部告警和独立安全审计待办不变。耗时、token 成本原因与可执行改进见
  [本次交付复盘](./audit/2026-09-05-mobile-ux-delivery-retrospective.md)。

## 上次线上发布记录（2026-09-05 02:31）

- 日期：2026-09-05（Asia/Shanghai）；服务器 `deployed-at=20260904T183121Z`（02:31:21 发布批次），02:32:39 独立回读完成。
- 应用版本：`e619afb8f9f732839872815c591ea56e454f40e3`，来自 [PR #14](https://github.com/zdaiwmm/shui-IM/pull/14)。功能分支最终提交 `1fbd131264d4eb17914932c94cfabd7035f0ca83`，合并后源码树一致；发布前重新读取 GitHub main 并确认目标 SHA。用户明确要求本轮修改合并并上线。
- [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33905364719) 与[精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33905829879) 均成功；各自通过构建、44 文件／316 项单元集成、两组共 22 个浏览器入口、原生通话、凭据扫描、生产依赖审计及 `Full application verification`／`verify` 汇总。
- PR 首轮 [CI 33904925793](https://github.com/zdaiwmm/shui-IM/actions/runs/33904925793) 仅浏览器第 2 组失败，停止于 Linux Chromium 大字号时间线字形度量断言，没有合并或发布。日志证明气泡无重叠、无溢出且只有一次必要换行；测试原本用固定 5px 判断字形框到稍低元信息基线，跨字体栈误报“增加两行”。改用真实行高区分一行与两行，保留重叠、溢出、短消息同行和对比度断言；Chrome／WebKit 32 种布局复跑及后续两次完整 CI 均通过。
- 本地冻结应用工作树 `npm run check:full` 全程通过（44 文件、316 项、22／22 浏览器入口，浏览器 171.28 秒），`npm run test:calls:e2e` 两项通过；WebKit 系统生命周期、视口／底部、时间线、桌面隐私、语音提交及媒体隐私专项通过。完整映射和真机边界见[验收记录](./audit/2026-09-05-mobile-continuity/README.md)与 [TEST_PLAN.md](./TEST_PLAN.md)。
- 固定入口 `node scripts/publish.mjs --sha e619afb8f9f732839872815c591ea56e454f40e3` 从干净、同步的本地 main 创建隔离发布副本，等待并验证精确 main push CI 后执行。服务器返回 `DEPLOY_OK`，入口返回 `DEPLOY_VERIFIED`；冷备份与公开 WebSocket 验证通过。发布目录为 `/opt/quiet-room/git-releases/20260904T183121Z-e619afb8f9f7`，已验证冷备份为 `/opt/quiet-room/backups/predeploy/data-20260904T183121Z-e619afb8f9f7.tar.gz`。
- 固定入口总耗时 348,456ms，包含约 278 秒的 main CI 等待及校验；实际隔离发布与回读 70,301ms，其中服务器发布 56 秒。服务器阶段：源码获取 5 秒、镜像构建 14 秒、停止容器 1 秒、冷备份 4 秒、启动及健康等待 31 秒、公开 WebSocket 1 秒。分项有嵌套，不重复累加。
- 02:32:39 独立只读回读返回 `READBACK_OK`：线上 SHA、批次、发布目录一致且维护标记不存在；应用容器运行且健康，备份容器运行，两者实际 Image ID 均匹配目标镜像 `sha256:1f5a19ca7f06d12369f0dfeeed46a976106407482a109c3ddcc5e7fa299cc444`。备份容器没有健康探针，未伪称探针成功。HTTPS `ok`／`database`／`storage` 均为 true；首页、`/sw.js`、`/assets/app-B5Z_plEF.css`、`/assets/app-BOtAs6Yy.js` 和 preload 脚本与容器产物逐字节一致。检查未读取真实消息、附件或备份内容。
- 本次回读 `admin-enabled=0`、`calls-enabled=0`；后台和 TURN 仍未启用。发布通过命令行与 SSH 完成，并以临时防休眠保持主机可用；未人为锁屏验收。真实 iPhone 键盘／工具栏／选择器／权限／播放器及手感尚未验收，证书无人值守续期、异故障域备份、外部告警和独立安全审计待办不变。

## 上次线上发布记录（2026-09-05 01:20）

- 日期：2026-09-05（Asia/Shanghai）；服务器 `deployed-at` 为 `20260904T172045Z`（01:20:45，发布批次时间），独立回读于 01:22:02 完成。
- 应用版本：`718f7d2451413a1e5e67e0d56ddeee15acd9f8d6`，来自 [PR #12](https://github.com/zdaiwmm/shui-IM/pull/12)，于 01:09:14 squash 合并到 main；合并前后源码树一致，合并后重新读取 GitHub main 并确认完整目标提交。用户已明确要求本轮修改合并并上线。
- [最终 PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33898587091) 对应 `b09701623490ad5df892217a22b4ca4dd97db5d1`；[精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33899412990) 对应上述应用提交。全部构建、311 项单元／集成、两组 21 个浏览器入口、通话专项、凭据扫描、依赖审计及完整汇总任务成功。
- 最终应用代码本地 `npm run check:full` 全程通过（43 个测试文件、311 项、21／21 浏览器入口，浏览器汇总 163.92 秒），两项通话专项及最终 WebKit 生命周期／回到底部／时间线均通过。两引擎各 24 种布局、共 50 张合成截图，关键明暗／大字号／极端媒体／历史按钮已目检，新时间线浏览器错误为 0。首次本地回归暴露冷图恢复偏移，随后发现 WebKit 尺寸观察反馈；修正应用并补充回归后重新通过，未放宽位置断言或过滤错误。详细证据见 [TEST_PLAN.md](TEST_PLAN.md)。
- 发布前两次尝试均止于只读 CI 门禁，没有切换生产：首次尚无精确 main run；等待期间手动触发的 [run 33899335682](https://github.com/zdaiwmm/shui-IM/actions/runs/33899335682) 命中旧测试样例，随后被延迟启动的上述自动 push run 按既有并发规则取消。手动全历史扫描的两项 `generic-api-key` 已通过历史源码在内存中解码逐字节核实：`tests/admin.test.ts`（历史提交 `16b69c802f59558a754c1466508a07d54a51024e`）为 [RFC 6238 Appendix B 公开测试向量](https://www.rfc-editor.org/rfc/rfc6238#appendix-B)，`tests/upgrade-safety.test.ts`（历史提交 `bebcc1090206c1df752000f1092fd2840bb217f9`）为 [RFC 6455 §1.3 公开握手样例](https://www.rfc-editor.org/rfc/rfc6455#section-1.3)。未修改扫描规则、增加豁免或改写历史；手动全历史扫描仍可能报告这些样例。本次最终入口按原门禁验证最新自动 push 的同一 SHA、attempt 及完整应用 job 全部成功，没有回退选择旧绿色运行。
- 固定入口 `node scripts/publish.mjs --sha 718f7d2451413a1e5e67e0d56ddeee15acd9f8d6` 使用默认临时目录完成隔离发布，服务器返回 `DEPLOY_OK`，本地返回 `DEPLOY_VERIFIED`。隔离副本 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-VOEPxI` 内 `.git/quiet-room-verified-sha` 与目标完整 SHA 相同。切换前冷备份已校验，维护门与放行后数据保留规则保持原契约。
- 01:22:02 独立回读确认 SHA、发布目录与批次一致，维护标记消失；应用容器运行且健康，备份容器运行，两者实际 Image ID 均为 `sha256:ab2cd6ada1a28a694d40874581bc96a0e899cdc2120a82bba8b3845baacaccf0` 并匹配目标镜像。备份容器没有健康探针，未伪称探针成功。HTTPS `ok`／`database`／`storage` 全为 true，首页、`/sw.js`、`/assets/app-Du49i6Zl.css`、`/assets/app-x_7XInK8.js` 与首页引用的 preload 脚本均和运行中产物逐字节匹配；前后部署及容器身份一致。公开 WebSocket 验证来自固定发布程序。
- 本次实际回读 `admin-enabled=0`、`calls-enabled=0`；后台与 TURN 仍未启用。发布目录：`/opt/quiet-room/git-releases/20260904T172045Z-718f7d245141`。已验证冷备份：`/opt/quiet-room/backups/predeploy/data-20260904T172045Z-718f7d245141.tar.gz`。
- 成功入口总耗时 86,813ms，其中预检 5,315ms、核对 main 1,092ms、CI 核验 4,189ms、浅克隆 7,598ms、隔离发布及回读 68,613ms。服务器阶段 55 秒：拉取源码 4 秒、构建镜像 14 秒、冷备份 4 秒、启动容器及健康等待 31 秒。分项有嵌套，不重复累加；不包含前两次门禁中止，也不作为同条件提速对照。
- 本次范围：气泡内时间／等宽回执、居中本地日期、随输入栏固定间距的回到最新消息按钮，及相关冷图锚点和 WebKit 观察反馈修复；保留上一批次的 24 项交互改进。按钮按真正末条阈值显隐，已知存在更新历史时继续提供分页入口；短距离缓行，保留键盘，主动手势／导航／隐私清理可中断。加密、原始附件校验、设备历史边界、恢复与部署流程未变。
- 服务器 root helper 沿用此前已安装版本，本次未升级。发布通过 Node／Git／GitHub CLI／SSH 完成，期间临时防止自动休眠；未进行人为锁屏状态端到端测试。真实 iPhone Safari 工具栏、键盘、原生权限和播放器手势、跨网络通话及既有运维／审计待办仍需独立验收。随后知识库文档提交不代表应用重新部署。

<a id="release-20260905-0003"></a>

## 历史线上发布记录（2026-09-05 00:03）

- 日期：2026-09-05（Asia/Shanghai）；服务器 `deployed-at` 为 `20260904T160356Z`（00:03:56）。
- 应用版本：`0e6812b571eea2980130a59bd98c876936be1f11`，来自 [PR #10](https://github.com/zdaiwmm/shui-IM/pull/10)，于 00:00:02 squash 合并到 main；合并后重新读取 GitHub main 并确认完整目标提交。用户已明确要求本轮修改合并并上线。
- [最终 PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33892320363) 对应 `61b15ad619a2122251b36e6b9711e37d4dee32f5`；[精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33892662497) 对应上述应用提交。全部构建、311 项单元／集成、两组 19 个浏览器入口、通话专项、凭据扫描、依赖审计及完整汇总任务成功。
- 最终应用代码本地 `npm run check:full` 全程通过（43 个测试文件、311 项、19／19 浏览器入口，浏览器汇总 148.51 秒），通话两项专项及 WebKit 生命周期通过；UI 巡检 64 张截图、0 浏览器错误。首轮 PR CI 发现温图测试基线在图片解码前保存锚点，使用延迟图片响应复现后改为等待全部图片 `decode()`；未修改应用代码或放宽锚点断言，修正后 Chrome 与 WebKit 生命周期均通过，随后最终 PR/main 完整 CI 通过。详细证据见 [TEST_PLAN.md](TEST_PLAN.md)。
- 固定入口 `node scripts/publish.mjs --sha 0e6812b571eea2980130a59bd98c876936be1f11` 使用默认临时目录完成隔离发布，服务器返回 `DEPLOY_OK`，本地返回 `DEPLOY_VERIFIED` 并写入精确 SHA 成功回执。切换前冷备份已校验，维护门与放行后数据保留规则保持原契约。
- 00:09:22 独立回读确认目标 SHA、发布目录与批次一致，维护标记消失；应用容器运行且健康，备份容器运行，两者实际 Image ID 均为 `sha256:c3c3d07fd95d0917dc90e4baf422f8e9e070bbee1176147f614b8305d6ecaac3` 并匹配目标镜像。备份容器没有健康探针，未伪称探针成功。HTTPS 健康三项全为 true，首页、`/sw.js`、`/assets/app-8cehm-Du.css`、`/assets/app-Cy4jps8i.js` 与首页引用的 preload 脚本均和运行中产物逐字节匹配；前后部署及容器身份一致。WebSocket 证据来自固定发布程序。初版临时回查脚本因访问备份容器不存在的 `Health` 字段中止，修正只读字段解析后完整通过；没有因此重新部署。
- 本次实际回读 `admin-enabled=0`、`calls-enabled=0`；后台与 TURN 仍未启用。
- 发布目录：`/opt/quiet-room/git-releases/20260904T160356Z-0e6812b571ee`。已验证冷备份：`/opt/quiet-room/backups/predeploy/data-20260904T160356Z-0e6812b571ee.tar.gz`。
- 入口总耗时 249,501ms，其中包含等待精确 main CI 的 165,778ms；浅克隆 7,138ms，隔离发布及回读 70,061ms。服务器阶段 57 秒，拉取源码 4 秒、构建镜像 13 秒、冷备份 4 秒、启动容器及健康等待 32 秒、公开 WebSocket 验证 1 秒。分项有嵌套，不重复累加；不作为同条件提速对照。
- 本次范围：聊天视口跟随和发送平移、回执保留媒体节点、缩小并稳定媒体尺寸、图片缩放与原生视频播放优先、保险箱头部／标签／显隐、水平阻尼录音及取消、精简解锁／菜单／备份页和页面渐变。逐项见 [24 项交互验收](audit/2026-09-04-interactions/README.md)。加密、原始附件校验、设备历史边界、恢复及部署流程未变。
- 服务器 root helper 沿用此前已安装版本，本次未升级。发布通过 Node／Git／GitHub CLI／SSH 完成，期间临时防止自动休眠；未进行人为锁屏状态端到端测试。真实 iPhone Safari 工具栏、键盘、原生权限和播放器手势、跨网络通话及既有运维／审计待办仍需独立验收。

<a id="release-20260904-2209"></a>

## 历史线上发布记录（2026-09-04 22:09）

- 日期：2026-09-04；服务器 `deployed-at` 为 `20260904T140919Z`（Asia/Shanghai 22:09:19），独立回读于 22:11:28 完成。该服务器字段是发布批次时间；实际入口耗时见下文。
- 用户确认的完整应用版本：`b299824888811477f1ed31d223c1ce02be2af4c7`，为 [PR #8](https://github.com/zdaiwmm/shui-IM/pull/8) 合并后的 `main`，包含 [PR #7](https://github.com/zdaiwmm/shui-IM/pull/7) 的 CI／发布提速改动。本地 `main` 已同步此应用版本，整合前快照保留；后续发布记录的文档提交不代表应用再次部署。
- [PR 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33880450265) 与[精确 main 完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33880822033) 均通过构建、311 项单元/集成、全部 19 个浏览器脚本、原生通话媒体和界面、凭据扫描、生产依赖审计及 `Full application verification`／`verify` 汇总门。发布前固定入口再次核对精确 SHA 的最新 run、attempt 和完整应用 job。
- 本地固定快照构建、311 项单元/集成、19 项浏览器分段覆盖及两项通话浏览器专项通过。首轮完整浏览器命令的最后一项因合成录音实际仅 460ms、低于 500ms 产品门槛而超时；增加测试录制余量后专项通过，产品发送门槛未改变。此证据不写成单次本地 `check:full` 全程成功；详情见 `TEST_PLAN.md`。
- 本次新增：聊天视频本机静态预览与播放、保险箱照片／视频相册、聊天媒体默认模糊及下拉／隐私遮罩重置、备份页间距与相册柔光加载、键盘／工具栏同步与发送追随，以及长按松手发送、左滑取消、上滑锁定、暂停试听和续录。发布前另修复锁定后旧语音手势绑定继续引用聊天 DOM 的问题，并验证解绑与重新进入。原始附件校验、设备历史边界及既有自动恢复备份能力保留。
- 本次通过 `node scripts/publish.mjs --sha b299824888811477f1ed31d223c1ce02be2af4c7` 发布，未设置临时目录覆盖。服务器返回 `DEPLOY_OK`，固定入口回读返回 `DEPLOY_VERIFIED`；隔离副本 `/private/var/folders/kx/xvfkgvzn5cb2t23mnc9518kr0000gn/T/quiet-room-publish-vfUQ9O` 内 `.git/quiet-room-verified-sha` 与目标完整 SHA 一致。
- 独立回读：`current-sha`、批次和发布目录一致，维护标记不存在；应用容器运行且健康，备份容器运行。两容器完整镜像标签均为本次 SHA，实际 `.Image` 均与目标镜像 `.Id` `sha256:4756be34b681ea165861496d8a5ca72b866a8e3540f9132666e91e158f389c30` 一致，未仅依赖标签文本判断。
- 公网 HTTPS 健康返回 `ok: true`、`database: true`、`storage: true`；首页、`/sw.js` 及首页引用的 `/assets/app-kseOHrus.js`、`/assets/modulepreload-polyfill-B5Qt9EMX.js`、`/assets/app-R1rQoMOZ.css` 均正常返回，且与运行中应用容器的 `dist` 逐字节一致。WebSocket 检查证据来自发布程序的成功验证。本次未读取真实消息、附件或备份内容。
- 发布前已独立审阅并原子安装本次 SHA 中的 root helper，仅增加分段计时；语法、`root:root`、0755 和 SHA-256 `d95bbe225f593732d68bd555228c8ebf1cad29420988d9c40fb681cbfbaf78fe` 均通过，发布后再次回读一致。旧摘要为 `de6890784d837ce6dbb25304421d0536ee6893e4fa3aeda703f95472547dd807`，旧文件保存在 `/opt/quiet-room/deploy-state/helper-before-b299824888811477f1ed31d223c1ce02be2af4c7/quiet-room-deploy`；安装事务持有同一发布锁并在相同文件系统原子替换，普通发布不自更新 helper。
- 发布目录：`/opt/quiet-room/git-releases/20260904T140919Z-b29982488881`。
- 已验证冷备份：`/opt/quiet-room/backups/predeploy/data-20260904T140919Z-b29982488881.tar.gz`。
- 本次固定发布入口实测 **92,582ms（约 93 秒）**，其中入口预检 5,697ms、精确 CI 校验／等待 4,040ms、浅克隆 7,262ms，隔离副本发布及回读 74,457ms。服务器 helper 总计约 **61 秒**：源码获取 5 秒、构建 17 秒、停止容器 1 秒、冷备份 4 秒、启动及等待健康 32 秒、公开 WebSocket 验证 1 秒。服务器计时精度为 1 秒；分项有嵌套且还包含其他阶段，不重复累加。CI 在调用前已成功，这不是开发、审核、CI 运行、helper 安装及后续独立回读的总用时，也不是与旧流程的同条件生产提速对照。
- `admin-enabled=0`、`calls-enabled=0`，后台与 TURN 的既有未启用状态不变。真实 iPhone/Android 通行密钥和恢复、Safari 键盘／录音手感／视频格式、公网通话与切网仍未验收；证书自动续期、异故障域备份、外部告警及独立审计待办未改变。

## 上次线上发布记录（2026-09-04 20:51）

- 日期：2026-09-04；服务器 `deployed-at` 为 `20260904T125135Z`（Asia/Shanghai 20:51:35），独立回查证据记录于 20:55。
- 应用版本：`6753d010d822ef5cb90b2b3d2582d9fd1f7805c6`，为 [PR #5](https://github.com/zdaiwmm/shui-IM/pull/5) 合并后的完整 `main` 提交。功能提交 `16b69c802f59558a754c1466508a07d54a51024e` 经集成提交 `9e4df1b512c5fdba51d59612ff5e2d9f3302be2b` 合入，保留上次聊天和保险箱变更。
- [PR CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33874161493) 与[精确 main 提交 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33874534302) 均通过构建、单元/集成、浏览器及通话专项、凭据扫描和官方 npm 生产依赖审计。精确 main CI 的验证任务于 `2026-09-04T12:50:41Z` 成功结束。
- 集成工作树 `npm run check:full` 通过（241 项单元/集成及完整浏览器回归），`npm run test:calls` 通过（56 项及原生 DTLS、通话 UI）；恢复入口统一为“保险箱”后重新构建并通过 `tests/backup-admin-ui.e2e.mjs`。只读恢复/权限/轮换及发布程序审查未发现明确阻塞，不等于独立安全审计。
- 本次使用 `TMPDIR=/private/tmp node scripts/publish.mjs --sha 6753d010d822ef5cb90b2b3d2582d9fd1f7805c6` 完成发布；服务器返回 `DEPLOY_OK`，固定入口回读并返回 `DEPLOY_VERIFIED`。
- 发布后独立回查：`current-sha` 与上述完整应用版本一致，维护标记不存在；应用容器使用该版本且健康，备份容器使用该版本且运行中。HTTPS 健康检查返回 `ok: true`、`database: true`、`storage: true`；公开首页及其引用的 `/assets/app-bCdxEOq6.js`、`/assets/modulepreload-polyfill-B5Qt9EMX.js`、`/assets/app-DedURc0R.css` 与运行中容器构建产物逐字节匹配，`/sw.js` 返回 200。合成未知备份编号的未认证取件返回 401，未读取真实恢复材料。WebSocket 检查证据来自服务器发布程序的成功结果，不作为新的手工或真机验证。
- 发布前独立原子升级 root helper，来源为集成提交 `9e4df1b512c5fdba51d59612ff5e2d9f3302be2b`；已核对语法、`root:root`、0755 和 SHA-256 `de6890784d837ce6dbb25304421d0536ee6893e4fa3aeda703f95472547dd807`。旧副本保存在 `/opt/quiet-room/deploy-state/helper-before-9e4df1b512c5fdba51d59612ff5e2d9f3302be2b/quiet-room-deploy`；升级时验证旧摘要为 `237c0473b7ff73824f7f6a75afc28c7cf4621a56977419b2fefd3c6afd828ce6`，发布后再次确认新摘要一致。
- 发布目录：`/opt/quiet-room/git-releases/20260904T125135Z-6753d010d822`。
- 已验证冷备份：`/opt/quiet-room/backups/predeploy/data-20260904T125135Z-6753d010d822.tar.gz`。
- 本次上线：前台自动加密备份、QR3 自动定位与本地解密、本机再次通行密钥认证查看恢复码、设备恢复后换码并停用旧在线入口，以及用户主动用新码恢复历史消息或保险箱；手动恢复 JSON 上传/下载入口移除。恢复仍需其他可信活跃设备协助，备份可能滞后，完整边界见 `RECOVERY_BACKUPS.md`。
- 后台代码随版本部署，但 `admin-enabled=0`，`sao.shui.click` 管理入口未启用。未配置管理员文件/环境、该域名的独立证书和 Nginx 站点，服务器解析器也未取得该域名地址；仍需完成 DNS/TLS、密码与真实 Google Authenticator 绑定和后台验收。主站自动备份不依赖后台启用，服务器不托管恢复码。
- `calls-enabled=0`，TURN 仍未启用。真实 iPhone/Android 通行密钥与恢复、iPhone Safari 键盘／工具栏和滑动、公网通话与切网仍未验收。证书自动续期、异地备份与独立审计的既有待办未改变。后续仅发布记录的文档提交不代表应用再次部署。

## 历史线上发布记录（2026-09-04 20:17）

- 日期：2026-09-04；服务器 `deployed-at` 为 `20260904T121727Z`（Asia/Shanghai 20:17:27），独立回查证据记录于 20:19。
- 应用版本：`22f752e1bf711c3d4b9c57abcc03eacdff027c61`，为 [PR #3](https://github.com/zdaiwmm/shui-IM/pull/3) 合并后的完整 `main` 提交。
- [PR CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33871313999) 与[精确 main 提交 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33871665048) 均通过构建、自动测试、浏览器及通话专项、凭据扫描和官方 npm 审计。精确 main CI 于 `2026-09-04T12:16:45Z` 成功结束；其依赖审计首次请求取得有效 npm v2 报告，`total`、`high`、`critical` 均为 0。该结论只对应此次检查，不外推后续漏洞库状态。
- 本地最终 `npm run check:full` 通过（构建、228 项单元/集成测试及完整浏览器回归）；补充的 `frontend-lifecycle.e2e.mjs` 在 Chrome 和 WebKit 均通过，包含连续键盘帧、工具栏收缩、5000 条历史有界读取、锁定清理、62 图分页隐藏及独立桌面上下文的四宽输入布局和真实滚轮检查。小屏、大字号、长计数及桌面明暗截图已检查；详细记录见 `TEST_PLAN.md`，不等于真机验收。
- 本次使用 `TMPDIR=/private/tmp node scripts/publish.mjs --sha 22f752e1bf711c3d4b9c57abcc03eacdff027c61` 完成发布；服务器返回 `DEPLOY_OK`，固定入口回读并返回 `DEPLOY_VERIFIED`。
- 发布后独立回查：`current-sha` 与上述完整应用版本一致，维护标记不存在；应用容器使用该版本且健康，备份容器使用该版本且运行中。HTTPS 健康检查返回 `ok: true`、`database: true`、`storage: true`，首页与 `/sw.js` 均返回 200；首页引用的 `/assets/index-C8DRBFcA.css`、`/assets/index-Cg9c2XDe.js` 与已部署构建产物逐字节匹配。WebSocket 检查证据来自服务器发布程序的成功结果，不作为新的手工或真机验证。
- 服务器 root helper 沿用上次安装版本，本次未升级；独立回查 SHA-256 仍为 `237c0473b7ff73824f7f6a75afc28c7cf4621a56977419b2fefd3c6afd828ce6`。
- 发布目录：`/opt/quiet-room/git-releases/20260904T121727Z-22f752e1bf71`。
- 已验证冷备份：`/opt/quiet-room/backups/predeploy/data-20260904T121727Z-22f752e1bf71.tar.gz`。
- 本次变更范围：聊天键盘坐标同步与滚动开销优化、紧凑状态栏和中性玻璃材质；桌面输入框宽度修复，移除消息旁悬停回复按钮并保留菜单回复；创建者相册改为保险箱，默认模糊、两次点击分别显露与放大、眼睛图标批量显示／隐藏，以及单行等高分类和详情时间展示。
- 普通文件附件、桌面隐私恢复、实时音视频通话应用代码及审计有限重试沿用上次已发布能力，并非本次新增。`codex/session-recovery-backups` 开发分支未合并，也未被本次发布修改；其开发内容未随本次上线。
- 仍未验证：真实 iPhone Safari 的键盘／工具栏同步与流畅度。`calls.env` 未配置、TURN 未启用，公网跨网络可靠性、强制中继、长通话与切网真机验收仍待完成。证书自动续期和异地备份的既有待办见 `OPERATIONS.md`；本次没有宣称这些限制已解除。

## 历史线上发布记录（2026-09-04 17:59）

- 日期：2026-09-04。
- 应用版本：`caf8abeb8e1053631a1ccc0c1264de4a796a00a6`，为 [PR #1](https://github.com/zdaiwmm/shui-IM/pull/1) 合并后的完整 `main` 提交；包含审计重试修复 `e09616fd98a4b80277e05f0d12acb2ac50a24e5a`。
- [PR CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33860011374) 与[精确 main 提交 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/33860468538) 均通过构建、自动测试、浏览器及通话专项、凭据扫描和官方 npm 审计，均取得真实 npm v2 零漏洞报告。
- 本地 `npm run check` 与补充后的审计专项通过；自动测试不等于真机验收。
- 发布前独立原子升级 root helper，来源为提交 `e09616fd98a4b80277e05f0d12acb2ac50a24e5a`；已核对 `root:root`、0755 和 SHA-256 `237c0473b7ff73824f7f6a75afc28c7cf4621a56977419b2fefd3c6afd828ce6`。旧副本保存在 `/opt/quiet-room/deploy-state/helper-before-e09616fd98a4/quiet-room-deploy`。
- 本次使用 `TMPDIR=/private/tmp node scripts/publish.mjs --sha caf8abeb8e1053631a1ccc0c1264de4a796a00a6` 完成发布。
- 服务器返回 `DEPLOY_OK`，本地入口回读并返回 `DEPLOY_VERIFIED`。
- 发布后独立回查：`current-sha` 为上述完整应用版本，`deployed-at` 为 `20260904T095922Z`，维护标记不存在；应用容器为该版本且健康，备份容器为该版本且运行中。HTTPS 健康检查返回 `ok: true`、`database: true`、`storage: true`，首页与 `/sw.js` 均返回 200。WebSocket 检查证据来自服务器发布程序的成功结果，不作为新的手工或真机验证。
- 发布目录：`/opt/quiet-room/git-releases/20260904T095922Z-caf8abeb8e10`。
- 已验证冷备份：`/opt/quiet-room/backups/predeploy/data-20260904T095922Z-caf8abeb8e10.tar.gz`。
- 范围：文件附件、聊天交互修复、桌面隐私恢复、实时音视频通话应用代码及生产依赖审计有限重试已上线。`calls.env` 未配置、TURN 未启用；公网跨网络可靠性、强制中继和真机验收仍待完成，不能由此次部署或浏览器模拟测试推断通过。
- 证书自动续期和异地备份的既有待办仍见 `OPERATIONS.md`，本次没有宣称已修复。

## 受保护的云端发布 V1.1

本机固定入口支持 `node scripts/publish.mjs --cloud --environment production --sha <获批完整SHA>`。
它只提交唯一手动工作流并等待生产环境既有审核；不绕过审核，不在本机克隆或下载镜像。
云端执行代码来自 main，应用仍固定为输入的获批 SHA，需其最新合格应用 main CI 成功。
CI runner 复用完整镜像校验后，服务器直接流式下载、校验与导入，不保存镜像压缩包。
运行镜像层与 Docker 导入临时空间仍存在，容量门禁及已有清理策略不变。

首次使用前，独立原子安装经过审阅与 CI 的 root helper，回读 `expectedPreviousProtocol:1`。
`publish.yml` 的 doctor 模式仅检查云命令权限、容量、来源及 helper，不发布。
受保护环境须配置已有 OIDC 和固定 SAS 实例，命令身份为现有 `admin`；不复制本机私钥。
云权限失败不能改用 root、放宽环境审核或自动重发；具体权限须按云 API 实测最小化。

外层下载的仅是 `quiet-room-cloud-receipt.json`，核对本次 workflow／应用 SHA 与成功状态。
取得精确 `DEPLOY_VERIFIED` 后，仍须独立运行
`npm run deploy:readback -- --environment production --sha <同一SHA>`，再在第二工作树对账。
若云任务结果未知，凭 InvokeId 查原任务并独立回读，禁止再触发部署。
详见[本次确认和证据](docs/requirements/2026-10-14-ci-server-publish/README.md)。

## 发布效率分级与提前准备

2026-10-14用户确认[效率优先规程](docs/workflows/publish-efficiency.md)。发布工具小修改走明确白名单专项CI；应用使用获批 SHA 的最新合格应用 CI。工具合并不部署、不改获批应用目标。
固定入口增加 `--cloud --prepare` 提前只读预检、`--cloud --with-readback` 自动接续独立回读、
`--cloud --resume <RunID>` 跟踪原任务、`--readback-only` 单独续跑回读，均携带相同环境与完整SHA。
旧入口保留兼容；未知生产状态不重新派发，READBACK_OK之后再独立完成文档对账。
prepare检查云通路与镜像元数据，不预载镜像，真实速度需后续独立测量。本次优化不影响原发布任务。
