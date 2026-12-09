# 链接视频功能意图一致性、任务接续、存储释放与 UI 交互修复

## 身份与当前阶段

- **需求编号／标题**：`2026-12-09-link-video-remediation` · 链接视频四批系统性修复与交互完善
- **当前阶段／下一步**：待验收／远端交付（本机 `check` 与 Chromium／WebKit 浏览器回归已通过，推送 PR 并等待远端完整应用 CI 通过后合入 `main`；生产发布不在此批授权内）
- **规则来源 SHA／任务起始基线／分支**：规则核对自 `origin/main` `fa6c08a7d243a652107ed6fe7a398a12b86f260f`（起始基线与分支 `codex/link-video-remediation-20261209` 对齐该提交）
- **实际任务目录与 HEAD**：本机独立工作树 `link-video-remediation-20261209`（共享源码目录保持只读），具体提交见本批 PR 记录
- **需求类型／是否涉及页面**：跨模块状态机修复 + 局部 UI 交互完善（复用既有 V3 视觉基线与 `src/design-system.css` token，不改变全局视觉方向）

## 方案

- **目标、已知现状与证据**：基于 `3d540b3b`／`fa6c08a7` 两轮独立代码审计（Antigravity + 本地 Codex `gpt-6.2-astra / high` 只读交叉核验），集中修复链接视频在发送意图冲突、回复目标被劫持、准备阶段半途失败残留、保险箱发送收起中止、同会话切页／非锁定切回前台失联、解锁恢复链串行阻塞、恢复批次顺序丢失、双轨重试失同步、私库无法单条删除、来源暂存与上传暂存长期重叠、SW 吞错、旧式 MLS 未拦截发送，以及拖拽样式／双 `click`／单条查看等 12 项 UI 交互问题。
- **范围／排除项**：
  - **纳入范围**：批次 1（发送意图与回复快照）→ 批次 2（接续、恢复批次与双轨同步）→ 批次 3（单条删除、按 `taskId` 交接释放、SW 枚举错误码、旧设备 256 MiB 读前检查与旧式 MLS 守卫）→ 批次 4（12 项 UI 交互细化与 11 份语言包同步）。
  - **明确排除**：不改动 `services/aix-x` 网关、不新增云端视频代理、不扩展 YouTube／分享文案提取／码率选择、不更改 24 小时闲置来源重建契约、不在真机大文件测量前做全流式加密重写；本地视频查看保留半屏内联 `<video controls playsInline preload="metadata">`（移除 `autoplay` 并按来源正确返回）。
- **入口、操作、状态变化及异常边界**：
  - 同源重复操作采用**方案 A（最近一次显式操作优先）**：候选卡片标示「原待发中」，改选「仅下载」须二次确认并同步撤回未完成 `pending-source.share`、已入库旧 `pendingSend` 及未确认离线 outbox；跨标签重复计划一并退休。
  - 排队发送在入队时快照回复目标，仅首条使用快照，保险箱与恢复任务使用空回复目标，绝不消费或清空下载期间新选中的 `replyTarget`。
  - 批量准备先呈现可取消任务页再逐项落盘，取消动作严格限定到本批实际分配的 `sendId` 与 `taskId`，不误伤历史已确认消息。
  - 保险箱内发送提供「取消发送 / 后台继续 / 前往聊天」，收起不再因无 `.chat-shell` 触发 `dispose()` 中止；切回聊天、非锁定回前台及解锁恢复均可自动接续，且解锁恢复与普通附件恢复隔离容错；单实例空白表单可接管 `resume=true`。
  - 私库单条删除在 `navigator.locks` 与 `withVaultMutation` 下原子删除元数据与全部分片，在途先撤回未确认发送，保留已确认聊天历史；来源交接在同一保险箱锁内绑定真实保存条目后按精确 `taskId` 释放 SW 暂存。
  - SW `cipher-transfers.js` 仅持久化枚举 `errorCode`（`quota` / `too_large` / `http_status` / `network` / `truncated`），绝不写入来源 URL、密钥或响应正文；`416` 与弱 ETag 触发 `restart` 并明确提示已从 0% 重新下载。
- **实现思路、关键取舍、兼容及风险**：
  - 严格先固守意图边界与可撤销性（批次 1），再补全自动接续触发点（批次 2），避免旧 `share=true` 或旧 `pendingSend=true` 因自动续跑被放大执行。
  - `PendingLinkDownload` 与 `SavedLinkVideo` 新增批次字段均为可选字段，向下兼容既有持久化记录；`dialog.ts` 仅在显式传入 `draggableHandle: true` 时跳过重复 `click` 绑定，不影响安全表单关闭语义。
  - 风险等级：**高（`full`）**——涉及本机持久化、取消围栏、跨库暂存释放与聊天发送授权。

### 核心流程（Mermaid）

```mermaid
flowchart TD
    A["选中视频并触发「仅下载」或「下载并发送」"] --> B{"同 clip.key 是否已有未确认待发"}
    B -- "是且改选仅下载" --> C["页内确认撤回旧待发"] --> D["原子置 pending-source.share=false 并清旧 pendingSend / 未确认 outbox"]
    B -- "无冲突" --> E["分配 batchId/orderIndex + 快照 replyTarget"]
    D --> E
    E --> F["先进入可取消任务页，再逐项写入计划"]
    F --> G["SW 加密下载（带枚举 errorCode / 弱 ETag 重下提示）"]
    G --> H["storeLinkVideo 落盘并返回真实 savedId"]
    H --> I{"intent.share ?"}
    I -- "false" --> J["按确切 taskId 释放 SW 暂存 → 单条成功页含「查看视频」（无发送按钮）"]
    I -- "true" --> K["同锁核对取消围栏、写入有效发送意图后按确切 taskId 释放 SW 暂存"]
    K --> L["读前检查 256 MiB 能力 → compactMp4 无损整理 → 按 sendId 占位上传"]
```

## 必要设计材料

- **设计依据**：`PRODUCT.md`（链接视频与我的下载）、`DESIGN.md`（链接视频 V3 一致性）、`SECURITY.md`（主动导入 X 视频与后台传输边界）、`docs/design/mobile-visual-standard.md`（2026-11-16 链接视频 V3 还原）及 `src/design-tokens.css`／`src/link-video.css`／`src/notice-rail.css`。无全局视觉方向漂移；本机视频查看保留内联无自动播放控件并按来源返回。
- **原型路径与说明**：[prototype/index.html](prototype/index.html)（纯静态 HTML/CSS/JS，零外部依赖、零内嵌二进制/Base64，浏览器直接打开即可切换浅色/深色主题与 7 大场景 13 个交互子态）。
- **已自查的主要路径、状态、尺寸／主题**：已核查 390×844 移动端明暗主题下的识别骨架态、旧式 MLS 守卫、同源冲突撤回确认、恢复批量列表、分类错误与重下提示、顶部胶囊 `↑` 与独立回复快照、单条仅下载成功页、我的下载单条删除与空间统计、保险箱安全后台发送。
- **模拟能力、未覆盖项和真机限制**：原型与浏览器 E2E 使用模拟来源响应与合成 MP4；物理 iPhone / iOS 27 Safari 的手势手感、系统键盘衔接、熄屏挂起续传与真实 >500 MiB 内存/配额峰值需单独真机实测。

## 确认与授权

| 节点 | 版本及范围 | 用户确认时间、最小脱敏摘要与可核实来源 | 下一步权限／未决项 |
| --- | --- | --- | --- |
| 需求方案与高保真原型 | 本目录方案与 4 批范围（采用方案 A，排除网关代下／多平台／超 24h 确认） | 2026-12-09 当前会话用户审阅方案与高保真效果图后指令“交给 Codex 用 astra 6.2-high 实施此方案，并且完成测试，完成后验收”，未提供独立消息 ID | 已授权 I 实施与本地验收 |
| 远端交付授权 | 落盘需求记录、提交、推送、PR、CI、合并 `main` | 2026-12-09 当前会话用户明确指令“直接落盘需求记录并执行 提交 → 推送 → PR → 等待 CI → 合并 main”，未提供独立消息 ID | 已授权 D 远端交付；生产发布未授权 |
| 变更／本次例外 | UI-12 本地播放保留半屏内联无自动播放控件 | 2026-12-09 已在交付前明示差异，用户确认直接落盘并合入 `main` | 不再改动全站查看器 |

## 验收与交付

| 验收项 | 对应流程／原型 | 实现与验证证据 | 差异／未验证项 |
| --- | --- | --- | --- |
| 全量类型检查、构建与单元/集成测试 | 批次 1–4 全部逻辑与 11 份语言包 | 本地 `npm run check` 通过（183/184 文件，1,446 passed / 4 skipped / 0 failed）；含 `tests/link-video.test.ts`、`tests/link-video-send.test.ts`、`tests/link-source-transfer.test.ts`、`tests/cipher-worker.test.ts` | 无 |
| 链接视频全场景双引擎 E2E | 10 项新增专题场景 + `creator`/`joiner` 主流程 | 本地 Chromium 与 WebKit 分别运行 `tests/link-video.e2e.mjs` 全部通过（双引擎合计 1m 31s） | 合成 MP4 与模拟来源响应 |
| SW 升级、生命周期与相邻视频回归 | 批次 2–4 接续与播放兼容 | 本地 `tests/cipher-transfer-upgrade.e2e.mjs`（Chromium + WebKit，24s）、`tests/frontend-lifecycle.e2e.mjs`（33s）、`tests/video-upload.e2e.mjs`、`tests/video-flow.e2e.mjs` 全部通过 | 物理 iPhone / iOS 27 Safari 未实测 |

- **提交前材料检查**：新增文档与原型均为纯文本 Markdown／HTML（无二进制、无 Base64、无依赖/构建产物误纳入）；`git diff --check` 与 `node scripts/check-docs.mjs` 通过。
- **本地验证／浏览器／真机**：本地构建与 Vitest 全绿；Chromium／WebKit 定向与相邻 E2E 全绿；物理 iPhone 真机（手势、键盘、熄屏 SW、真实大文件峰值）待独立实测。
- **PR／CI／实际交付终点**：待推送分支创建 PR 并等待 GitHub 完整应用 CI 通过后合并 `main`；生产发布不适用本批授权。
