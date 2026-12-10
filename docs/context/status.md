# Quiet Room 当前状态

## 主站相册 `2026.12.09.2` 已上线，备份健康待恢复（2026-12-10）

`ai.shui.click` 运行 `ad9a72bbbe4ab413a88b9de90ecef2c56e10f2fc`。北京时间 08:55:57 固定入口取得 `DEPLOY_VERIFIED`。公网已核对版本、首页、新相册样式、数据库、存储和新建 WebSocket。独立云端回读确认运行提交、镜像、维护门和应用健康，备份容器探针仍为 `unhealthy`，09:01:03 回读止于 `backup-readiness`。当前为 `READBACK_REQUIRED`，备份恢复后只续跑此提交的回读。物理 iPhone Safari 待实测。[本批发布记录](../../RELEASING.md#release-gallery-20261210) · [独立回读](https://github.com/zdaiwmm/shui-IM/actions/runs/48444144536)

## 此前主站 2026.12.09.1 的发布与回读（2026-12-09）

`ai.shui.click` 此前运行 `931a526a7ee90c8d71fb7b2f60001cf2705ce4c8`（`2026.12.09.1`），纳入链接视频修复与主应用四批次视觉精修（后台页面未改动）。精确 main 全量 CI 第 1 轮通过，固定云端入口完成一次切换并于北京时间 **18:40:26** 取得精确 `DEPLOY_VERIFIED`。独立云端回读确认线上 SHA、目标镜像、应用健康、TURN 运行及维护门解除；公网 `/release.json`、`HTTP 200`、数据库、存储与新建 `wss://ai.shui.click/ws` 均已验证通过。备份容器运行中但探针仍为 `unhealthy`，北京时间 **18:45:27** 止于 `backup-readiness`（状态 `READBACK_REQUIRED`）。待恢复备份通路并取得新鲜校验回执后，仅对同一 SHA 续跑独立回读。物理 iPhone 真机验收待完成，家庭站未发布。[本批发布记录](../../RELEASING.md#release-main-visual-polish-20261209) · [云端发布](https://github.com/zdaiwmm/shui-IM/actions/runs/48262010562) · [独立回读](https://github.com/zdaiwmm/shui-IM/actions/runs/48283625237)

## 此前主站 2026.12.08.2 的发布与回读（2026-12-08）

`ai.shui.click` 此前运行 `3d540b3b196e4d664e021bb203c0bae219cd0b03`。独立回读确认应用镜像匹配、应用健康、维护门已解除。公网版本、HTTPS、数据库、存储和新建 WebSocket 单独验过。备份容器运行中，探针为 unhealthy；12 月 8 日 19:08:37 未取得完整 `READBACK_OK`，在 12 月 9 日被新版替代前始终为 `READBACK_REQUIRED`。[本批发布记录](../../RELEASING.md#release-main-audit-20261208) · [独立回读](https://github.com/zdaiwmm/shui-IM/actions/runs/48046025400)

## 此前主站 2026.12.03.1 的发布与回读（2026-12-03）

`ai.shui.click` 已运行 `2b32ce98537f7d1d95c36ed022820b8f109d2bbe`。链接视频传输失败可重试或取消。固定入口取得 `DEPLOY_VERIFIED`，独立回读确认应用健康及维护门解除，备份探针为 unhealthy。公开版本、数据库、存储与新建 WebSocket 已另行验证。该版在 12 月 8 日被新版替代前始终缺少成功回读。物理 iPhone 验收待完成。[发布与回读记录](../../RELEASING.md#release-stuck-link-transfer-20261203)

## 家庭站 2026.11.24.1 与运营后台已回读（2026-11-24）

`mijiu.cloud` 运行 `8ac2a9eb21974333625c0fa630e9e5ef15296382`。固定入口在批次 `20261124T093619Z` 返回 `DEPLOY_VERIFIED`，北京时间 **18:12:17** 独立取得 `READBACK_OK`。应用和备份健康，维护门已解除。独立运营后台 `https://ops.mijiu.cloud` 登录页正常，未登录统计返回 401。[本批发布记录](../../RELEASING.md#release-mijiu-live-conversion-20261124)

看板在达成时计入新建转化和 24 小时加入率，仍在观察的密室单列。D1、D7、D30 单列当天回访进度。生产动态码登录后的浏览器验收待完成。[口径与验收](../requirements/2026-11-23-mijiu-room-analytics/README.md) · [11 月 23 日首次启用记录](../../RELEASING.md#release-mijiu-room-analytics-20261123)

## 家庭站 mijiu.cloud 已迁移至 Tailscale（2026-11-23）

公网继续由东京提供 HTTPS，东京到家庭服务器的 FRP 改走 Tailscale 私网，迁移时家庭站应用为 `a591e8fa163aa4b104614811c548d5586cf90920`。并行浏览器验收通过双向消息与视频播放。切换和关闭旧公网 FRP 后，公网首页、健康和 WebSocket 均通过独立回读。后续家庭出口换 IP 时按私网隧道排查。[拓扑、回读与回退](../../DEPLOYMENT.md#mijiu-cloud-tailscale-ingress)

## 此前主站版本 2026.11.19.4（2026-11-19）

11 月 19 日当次发布后，`ai.shui.click` 与 mijiu-server 的独立 AIX 均运行 `85de8c0bbee1cee0a97b7037f78f4ca6ceb47cea`（`2026.11.19.4`）。精确 main 全量 CI 通过。主站固定入口完成一次切换并返回 `DEPLOY_VERIFIED`，北京时间 **22:36:46** 独立取得 `READBACK_OK`。AIX 运行中模块摘要已核对，回环及公网健康均返回 204。YouTube 上线暂缓。[本批发布记录](../../RELEASING.md#release-x-article-reader-20261119-4)

生产隔离聊天已验收 X 长文卡片封面、阅读器正文与嵌入帖照片，以及原有双视频点播和切页清理。浏览器为桌面 Chrome 移动视口，物理 iPhone 待验证。

## 此前生产：主站 2026.11.19.3 已回读（2026-11-19）

`ai.shui.click` 此前运行 `2b207fd714230c68159695e403d1558623e9cca1`（`2026.11.19.3`）。精确 main 全量 CI 通过，固定云端入口完成一次切换并返回 `DEPLOY_VERIFIED`。北京时间 **18:52:24** 独立取得 `READBACK_OK`，核对线上状态、镜像、HTTPS、公开和容器资源及新建 WebSocket。[此前发布记录](../../RELEASING.md#release-link-cards-20261119-3)

家庭站 `mijiu.cloud` 停在 SSH 预检。mijiu-server 的独立 AIX 服务已切换到与主站相同的提交。主站隔离聊天已通过 X 长文及原有双视频点播验收。接收端禁止直连 YouTube 时，主站同源预览返回 503，公网 AIX 查询入口返回 404，两站 YouTube 点播启用仍待完成。

## 此前生产：主站 2026.11.19.1 已回读（2026-11-19）

`ai.shui.click` 此前运行 `a893d3d7a1c8ffed3f1a7922b2813cee2ef5f32d`（`2026.11.19.1`）。精确 main 全量 CI 通过。本机固定入口一次切换取得 `DEPLOY_VERIFIED`，北京时间 **12:28:30** 独立取得 `READBACK_OK`。应用、备份、HTTPS、数据库、存储及新 WebSocket 已核对。[本批发布记录](../../RELEASING.md#release-aix-fxtwitter-20261119)

2026-11-19，`aix.shui.click` 的阿里云 HTTPS 入口已接通独立的东京入口。阿里云仅转发 AIX 的健康、查帖与播放路径。东京通过独立 WSS 隧道连接家庭机，隧道两端及家庭机的媒体专用 Xray 已配置开机启动。两端证书模拟续期均通过。

正式 X 卡片已启用。AIX 公网健康返回 204，使用 FxTwitter 查询公开帖子。桌面 Chrome 的移动尺寸验收经生产网关和真实公网域名滑动切换并播放同一帖子的两段视频。每段各取得三次 206。点击前无视频请求，切页释放上一段播放器。物理 iPhone 原生全屏待验证。[实现 PR #551](https://github.com/zdaiwmm/shui-IM/pull/551)

## 此前生产：主站 2026.11.18.2 已回读（2026-11-19）

`ai.shui.click` 此前运行 `6ae5ac5faae4cc8bda11c773f3d3584e3bdc82b8`（`2026.11.18.2`）。X 卡片客户端代码随该批发布，点播在后续批次启用。[此前发布记录](../../RELEASING.md#release-x-post-card-20261119)

## 此前生产：主站 2026.11.18.1 已回读（2026-11-18）

`ai.shui.click` 运行 `b4d9d08884c1c3d486b1af35c1bbc7ca1eb7fd70`（`2026.11.18.1`）。关闭大视频查看器会取消该查看器发起的读取。已有完整本机密文且没有播放器继续使用原件时，关闭后释放原件，再次打开时重新验证。[修复 PR #545](https://github.com/zdaiwmm/shui-IM/pull/545)

用户确认后，本机固定发布入口完成切换并返回 `DEPLOY_VERIFIED`。北京时间 **14:25:08** 独立 `READBACK_OK`。公开版本、线上镜像、应用与备份健康、HTTPS、数据库、存储、资源摘要和新建 WebSocket 均通过。用户原视频和物理 iPhone Safari 待复测。[本批发布记录](../../RELEASING.md#release-safari-large-video-viewer-20261118)

## 此前生产：重发视频空间与失败标签修复已回读（2026-11-18）

[PR #542](https://github.com/zdaiwmm/shui-IM/pull/542) 已合并为 `e8d4136215ec92aa155e0cfd697d1b22716cfd56`／`2026.11.17.5`。故障诊断为上传空间预留被配额拒绝；已确认的本机视频重发可在认证历史、原件全文件摘要及当前授权完成状态一致时复用原附件，经正常 MLS／outbox 发送新消息，已有配额失败保留当前 ID 恢复。失败状态标签文字偏移归零。没有提高配额、删除服务端附件或新增持久化格式。

源 `20e5c800` 的本地构建、1,359 项单测、99／99 浏览器入口与 PR full CI attempt 2 通过，独立 WebKit 配额重发及四配置真实失败 UI 通过；[精确 main full CI](https://github.com/zdaiwmm/shui-IM/actions/runs/44113680099) attempt 1 全部通过。用户精确确认后，云预检通过，两次云发布均在 GitHub CLI 步骤停止且未提交部署命令；随后仓库支持的本机固定入口执行一次服务器切换，取得 DEPLOY_VERIFIED。北京时间 **01:20:00** 独立 READBACK_OK，公开版本为 200／no-cache、`2026.11.17.5`；应用／备份 healthy、TURN running／探针 none、维护门 absent，镜像、HTTPS／存储、公开／容器资源及新 WebSocket 均通过。[本批发布与失败边界](../../RELEASING.md#release-video-resend-quota-20261118)拥有详细证据。

原生 Safari／物理 iPhone 与用户原视频播放崩溃仍未验证，家庭站本轮未操作。文档 main 后续前进不改变线上应用 SHA，不触发再次发布。[需求与失败记录](../requirements/2026-11-17-video-update-regressions/README.md#重发空间故障与失败标签接续2026-11-17)

## 此前生产：主站 2026.11.17.4 已切换并独立回读（2026-11-17）

production／ai.shui.click 上一批为用户精确确认的 `f51ff05b5f3e1998287bc391a0959a431b66c3af`／`2026.11.17.4`，来自 [PR #540](https://github.com/zdaiwmm/shui-IM/pull/540)。修复窄桌面多行发送回弹，支持将已发送的本机视频再次发送为新消息；重试保留当前 ID，私有锁历史事实不倒退。本地 1,359 项单测、98／98 浏览器及[精确 main full CI attempt 2](https://github.com/zdaiwmm/shui-IM/actions/runs/44083438208/attempts/2)通过。

只读云预检通过。正式运行在部署命令提交后因云 API 结果查询失败而结束，外层没有 DEPLOY_VERIFIED；服务器继续完成切换，没有第二次部署。北京时间 **21:32:18** 同 SHA 独立 READBACK_OK：应用／备份 healthy、TURN running／探针 none、维护门 absent，镜像、HTTPS／存储、公开／容器资源及新 WebSocket 均匹配。公开版本文件为 200／no-cache、ID `2026.11.17.4`。[本批发布、回执缺口及回读证据](../../RELEASING.md#release-narrow-safari-resend-20261117)

长视频黑屏与崩溃仍未确认修复；约 673 MB 真实 4K 视频及有效尾部 moov 变体通过自动化完整下载、保存、发送、聊天重开、播放、拖动和字节校验，但原生 Safari 因远程自动化未开启与锁屏而未测，USB iPhone 未连接。没有新增用户原视频、独立应用或长通话验收。家庭站本轮未操作。后续仅核对原云调用结果，不因外层回执缺失重发已回读成功的提交。

## 此前生产：主站 2026.11.17.3 完整批次已回读（2026-11-17）

production／ai.shui.click 已从 `2200684c7818f7e7c5f384a7140b16abb4b353b7` 升级为本批获准提交 `467e6957985f45f90bb3c862895a5a180583e7ff`／`2026.11.17.3`。补发 #535 的 Safari 大视频重建／发送偏移与 #536 的 24 小时本地媒体传输清理；#537 已实施的通话中继维护记录也包含在本批，当天没有遗漏待合并修复。[精确 main full CI](https://github.com/zdaiwmm/shui-IM/actions/runs/44055787979) attempt 1、只读云预检均成功，固定发布取得 DEPLOY_VERIFIED，北京时间 **18:00:53** 独立 READBACK_OK（3380ms）。应用／备份 healthy、TURN running／探针 none、维护门 absent，镜像、HTTPS／存储、公开／容器资源及新 WebSocket 均匹配；公开版本文件为 200／no-cache、ID `2026.11.17.3`。[本批发布证据](../../RELEASING.md#release-production-batch-20261117)

发布后 #537 保护服务 active、三份安装摘要与获批值相同、Docker Requires／After 依赖保留。没有新增依赖、迁移、Compose、helper 或防火墙变更，没有新增物理 iPhone／系统 Safari／用户原视频／长通话验收。本轮没有操作或重新核验家庭站；其此前网络阻塞见下方记录。文档 main 后续前进不触发再次部署。

## 主站通话中继已恢复，真机验收稍后进行（2026-11-17）

用户已分别批准三条通话端口及TURN本机别名保护方案V1。主站原云防火墙缺少TCP3478、UDP3478与UDP49160–49200；补齐后发现自公网映回本机私网被拒绝403。现已先安装仅约束TURN UID／本机媒体端口的持久出站保护，再添加quiet-room realm单个本机策略，实际其他私网／元数据拒绝及非中继本机UDP拦截均通过。真实公网UDP、TCP各通过双向合成语音／视频、升级、ICE重建和清理，并各持续语音65秒／视频20秒，无自动重连、媒体包持续增长；不等于物理双设备验收，用户选择稍后进行。

该次配置维护时，应用保持`2200684c7818f7e7c5f384a7140b16abb4b353b7`／2026.11.17.1，应用、备份及TURN容器均未重启。北京时间16:20:20固定独立READBACK_OK，应用／备份、HTTPS／存储、资源与WebSocket完整通过；该次维护没有应用发布或新DEPLOY_VERIFIED。配置源摘要、两层失败、授权、实际安全／媒体证据及恢复要求由[本次记录](../requirements/2026-11-17-call-relay-recovery/README.md)拥有。保护失败会阻止Docker后续启动；整机重启、30–60分钟通话及蜂窝切换未测。后续应用升级以上方完整批次为准。

## 此前生产：主站 2026.11.17.1 已回读，家庭站切换前受阻（2026-11-17）

本批获准应用为 `2200684c7818f7e7c5f384a7140b16abb4b353b7`／`2026.11.17.1`。production／ai.shui.click 固定云端发布取得 DEPLOY_VERIFIED，北京时间 13:11:08 独立 READBACK_OK；应用／备份、维护门、HTTPS、存储、公开与容器资源及 WebSocket 均通过，公开版本文件返回 200／no-cache。home-frp／mijiu.cloud 已导入本批镜像，公网健康预检因 HTTP 502 在进入维护／切换前停止，仍为 a591e8fa；应用、备份与本机网关健康，尚无本批成功回执与独立回读，不记为两站完成。用户已另行授权东京 27445/TCP 单一 /32 来源精确替换；实测出口复核后，UFW 对应规则已替换，其余规则不变。公网仍为 502，Lightsail 当前规则尚未独立回读或修改；CLI 无云凭据，原生连接仍报告锁定，内置浏览器等待现有 AWS 账号登录后继续。[本批发布与独立回读](../../RELEASING.md#release-video-update-20261117)

视频占位及结果大卡、PC 多行回复回弹、移动前台版本发现与更新说明来自 PR #532；精确 main full CI 44019654136 attempt 1 通过，两个站点采用同轮 amd64 镜像。没有新增迁移或 helper 安装，超过 256 MiB 的原件仍需旧接收端更新。物理 iPhone 尚未新增验收。[需求及验证边界](../requirements/2026-11-17-video-update-regressions/README.md)

## 此前主站 2026.11.16.2 已回读，家庭站传输受阻（2026-11-16）

用户已精确确认 `52686c2399be01f98e22b543d0c688ea56330e1b`／`2026.11.16.2` 依次发布两站。production／ai.shui.click 固定入口已取得 DEPLOY_VERIFIED，并于北京时间 21:49:08 独立 READBACK_OK；家庭站 home-frp／mijiu.cloud 两次固定发布均在镜像导入阶段因 SSH 断连停止，尚无本批发布回执或独立回读，未进入维护／切换；网络恢复前暂停再次发布。此前两站 a591e8fa／2026.11.16.1 均通过基础设施回读，但 iPhone 链接视频体验未通过，故追加本次真实设备取证与修复。[两站实际回执与故障边界](../../RELEASING.md#release-video-transfer-20261116)

源任务密钥交接兼容和 V3 弹窗修复来自 PR #530，本地 97／97 浏览器与精确 PR／main full CI 首轮通过，单元夹具超时与分阶段续验分别保留。同轮镜像已校验，两站只读预检通过。真实 iPhone 已通过可信本地合成两模式验收；主站上线后桌面双引擎的真实后台交接检查通过，USB iPhone 已断开，用户真实链接反馈待回收。最终 UI 为双引擎 20 组布局证据。[当前需求及验收范围](../requirements/2026-11-13-chat-video-interaction/README.md)

## 此前完整回读：聊天顶栏 A 方案（2026-11-10）

ai.shui.click 和 mijiu.cloud 均已运行 `39a01b2f7d901960828c9e5db11fd975cc1f2779`／`2026.11.10.1`。北京时间 13:01:36 和 15:59:20 两站分别通过独立回读。家庭站已恢复公网访问，首页与健康接口均为 HTTP 200，运行镜像、数据库、存储、公开前端资源与新建 WebSocket 均已核验。[本次发布与回读](../../RELEASING.md#release-chat-notice-rail-20261110)

## 家庭环境迁移历史（2026-11-09）

mijiu.cloud 从东京经独立 FRP 接入家庭服务器，家庭端从空库开始运行应用和备份。固定发布与独立公网回读均通过，当前应用为 `2d90066527fc8967237901d9988206a7dd80fa15`（2026.11.06.4）。东京继续承接 HTTPS 和 TURN，旧应用已停。此次迁移范围仅含 mijiu.cloud。主站 ai.shui.click 最近一次发布见 11 月 7 日记录。[迁移结果及恢复条件](../../RELEASING.md#release-home-frp-20261109)

## 历史生产：四项审计整改已发布至两个环境（2026-11-07）

主站ai.shui.click和东京mijiu.cloud均运行 `2d90066527fc8967237901d9988206a7dd80fa15`／`2026.11.06.4`。用户精确确认后，各一次成功切换、取得DEPLOY_VERIFIED，并于北京时间06:52:39／07:03:31独立READBACK_OK。两站应用与备份running／healthy、维护门移除，SHA／镜像、HTTPS／数据库／存储、公开资源及新WebSocket全部通过；TURN运行但无健康探针。详见[双环境发布记录](../../RELEASING.md#release-audit-remediation-20261107)。文档main后续前进不改变线上应用SHA。

A接收原子提交与有界修复、B依赖审计归零、C增量投影/有界长列表及节点回收、D未读SQL优化全部合入PR517。最终干净源1310项、95/95浏览器入口与精确PR/main完整CI通过；45组渲染、45组补收、六端身份/序号一致、30分钟混合运行后完整备份追平1428及异室恢复750条消息/10个原件均通过。万条首窗中位数25–27ms，10万条冷未读P95约3.35ms。失败历史和口径见[整改需求](../requirements/2026-11-07-audit-remediation/README.md#最终冻结验证与双环境交付2026-11-07)。本轮无物理iPhone，原生查找仅覆盖挂载窗口、选区期间冻结窗口的V1取舍保持。

## 逻辑、性能与交互自动化审计（2026-11-06）

基于 `2e37ddde838541cccc44fd4002a182a7ddc7edc5` 的审计仅新增探针和证据文档，产品代码未整改。双引擎复现提交后outbox清理失败污染持久化控制边界（P1）；另确认万条历史重建约2秒、开发测试依赖风险及大积压未读查询容量机会。现有163文件／1304项与93／93浏览器入口通过，补收及长历史各45个样本完成，30分钟混合运行两端1408个事件一致；通话／私有归档／恢复专项通过。备份末尾仍落后115个序号，六端导航扩展未完成，物理iPhone按用户要求延期。测量口径、首次失败、补测、未验证项与整改验收由[审计报告](../../audit/2026-11-06-comprehensive/report.md)和[需求记录](../requirements/2026-11-06-comprehensive-audit/README.md)持有，候选与CI由关联PR追踪；原审计阶段未发布；整改后的当前生产状态以上方2026-11-07节点为准。

## 此前完整回读版本：多设备同步性能 V2（2026-11-06）

该批主站 ai.shui.click 与东京 mijiu.cloud 均运行 `d45348902cc140739f79caea39485ed9fb8eb281`／`2026.11.06.1`。用户精确确认双环境发布后，两环境分别取得 DEPLOY_VERIFIED，并于北京时间 **19:00:28／19:10:51** 完成独立 READBACK_OK。应用与备份 running／healthy，维护门移除，镜像、HTTPS、公开资源与新 WebSocket 均通过；TURN 运行中但无健康探针。发布批次、主站首次 DNS 失败回滚、下载超时及用户切回网络后成功接续的完整记录见[本次发布记录](../../RELEASING.md#release-chat-sync-v2-20261106)。

应用 [PR #510](https://github.com/zdaiwmm/shui-IM/pull/510) 的本地 1304 项、93／93 浏览器入口与精确应用 main CI 42193042270 均通过。大备份对象独立加密保存、补收复用有界密文，备份减少重复读页并在补收完成后恢复调度；性能、消息完整性及恢复覆盖见[需求 V2](../requirements/2026-11-06-chat-sync-performance/README.md)。实体 iPhone 按用户安排稍后，未把模拟验证写成真机通过。后续文档 main 不改变本次线上应用版本。

## 此前完整回读版本：两环境 2026.11.04.4（2026-11-04）

该批两站实际应用提交均为 `47cfcea64ad0c269dc086db2d9a40edf4147c6c3`，当时分别独立回读通过；11 月 6 日发布尝试与当前证据级别以上方节点为准。链接视频支持粘贴识别、在已解锁聊天中收起继续下载、查看进度和直接播放私有下载。聊天首屏优先显示已有大视频封面或占位。发布批次及验证范围见[双环境记录](../../RELEASING.md#release-link-video-v2-47cf)，上一版本见[链接视频首次发布](../../RELEASING.md#release-x-video-dual-20261104)。

上一批上线的东京访客统计与后台域名待办见[11 月 3 日发布记录](../../RELEASING.md#release-chat-unread-dual-20261103)。

## 两环境故障编号查询已上线（2026-11-03）

两个环境均已发布 `2026.11.03.3` / `60882de7a9eb2c6572784b28c2f52ff0a44ff6b2`。主站和东京分别于北京时间 19:44 和 19:55 完成独立回读。三种合成故障在本站均可按编号查到具体步骤，跨站均查无记录。[发布回执与验收范围](../../RELEASING.md#release-fault-feedback-20261103)

## 两环境已上线设备加入中断后的发送恢复（2026-11-03）

production 与 tokyo-public 均已发布 `2026.11.03.2` / `ff60bc63846b8fdd2b1540db80ec667019f81541`。北京时间 18:24 和 18:32 分别完成独立回读。原设备在加载新版后由正常待发流程核对旧申请。实际用户恢复结果尚未观测。[两环境回执](../../RELEASING.md#release-device-add-send-recovery)

## 多设备聊天进入与桌面回复已发布到两环境（2026-11-03）

2026.11.03.1 对应应用提交 `1b4fdf9113c793bfc9e8be704363cf9b1d1375a0`。用户在本聊天确认“发布到两个环境”。[精确主线完整 CI](https://github.com/zdaiwmm/shui-IM/actions/runs/41577532838) 首轮通过。production（ai.shui.click）和 tokyo-public（mijiu.cloud）各执行一次固定入口切换，均获得 DEPLOY_VERIFIED。独立 READBACK_OK 分别于 04:52:39 UTC 和 05:00:32 UTC 取得。脱敏证据位于公共 Git 目录 quiet-room-deliveries/evidence/chat-entry-reply-20261103。

## 历史发布：两环境2026.11.02.3，东京独立回读待完成（2026-11-02）

用户确认应用`54c104fb24149683e8392ae7e306bbab072bb904`／2026.11.02.3发布至production／https://ai.shui.click与tokyo-public／https://mijiu.cloud。两环境固定入口均取得DEPLOY_VERIFIED，各仅一次实际切换且冷备份校验通过；主站独立READBACK_OK于UTC12:17:51.347完成，8643ms，公开／容器资源及新WebSocket完整通过。东京独立回读与唯一一次同SHA只读重试均在public-artifacts阶段失败（17401ms／16146ms），仍为READBACK_REQUIRED；独立公开与容器资源比较、新WebSocket未执行。两环境SHA／镜像、应用与备份running／healthy、TURN running／探针none、维护门absent、HTTPS／数据库／存储通过，管理员主站开／东京关，通话均开。[本批发布记录](../../RELEASING.md#release-safari-storage-media-both-20261102)与[需求V1](../requirements/2026-11-02-safari-storage-media-loading/README.md)保存授权、准备失败和实际结果。东京回读门禁未满足，本批资源保留，未执行清理；真实iPhone后台故障仍未复现，文档提交不替换获批应用。

## Safari 存储恢复与媒体/引用语音 V1（2026-11-02，两环境已发布）

[PR #486](https://github.com/zdaiwmm/shui-IM/pull/486)已正常合并为应用`54c104fb24149683e8392ae7e306bbab072bb904`/2026.11.02.3，与冻结源9ef494c5文件树一致。存储连接/纯读取有限恢复且不重放写事务；中央媒体胶囊固定尺寸、跳过旧阶段；引用语音时间右8px/底6px。159文件/1272项及91个浏览器入口完成本地覆盖：首次完整命令在发送重试次数上限处失败，同树原样定向复验一次通过（254≤266），再顺序接续49/49，首次失败保留、差异原因未定位。精确PR完整CI41428184898 attempt1成功；[精确应用main CI41432875130](https://github.com/zdaiwmm/shui-IM/actions/runs/41432875130) attempt1完整成功，同轮双架构镜像通过。三项专项双引擎通过，真实iPhone后台故障未复现。[需求V1](../requirements/2026-11-02-safari-storage-media-loading/README.md)拥有确认、失败与证据；实际发布和独立回读以上方当前节点为准。

## 上一批生产：两环境2026.11.02.2，东京该版独立回读未完成（2026-11-02历史）

用户在本聊天精确确认`2026.11.02.2`／`18275d5d4b7cb47dcb2ef357c42ded37f7e012a2`至production／https://ai.shui.click及tokyo-public／https://mijiu.cloud。两个环境固定入口均取得DEPLOY_VERIFIED，各仅一次实际切换且冷备份校验通过；主站于UTC10:43:39.775独立READBACK_OK，3163ms，公开／容器资源及新WebSocket完整通过。东京独立回读及一次同SHA只读重试均在public-artifacts超时（14561ms／28322ms），仍为READBACK_REQUIRED；一次30秒补充下载诊断也超时，未完成独立资源比较和新WebSocket验证。两环境服务器SHA／镜像、应用及备份running／healthy、TURN running／探针none、维护门absent、HTTPS／数据库／存储通过；管理员主站开／东京关，通话均开。[本次发布记录](../../RELEASING.md#release-old-device-catchup-both-20261102)保存发布、回读及下载证据；不再次切换，不将补充检查冒记成功。未新增真实旧端、物理iPhone或历史补回验证；东京回读门禁未满足，本批资源保留，文档及后续应用main不替换获批应用。

## 旧设备大量消息补拉 V1（2026-11-02，两环境已发布）

用户确认修复并授权验证后合并 PR，随后精确确认双环境发布。[PR #484](https://github.com/zdaiwmm/shui-IM/pull/484) 已正常合并为应用 `18275d5d4b7cb47dcb2ef357c42ded37f7e012a2`／2026.11.02.2，树与冻结源 bffaaea2 相同。保留字节分页续页标志、原子写失败不误记过期、成员同步中断重连续传；三设备 Chromium／WebKit、完整159文件／1272项及91/91浏览器、本地独立通话专项通过。精确 PR CI41417202541 attempt2成功，[精确应用主线CI41421734394](https://github.com/zdaiwmm/shui-IM/actions/runs/41421734394/attempts/2) attempt2完整成功并核对同轮双架构产物。首次入口清单失败、PR重发次数超限与原样复验、主线动画断言失败后取消剩余作业及一次完整原样复验由[需求V1](../requirements/2026-11-02-old-device-catchup/README.md)保留。该批两个环境已发布，主站独立回读成功、东京该版完整回读未完成；当前版本以顶部发布节点为准。未核验真实旧端，已被旧版误跳过且纪元密钥已销毁的历史不承诺自动补回。

## 媒体发送尺寸与反馈占位文字 V1（2026-11-02）

发送图片、视频、相册及表情改为全程20px与最终回执同宽，反馈两字段加入11语言占位文字；普通文件和接收处理保持。最终候选e2b62a04的本地构建、159文件／1,268项、媒体／视频／语言反馈及追加双引擎Safari交互通过；版本2026.11.02.1，[PR #481](https://github.com/zdaiwmm/shui-IM/pull/481)精确完整CI41400137583 attempt2成功，已正常合并为bd251525；精确应用main CI41402998712 attempt1完整成功。首轮旧24px断言、WebKit请求错误及一次原样失败分组重跑由[本次需求](../requirements/2026-11-02-media-capsule-feedback/README.md)分别记录，不把旧失败改写为通过。两环境已固定入口发布，主站独立回读成功，东京固定回读受公开资源下载超时阻断，见下方生产快照。

macOS先只读定位旧构建缺少文件菜单与Command-O，用户随后明确要求实际修复，已安装正确原生包并验证菜单、快捷键、输入／取消及来源拒绝；未改其他任务源码或清理本机数据。该临时签名容器仍不具备通行密钥关联，用户确认无开发者账号并选择Safari网页App，已通过系统菜单安装和打开。用户在其原生“应用程序URL”中自行填入加入链接，后续通行密钥与实际加入由用户完成，未保存链接或宣称验证成功。具体追加授权、包摘要、Apple依据及接续方式见同一需求；下方生产快照不因本机安装而更新。

## PC适配 #405：两个环境已发布（2026-10-30）

用户确认保留后来#418的PC设置内容页，补齐720px阅读轨／28px内距、返回焦点、列表返回设置与图库头部。原#405动画阻塞由控制器同步等待解决，另修复离线计数夹具的缩窗基线；原断言与安全边界保持。最终干净源159文件／1268项及90/90浏览器通过；[PR #477](https://github.com/zdaiwmm/shui-IM/pull/477)及#405均合并为应用`3ed5f8a907e7c73be7aa05c7a53b8fc039900014`／2026.10.29.5，树与验证源相同。精确PR CI40878438586与main CI40883165466均attempt1完整成功。用户随后精确确认，本批现已发布至两个环境并独立回读；未启动局域网服务，也未新增物理iPhone或Windows实机验收。[同一需求记录](../requirements/2026-10-25-pc-ui/README.md)保留源映射、用户协调顺序及历史失败。

## 上一批生产：2026.11.02.1，东京该版回读未完成（2026-11-02历史）

用户当时确认媒体胶囊与反馈占位文字修复发布生产，随后追加东京环境；应用固定`bd251525cc385084db9261e7bedde0015abe596a`／`2026.11.02.1`。production／https://ai.shui.click与tokyo-public／https://mijiu.cloud均由固定入口核对DEPLOY_VERIFIED，各只有一次实际切换，冷备份校验通过。主站独立READBACK_OK于UTC07:53:51.687完成；东京该版固定回读两次在public-artifacts超时，未取得READBACK_OK，不能把历史失败改写成完整回读成功。当时两环境应用与备份running／healthy，TURN running／探针none，维护门absent，SHA／镜像及HTTPS健康一致，主站公开与容器产物及新WebSocket完整通过。[发布记录](../../RELEASING.md#release-media-feedback-both-20261102)保留下载失败、两个精确发布及东京主脚本响应超过10秒的诊断。现已获批上方新版本接续，不再续发旧版；只对本轮实际发布的精确SHA回读。文档main不替换线上应用SHA，原生App安装及真实用户通行密钥状态独立记录。

## 上一批生产：两个环境运行 2026.10.29.5（2026-10-30历史）

用户确认「确认，发布生产，并且要保证今天处理的问题都发布」后，production／https://ai.shui.click和tokyo-public／https://mijiu.cloud已依次更新到上述精确应用。固定入口各执行一次并核对DEPLOY_VERIFIED，独立READBACK_OK分别于UTC00:06:32.268和00:14:49.619完成。应用／备份running且healthy，TURN running／探针none，维护门absent，SHA／镜像、HTTPS、公开与容器产物、新WebSocket全部一致。[发布记录](../../RELEASING.md#release-pc-day-batch-both-20261030)拥有授权、前版、冷备份、镜像与计时；后续文档提交不替换线上应用。

10月29日已完成的应用锁、首次聊天／Safari键盘、双方媒体时间、PC适配、钉钉白屏和后台动态码代码均经祖先核验包含在本版。后台新域名迁移仍待DNS／证书／来源配置与验收：production继续原admin.mijiu.cloud和原绑定，东京后台仍关闭。两个HTTP证书引导站点已准备，应用SSH发布不依赖Mac解锁或阿里云网页登录；待办详见后台需求与发布记录，不再列为应用发布阻塞。

## 上一批生产：两个环境运行 2026.10.29.2（2026-10-29历史）

用户精确确认后，production／https://ai.shui.click和tokyo-public／https://mijiu.cloud均已更新为应用`4dd34c7df8bcae76d246bca2df86d7e7ac34a693`／`2026.10.29.2`。固定入口分别核对DEPLOY_VERIFIED，独立READBACK_OK分别于UTC11:12:53.346和11:28:32.381完成，均首次通过。两环境应用与备份running／healthy，TURN running／none，维护门absent；精确SHA／镜像、HTTPS、公开与容器产物、新WebSocket一致，production管理员开启、东京关闭，通话均开启。[发布记录](../../RELEASING.md#release-inapp-media-keyboard-both-20261029)拥有精确授权、前版、批次、冷备份、镜像及分段计时；后续文档SHA不替换线上应用。

本批PR #470纳入原应用锁／首次聊天PR #453并统一媒体时间回执，PR #471补Safari原生窗口失焦后的编辑器恢复。最终干净源158文件／1248项及89/89浏览器入口全部通过；精确PR与[精确main CI40859735589](https://github.com/zdaiwmm/shui-IM/actions/runs/40859735589)均attempt1完整成功，合并树与验证源一致。用户在同一USB iPhone／iOS27.2本机实际组件重复验收，确认每次可直接重开键盘；Telegram原生应用锁和真实公网双设备通话未新增实测，截图／录屏证据缺口保持。

[需求记录](../requirements/2026-10-29-inapp-media-keyboard/README.md)拥有首批失败、真机焦点证据及当时盘点。该批发布时旧PC适配#405仍有未合并增量，现已由顶部后续批次交付；旧#460续发已由#465交付，#463为旧文档对账。对账不再次发布；工作树与证据按固定工具核验。

## 上一批生产：两个环境运行 2026.10.28.8（2026-10-28历史）

用户在展示完整SHA、两个来源、CI／预检与未验证项后明确回复「确认，两个环境都发布」。当批两环境应用均为 `c1b3a9a2815bf36206f6e39cdb50fcd68e255b07`／`2026.10.28.8`；[精确main完整CI40693257651](https://github.com/zdaiwmm/shui-IM/actions/runs/40693257651) attempt1通过，包含本任务及此前已合并更新。后续知识库提交不替换线上应用SHA。

| 环境 | 本次前版 | 独立回读完成（UTC） | 当前证据 |
| --- | --- | --- | --- |
| production／https://ai.shui.click | `11ecacf422e794a102e958ec810ad31afe38c16c` | 13:41:41.777 | 原命令成功已恢复核实、READBACK_OK；外层云查询失败保留，缺少外层DEPLOY_VERIFIED |
| tokyo-public／https://mijiu.cloud | `054d868eff8bfc6575721a5e4cd16145864d1362` | 13:52:49.674 | 固定DEPLOY_VERIFIED及独立READBACK_OK |

两环境应用与备份均running且healthy，TURN running且探针none，维护门absent；精确SHA／镜像、HTTPS／数据库／存储、公开与容器资源及新WebSocket通过。production管理员启用，东京关闭，通话均启用。[发布记录](../../RELEASING.md#release-chat-link-preview-both-20261028)拥有唯一请求、原云状态查询中断、切换中首次回读失败、原命令退出0／Success与精确成功标记的恢复证据，以及两个最终回读。没有重复切换或把失败工作流改写为绿色。

东京在本次更新前实际已运行2026.10.28.2，由实时预检与既有脱敏交付记录核对；下方首发段落保留为历史。两环境来源、配置及数据独立；本轮没有新增物理iPhone、原生标签偏好、真实双设备公网通话或独立安全外审结论。对账在第二个不含部署配置的工作树进行，资源按固定清理规则逐项核验。

## 新消息与本人设备接入 V2：已随本批发布至两个环境（2026-10-28）

[PR #461](https://github.com/zdaiwmm/shui-IM/pull/461)已合并为应用`e1dec75e75967908149ca7e096a48d973f0844c7`／`2026.10.28.7`：新消息胶囊在输入框上方屏幕居中，锁定提示向上避让；接收解除待发等待，授权卡片稳定、双密室独立接入、上限toast及拒绝后旧密文重复发送循环修复完成。最终head9aa50的[完整PR CI40683922211](https://github.com/zdaiwmm/shui-IM/actions/runs/40683922211)及精确应用[主线CI40685667539](https://github.com/zdaiwmm/shui-IM/actions/runs/40685667539) attempt1均通过，合并文件树与PR head相同。本地1198项及43＋36＋9个浏览器入口全部覆盖通过；源码等价、环境与夹具失败及有界复验由[需求记录](../requirements/2026-10-28-chat-entry-device-access/README.md)拥有。本机main已集成应用；现随2026.10.28.8发布至两个环境，未启动局域网服务，物理iPhone未验证。

## 媒体发送连续性 V1.1：已随本批发布至两个环境（2026-10-28）

上传至正式消息复用同一行、媒体外框与固定状态槽；时间在服务确认后才显示，表情底行保持24px，聊天接管发送后清除表情面板的重复过程提示。最终源 `b7ba7fc93c9032f7b22daddc8cb0307e4757be13` 的本地完整1192项测试、88个浏览器入口及[完整PR CI40673111733](https://github.com/zdaiwmm/shui-IM/actions/runs/40673111733) attempt1通过。[PR #464](https://github.com/zdaiwmm/shui-IM/pull/464)已合并为 `6198839a16c9bc79d7b23da599d13daa952f7d0d`／2026.10.28.6，文件树与验证源一致；本机main已快进，无运行中的本项目局域网服务，真机未验证；现随2026.10.28.8发布至两个环境，生产证据见上方当前快照。[需求记录](../requirements/2026-10-28-media-send-continuity/README.md)拥有确认、原型、资源失败后一次有界重跑及正式交付证据。

## 网页链接预览 V1.1：已发布至两个环境（2026-10-28）

用户确认最终方案并授权两项续发回归修复和检查后合并。[PR #465](https://github.com/zdaiwmm/shui-IM/pull/465)已正常合并为应用 `c1b3a9a2815bf36206f6e39cdb50fcd68e255b07`／`2026.10.28.8`。输入紧凑预览、固定加密大小图快照、新标签及旧端降级保持；请求合并续发、当前连接、准备进展和原限流／有界发送断言均有证据。组合源本地构建／1246项、43＋37＋8完整88浏览器入口与[精确PR完整CI40689413752](https://github.com/zdaiwmm/shui-IM/actions/runs/40689413752) attempt1通过；第二片遗漏构建后的单次补建／续跑及所有历史失败由[需求记录](../requirements/2026-10-28-chat-link-preview/README.md)拥有。[精确应用主线CI40693257651](https://github.com/zdaiwmm/shui-IM/actions/runs/40693257651) attempt1完整成功；文档对账提交不替换上述应用SHA。两环境已按本次精确确认完成更新和独立回读；production外层云查询失败与原命令恢复证据分别保留，详见上方当前快照。物理iPhone及原生标签偏好未新增验收。

## 浏览器创建密室数量限制 V1：已随本批发布至两个环境（2026-10-28）

当前浏览器最多创建3个密室，加入不占名额；原始创建身份核验、同房间去重、移除释放名额和跨标签页保存复核已实施。超限保留来源并显示指定toast；恢复凭证页删去完成三步后显示已设置的说明，原流程保留。Chromium／WebKit创建限制及既有邀请／凭证回归均通过；最终候选 `83ae3085298c2d3473d182abc1be13edb6fc983c` 的[完整PR CI40659338970](https://github.com/zdaiwmm/shui-IM/actions/runs/40659338970) attempt1全部通过，含155文件／1184项测试、87个浏览器入口、通话及双架构镜像，verify成功。[PR #457](https://github.com/zdaiwmm/shui-IM/pull/457)已合并为 `c423647bd17ae85608cf8217a89815c41e8c9ef9`／`2026.10.28.4`；[需求V1](../requirements/2026-10-28-browser-created-room-limit/README.md)持有本地整轮限制与确认边界。现随2026.10.28.8发布至两个环境，物理iPhone仍未验证。

## Safari 底部网页区域与键盘重开 V2：已随本批发布至两个环境（2026-10-28）

用户确认本次免原型直接修复。[PR #452](https://github.com/zdaiwmm/shui-IM/pull/452)已合并为应用 `e970de778d4b95d40cd22da76acd6ddc76d2601f`／`2026.10.28.3`，与最终精确候选完整文件树一致。仅既有网页衬底在编辑时保留键盘，原生操作收起后可再次点按重开；其他区域保持原规则。干净源完整 86／86 浏览器入口通过，最终精确 PR 完整 CI40654313238 attempt1 通过；本机首轮单元超时、有界复验、旧候选 CI 超时及真机通道缺口由[需求记录](../requirements/2026-10-28-safari-keyboard-hit-area/README.md)拥有。现随2026.10.28.8发布至两个环境，精确应用与回读见上方当前快照；真机缺口保持。

## 东京通话中继权限修复 V1：已随本批发布至两个环境（2026-10-28）

[PR #451](https://github.com/zdaiwmm/shui-IM/pull/451) 修复重复未指定地址拒绝项造成的公网中继403，保留内网／回环／云元数据保护；新增九项白名单外权限回归，避免实验室白名单掩盖错误。完整精确 PR CI 通过，候选为 `054d868eff8bfc6575721a5e4cd16145864d1362`／`2026.10.28.2`，精确主线完整 CI40651713869 attempt1与固定核验器均通过，新环境普通更新 doctor 通过。它还包含主线最近在线保存修复；本次实时预检确认东京此前已运行该应用，旧知识库首发快照已过时。当前经用户精确授权随2026.10.28.8发布至两个环境，见上方当前快照。[需求与验证](../requirements/2026-10-28-turn-public-peer-policy/README.md)保留隔离复现、CI 原生媒体及本机两轮超时的区别。

## 东京独立对外环境首发历史（2026-10-28）

本节为首发阶段记录；当前应用及证据以本页顶部为准。`tokyo-public`／`https://mijiu.cloud` 已按用户精确确认首发应用 `39af219c330b9348aa7b0d2162e5c7c5336340db`／`2026.10.27.4`，完整 CI、固定 `DEPLOY_VERIFIED` 和 `06:52:29Z` 独立 `READBACK_OK` 均通过。应用、备份、HTTPS、资源及新 WebSocket 一致；管理员关闭，TURN 仅确认运行。新 Lightsail 东京 24 美元实例、来源、凭据、数据及备份均独立；原自用 `production`／`ai.shui.click` 未执行变更，下方旧环境发布记录不被新环境 SHA 替代。

首份快照已离机复制并在空目录恢复校验；容量及本地备份新鲜度检查与保守产物保留定时器已启用。14 个大陆／海外探针 HTTPS 采样全通过，但合成强制中继媒体测试失败：已隔离复现 `::` 拒绝项产生拒绝所有地址的问题，修复及其新版本发布尚未完成。单次 Mac 副本不代表持续自动离机备份或不可变存储，外部告警、真实双设备／跨网络及独立外审仍缺证据。[发布记录](../../RELEASING.md#release-aws-tokyo-mijiu-20261028)和[需求 V1.1](../requirements/2026-10-27-aws-tokyo-public/README.md)持有证据及失败恢复过程；对账不再次部署。

## 最近在线时间 V1：已随本批发布至两个环境（2026-10-28）

[PR #448](https://github.com/zdaiwmm/shui-IM/pull/448)已合并为 `2094c62889751fef48490a117eccb963b87b8930`／`2026.10.28.1`。每空间／参与者仅保存最近一次确认聊天在线时间；当前在线状态仍实时计算，胶囊样式不变。最终源本地 155 文件／1184 项、86/86 浏览器入口，以及精确 PR 完整 CI 均通过；合并文件树与验证源相同。需求确认、主线 CI 定位、失效旧时间及真机边界由[需求记录](../requirements/2026-10-28-presence-last-seen/README.md)拥有。合并阶段曾按用户要求先不发布；本次经精确双环境授权，现随2026.10.28.8发布，见上方当前快照。

## 部署效率 V1 已发布（2026-10-27 20:19）

[第一批PR #439](https://github.com/zdaiwmm/shui-IM/pull/439)合并为`da6f7d6`，补按耗时分片与精确本地验证复用；[第二批PR #440](https://github.com/zdaiwmm/shui-IM/pull/440)合并为候选`69b437c2f016aecde5063fff1be7070ebf1ac0cf`，补10秒启动期探针及最长6分钟的独立回读观察。原健康判定、宽限期、备份／回滚边界、全部浏览器及精确CI门槛保留。

两批精确PR完整CI均通过，第一批精确main完整CI通过（590秒）。69b437c的主线轮被后续发布文档更新取消，未通过；后续`11ecacf422e794a102e958ec810ad31afe38c16c`仅改文档，应用及验证代码与69b437c相同，[该精确main CI40499312268](https://github.com/zdaiwmm/shui-IM/actions/runs/40499312268) attempt1完整成功（649秒），Full application verification及同轮双架构镜像通过，固定精确CI核验器通过。该精确应用已按用户本次「确认，发布」上线，本文档提交不替换它。[需求记录](../requirements/2026-10-27-deploy-efficiency-v1/README.md)拥有逐层证据、执行指纹修正、合并历史处置及计时口径。唯一[发布40502197172](https://github.com/zdaiwmm/shui-IM/actions/runs/40502197172)及首次独立 READBACK_OK 均通过，固定入口与回读合计286599ms（约4分47秒）。生产实测备份首次探针在启动10.007秒后成功，原判定与宽限期保持；[发布记录](../../RELEASING.md#release-deploy-efficiency-v1-20261027)拥有完整定位与计时边界。

## 审计整改两批 V1 已发布（2026-10-27 19:28）

用户确认整改方案V1并授权执行；[第一批PR #436](https://github.com/zdaiwmm/shui-IM/pull/436)合并为 `668407ca5e762e591b9c07731510019ef832ac81`，补可信来源、四路写入限流、后台来源额度及畸形路径400，并澄清当前新旧格式规则。[第二批PR #437](https://github.com/zdaiwmm/shui-IM/pull/437)合并为应用 `7516e8e49959f7b24a5bfb305e5aa820191c4931`／`2026.10.27.4`，补手工备份容量准入、显式保留策略及隔离计时演练；与最终组合源 `15774ff` 完整文件树一致。

第一批完整本地86浏览器入口通过；组合本地153文件／1144项及灾备专项31项通过，两批精确PR完整CI均通过。原备份候选的旧空间恢复超时、取消的旧源复验、必要文档冲突集成及各层证据分别由[第一批记录](../requirements/2026-10-27-audit-abuse-hardening/README.md)和[备份记录](../requirements/2026-10-27-audit-backup-safety/README.md)拥有，不将未复现错误认定已修复。

应用 `7516e8e` 的[精确main完整CI40490796677](https://github.com/zdaiwmm/shui-IM/actions/runs/40490796677) attempt1已通过，含全部浏览器、通话及同轮双架构镜像。用户随后明确授权上述完整SHA、代理安装及实际链路验收。唯一[发布40494694818](https://github.com/zdaiwmm/shui-IM/actions/runs/40494694818)取得DEPLOY_VERIFIED，同SHA最终独立READBACK_OK于2026-10-27T11:28:01.568Z完成；两次备份starting回读按原窗口后续跑，没有再次切换。实装nginx、实测代理peer及新容器信任配置一致，主站／后台伪造XFF不能重置来源预算，另一实际来源有独立额度，自然窗口恢复；细节由[发布记录](../../RELEASING.md#release-audit-remediation-20261027)拥有。真机及独立外审没有新增结论；外部告警渠道和不可变存储继续按用户决定另定。本文档提交不替换线上应用SHA。

## 失效邀请创建修复已发布（2026-10-27 18:03）

[PR #434](https://github.com/zdaiwmm/shui-IM/pull/434)的失效邀请入口修复及[PR #435](https://github.com/zdaiwmm/shui-IM/pull/435)的验证取样续修已发布为应用 `e6dfcedccedd8b8adcea9a97224478c23fd59578`／`2026.10.27.3`。失效后创建正常，已有密室仍要求原应用锁，迟到结果保留隐私门禁；产品文件与原520f2f7相同，新增差异仅测试及记录。[需求记录](../requirements/2026-10-27-expired-invite-create/README.md)持有原失败、取样修正、用户改发精确SHA的确认及真机边界。

原520f2f7的main CI两轮失败，未发布；新精确PR与main CI均attempt1完整通过。用户随后明确确认改发上述完整SHA，唯一[发布40484081401](https://github.com/zdaiwmm/shui-IM/actions/runs/40484081401)取得DEPLOY_VERIFIED，独立READBACK_OK于2026-10-27T10:03:16.062Z完成。首次仅备份starting，按原5分钟窗口等待后只续同SHA回读；[发布记录](../../RELEASING.md#release-expired-invite-20261027)拥有精确批次与证据。真机与独立外审没有新增结论。

## 实时视频与语音修复 V1 已发布（2026-10-27 14:41）

[PR #431](https://github.com/zdaiwmm/shui-IM/pull/431) 已合并为应用 `75b01af61eb26ba1cbe5896881c3c354ead3a443`／`2026.10.27.2`，与冻结源 `264142d` 完整文件树一致。修复未选设备退出误挂、邀请失败与接听竞争、接听准备中取消及待挂载摄像头清理；加密与数据格式、TURN 和部署配置保持。范围、用户确认及失败分类由[通话修复 V1](../requirements/2026-10-27-call-reliability/README.md)拥有。

最终源本地完整149文件／1127单元集成、86/86浏览器入口及通话专项通过；精确PR CI attempt2、[精确应用main CI](https://github.com/zdaiwmm/shui-IM/actions/runs/40457899410) attempt1完整通过。首轮未定位WebKit未读Fetch诊断保留于需求记录。唯一[只读预检](https://github.com/zdaiwmm/shui-IM/actions/runs/40459706774)取得PREFLIGHT_OK，用户随后确认上述完整SHA；唯一[正式发布](https://github.com/zdaiwmm/shui-IM/actions/runs/40461354285)取得DEPLOY_VERIFIED，独立READBACK_OK于2026-10-27T06:41:06.647Z完成。首次仅备份starting，等待既有窗口后只续回读，没有重启或再次切换；[发布记录](../../RELEASING.md#release-call-reliability-20261027)拥有批次定位。真机、真实公网长通话和独立外审没有新增证据。

## 待发取消续接 V2 已发布（2026-10-27 11:33）

[PR #428](https://github.com/zdaiwmm/shui-IM/pull/428)合并为应用 `608dfea1e11ba20ddf2456fe380e38ea01230134`／`2026.10.27.1`，与最终源 `d4b6087` 完整文件树一致。取消后持久发送队列不再包含该项；独立加密核验材料仅供已接收消息的迟到回传，正常落盘后原子退役。刷新／重连继续收发，本机隐藏保持；DB16、协议、权限与运维配置未变。

最终干净源完整本地 148 文件／1114 单元、86/86 浏览器入口通过，0 失败／0 未运行，1667475ms；[精确 PR CI 40438327515](https://github.com/zdaiwmm/shui-IM/actions/runs/40438327515)及[精确应用 main CI 40441136003](https://github.com/zdaiwmm/shui-IM/actions/runs/40441136003)均 attempt 1 成功，Full application verification 与同轮双架构镜像通过。唯一[固定只读预检 40442557633](https://github.com/zdaiwmm/shui-IM/actions/runs/40442557633)取得精确 PREFLIGHT_OK，296727ms 含正常审核等待，实际前版为 `926a786`。用户确认上述完整 SHA 后，唯一[正式发布 40443816396](https://github.com/zdaiwmm/shui-IM/actions/runs/40443816396)取得精确 DEPLOY_VERIFIED；首次回读仅备份 starting，等待既有启动窗口后，同 SHA 只读回读取得 READBACK_OK。没有再次切换或运维配置变更。

修复前四个真实故障、夹具／CI 失败与一次定向修正、兼容及旧材料缺失限制见[需求 V2](../requirements/2026-10-27-cancel-accepted-validation/README.md)；[发布记录](../../RELEASING.md#release-cancelled-send-20261027)拥有精确应用定位。真机与独立外审未新增证据，不扩大为整站无故障结论。

## 恢复失败原件清理 R2 已发布（2026-10-27 08:54）

[PR #425](https://github.com/zdaiwmm/shui-IM/pull/425)已合并为应用`926a786e3e20c9148c8df805643c62fdd9edb9c7`／`2026.10.26.3`，与最终源`9246fe5`完整文件树一致。单份原件、随机run／来源范围及小型归属见证避免原件跨库再复制的额外配额；失败按归属清理，保留已有副本、其修复与并发写入。需求、旧候选失败及兼容边界由[恢复清理R2](../requirements/2026-10-27-restore-failure-validation/README.md)拥有，备份追赶优化未纳入。

最终干净源完整本地148文件／1114单元、85/85浏览器入口通过，0失败／未运行，1558905ms；含25恢复用例、两引擎清理保护、无锁并发与旧版兼容。[PR CI 40421681687](https://github.com/zdaiwmm/shui-IM/actions/runs/40421681687)和[精确main完整CI 40424742449](https://github.com/zdaiwmm/shui-IM/actions/runs/40424742449)均attempt 1成功，Full application verification与双架构构建通过。[只读预检40426096627](https://github.com/zdaiwmm/shui-IM/actions/runs/40426096627)取得PREFLIGHT_OK，120197ms，doctor请求66c71ca1仅派发一次；预检读到的前版为9cf771de。

用户确认上述完整应用SHA后，唯一[发布40427980206](https://github.com/zdaiwmm/shui-IM/actions/runs/40427980206)取得精确DEPLOY_VERIFIED。两次独立回读因连接关闭停止；用户报告防火墙IP已改后，仅续同SHA readback-only，于2026-10-27T00:54:52.395Z取得READBACK_OK，3346ms。应用／备份健康、SHA／镜像／公开及容器资源、新连接一致，维护门absent；没有再次切换。具体回执和前次失败见[发布记录](../../RELEASING.md#release-restore-original-cleanup-20261027)，文档对账不替换线上应用SHA；真机与外审边界保持。

## 前批房间运行与归档 V1：已包含当前生产

用户明确免原型实施并授权合并；[需求 V1](../requirements/2026-10-27-room-runtime-archive-v1/README.md)记录边界、DB16升级与回退要求、测量及失败分类。[PR #422](https://github.com/zdaiwmm/shui-IM/pull/422)已合并为应用`9cf771de91598370bc77c1e73128ef5889b8a092`/`2026.10.26.2`，包含独立打开上下文、统一备份状态、加密私有目录与有界正文页，以及接入阶段投影；完整文件树与最终源`1768145`一致。

最终干净源本地148文件/1114项、85/85浏览器入口及通话专项通过；[精确PR完整CI 40368042830](https://github.com/zdaiwmm/shui-IM/actions/runs/40368042830) attempt 1成功。[精确应用main CI 40372398641](https://github.com/zdaiwmm/shui-IM/actions/runs/40372398641/attempts/3) attempt 3完整复验成功，Full application verification及同轮双架构镜像已核对；首轮WebKit未读Fetch诊断未定位，局部attempt 2因镜像轮次绑定不足取消，完整原样复验与全部失败历史见需求记录。[只读预检40375941485](https://github.com/zdaiwmm/shui-IM/actions/runs/40375941485)取得精确PREFLIGHT_OK，88825ms；首轮预检因CI未通过停止。用户随后确认精确应用SHA，固定入口DEPLOY_VERIFIED与独立READBACK_OK均通过；该批生产证据见[历史发布记录](../../RELEASING.md#release-room-runtime-archive-20261027)。

## 前批 PC 八项与 macOS V1：已包含当前生产

用户确认免原型实施，追加更多按钮间距／居中；[需求 V1](../requirements/2026-10-26-pc-eight-macos/README.md)拥有具体范围、失败分类与证据。最终源 `91b7fae` 经 [PR #418](https://github.com/zdaiwmm/shui-IM/pull/418) 合并为应用 `460c57d06081d05419226c5d39f3afb659e1abca`／`2026.10.26.1`，完整文件树一致。包含 PC 几何、输入底色、返回位置及背景转场、列表与多余按钮、本人设备加密申请／系统卡批准、更多按钮，以及独立 macOS 包。

干净源完整本地验收通过 145 文件／1100 项、82/82 浏览器入口，0 失败／0 未运行，1359332ms；[精确 PR CI 40268466936](https://github.com/zdaiwmm/shui-IM/actions/runs/40268466936) 和[精确应用 main CI 40270491736](https://github.com/zdaiwmm/shui-IM/actions/runs/40270491736) 均 attempt 1 全绿，Full application verification 成功，head 已独立核对。用户随后确认发布本批生产；固定入口和独立回读均已通过，后续文档对账不再次发布。

本机包为双架构 ad-hoc 签名，Apple Silicon 启动及正式首页只读检查通过；没有 Developer ID／公证，Intel 执行和实际摄像头／通话未验证。安装包加载同一正式站点，本次网页修复已发布，无需为网页版本重新打包。

本页是带时间的接手摘要，不是实时监控。历史详情保存在 [发布记录](../../RELEASING.md)、
对应需求和 Git；[治理前完整状态快照](https://github.com/zdaiwmm/shui-IM/blob/bc329979e232d16a238190bc069eae32a85af4c9/docs/context/status.md)保留原证据和失败历史。

## 自用环境最近已验证生产：2026-10-27 20:19

- 应用 `11ecacf422e794a102e958ec810ad31afe38c16c`，版本 `2026.10.27.4`；部署效率 [PR #439](https://github.com/zdaiwmm/shui-IM/pull/439)／[PR #440](https://github.com/zdaiwmm/shui-IM/pull/440)及此前审计整改均包含。实际前版 `7516e8e49959f7b24a5bfb305e5aa820191c4931`；后续纯文档 main 不替换线上应用 SHA。
- 精确 main 完整 CI40499312268 attempt 1、固定只读预检通过。唯一[发布40502197172](https://github.com/zdaiwmm/shui-IM/actions/runs/40502197172)取得 DEPLOY_VERIFIED，请求 `eb95c678-cd59-422d-b2bb-688789ff3820`，批次 `20261027T121607Z`；工作流来源464322d，应用与工作流 SHA 分别核对。
- `2026-10-27T12:19:08.249Z` 首次独立 READBACK_OK：应用／备份 healthy、TURN 运行且无健康探针、维护门 absent，SHA／镜像／公开与容器资源及新 WebSocket 一致。无需额外等待、续跑或再次切换。
- 实装10秒启动探针，首探针延迟10007ms且成功；原稳态5分钟间隔、5分钟宽限、10秒超时、1次失败及备份健康判定不变。固定入口与回读286599ms（约4分47秒），不含文档对账；一轮测量不构成固定速度保证。此前19:28代理及真实链路验收见[历史记录](../../RELEASING.md#release-audit-remediation-20261027)，本次未改代理或 helper。

本页为部署时点事实，不是实时监控。[发布记录](../../RELEASING.md#release-deploy-efficiency-v1-20261027)持有回执定位；脱敏生产证据在公共 Git 目录 `quiet-room-deliveries/evidence/deploy-efficiency-v1-20261027/production-evidence.json`。仅按固定入口核验本批资源，活动目录、忽略缓存／专属证据和晚于应用的文档资源按结果保留，不处理其他任务。外部告警／不可变存储另定，真机与外审边界保持。

## 六批项目治理 V1：已包含于当前生产

- 用户确认全部六批并明确「立即实施」；[需求与验收矩阵](../requirements/2026-10-25-project-governance/README.md)拥有范围与结果。
- [PR #415](https://github.com/zdaiwmm/shui-IM/pull/415)合并为代码 `d00b11fd9e9c9d21ed4a482d76dc8714931d7331`；与最终源 `e5aa705` 完整文件树相同。该提交是当前已发布应用的祖先，内部改动已包含于生产；下面保留原批次验证，不追加独立真机结论。
- 本批应用 `530ddf51a03c592959b5db6a765eccc4f2006a51`／`2026.10.25.2` 曾于 2026-10-26 07:03 取得精确切换回执，原应用两次独立回读均受 SSH 连接阻断，不能记为 READBACK_OK。用户批准的临时单地址规则已新增并撤销，恢复原有 9 条。随后由上方已完整回读的 PC 应用接续；[本批历史发布记录](../../RELEASING.md#release-project-governance-20261026)保留各阶段证据，不补发旧版或覆盖最近已验证生产。
- 干净冻结源本地 check:full 完整通过：145文件／1098单元、82浏览器入口，0失败／0未运行，1410104ms。[精确PR完整CI40203889136](https://github.com/zdaiwmm/shui-IM/actions/runs/40203889136) attempt1通过；[精确main完整CI40205549905](https://github.com/zdaiwmm/shui-IM/actions/runs/40205549905) attempt2成功；首轮未确认WebKit原生unread Fetch诊断及原分片13通过／1失败／6未运行保留，通过单作业入口请求的唯一原样复验实际执行完整attempt2，未改代码或断言，不宣称已定位修复。
- 容量测试独立于宿主占用，保留真实文件与策略；新增合成服务器恢复、MLS及跨分块原件校验；时间线呈现投影抽成独立模块，归档去重改用索引；操作影响对照已完成，没有新增正式页面。
- 工作树／旧PR已逐项盘点，未知使用者、未证明集成和脏目录继续保留。追加工作树忽略规则后共享旧main状态干净；三条非法名称引用保全原字节／摘要和有效恢复ref后隔离，常规fetch成功。隔离不覆盖正常分支、工作树或提交。
- 原治理交付时的独占目录为治理树，文档分支 `codex/project-governance-evidence-20261025`，起点为已核实合并SHA；没有复制部署配置。公共Git证据位于 `quiet-room-deliveries/evidence/project-governance-20261025/reviewed-summary.json`，包含本地、只读回读、隔离修复和CI定位。
- 该批提交现已包含于本次固定应用；本轮不修改或清理其任务现场。纯文档对账 SHA 不替代线上应用 SHA。

## 语言与反馈 V1.1：已包含两个环境2026.10.28.8

功能由PR #454合入，已随精确应用c1b3a9a2815bf36206f6e39cdb50fcd68e255b07发布至两个环境；本页顶部生产证据拥有实际发布终点。旧PR #460仍未合并，但其续发请求合并修复已通过PR #465在当前应用重新实现、验证和交付，不再列为缺失功能。原CI重复失败及未定位动画证据仍由[原需求](../requirements/2026-10-28-language-feedback/README.md)保留，不将后续通过改写为旧候选通过。

## 后台仅动态码登录与双域名 V1：代码已发布，域名迁移待完成（2026-10-30）

用户明确直接实施并要求准备东京后台、发布前确认。目标仍为原生产 `admin.shui.click`、东京 `admin.mijiu.cloud`；原生产保留绑定，东京独立初始化。[PR #474](https://github.com/zdaiwmm/shui-IM/pull/474)的TOTP单因素、编号加新码清理、五次失败冷却和旧配置兼容，现随2026.10.29.5发布至两个应用环境；独立回读确认production后台开启、东京关闭。发布后核对原生产绑定／环境文件权限和摘要保持，东京0600绑定仍仅本机保管。新域名DNS、证书、来源迁移和东京首次启用尚未完成；仅HTTP证书引导站点已准备，不将应用上线冒记为双域名开通。[本次需求](../requirements/2026-10-29-admin-totp-only/README.md)拥有原本地安全全量、HTTPS后台专项及后续迁移边界；不再部署较旧版本4。

## 仍开放的边界与证据缺口

- iPhone／iOS 27／Safari 原生键盘、触控、锁屏卡片和认证器验收暂缓；桌面／模拟测试不替代真机。
- 外部独立审阅暂缓，[公开高安全门槛](../../PRODUCTION_SECURITY_GATE.md)继续开放；内部回归与依赖扫描继续执行。
- Mac 主动拉取是现有过渡灾备：离线／睡眠中断、36 小时新鲜度门槛、无独立不可变存储及外部告警送达保证。实际配置和新鲜回执需按 OPERATIONS 回读。
- 原治理盘点时本机盘约 96%、19 GiB 可用，strict 备份成功夹具曾被容量门槛阻断；现已固定测试容量前提，真实生产准入不变。当时工作树约 12.7 GiB，清理不足以使整盘低于 80%；该历史本机快照不代表当前生产容量。
- 证书无人值守续期、整站灾难恢复时间、真实公网通话／网络切换，以及历史未定位浏览器诊断须分别取证；不因后续一次绿色抹去原失败。

## 接续入口

按 [工作流](workflow.md) 隔离、验证和交付；按 [项目地图](overview.md) 定位源码与专项；
按 [决策页](decisions.md) 和对应产品／安全契约处理语义。需求确认、代码存在、自动测试、CI、真机和生产状态分别记录。

## 钉钉重新进入白屏 V1：已随批次发布至两个环境（2026-10-30）

已修复可控复现的零尺寸视口把入口裁为1px及无resize返回后尺寸滞留，保留原应用锁。[PR #472](https://github.com/zdaiwmm/shui-IM/pull/472)按精确源26f9f456合并为 `6d674b68f9182a5e186317ea81fff7402f33012f`／2026.10.29.3；源0525476b本地158文件／1248项及89/89浏览器、最终WebKit入口专项通过，运行内容与最终源相同。[精确PR完整CI40866574542](https://github.com/zdaiwmm/shui-IM/actions/runs/40866574542) attempt2全部成功。现已随顶部2026.10.29.5批次发布至两个环境并独立回读。文档冲突、原超时／动效失败及一次原样复验证据由[需求 V1](../requirements/2026-10-29-dingtalk-cover-reopen/README.md)拥有；钉钉真机未新增验证，不能把可控模拟认定为设备唯一根因。
