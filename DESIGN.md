# Quiet Room Design System

## 2026-12-10 保险箱相册与文件

创建者保险箱采用[完整相册 V2](docs/requirements/2026-12-10-gallery-glass-tabs/README.md)。顶部保留返回、宽 160px／高 44px 的分类轨道和添加菜单。标签、按钮、菜单以本地 Liquid Glass 控件呈现，深浅主题取当前页面的语义颜色。透镜折射分类文字；媒体像素和页面内容不进入玻璃纹理。减少动态、减少透明度和无 WebGL 的浏览器可使用同一组操作。

真实列表使用当前访问可见的投影，置顶项独立，照片和视频按日期展示拼图；文件显示列表。媒体首次点按显露、再次点按打开，查看器中的关闭和翻页沿用原有手势和权限。收藏、聊天气泡及其查看器沿用各自的布局。

## 2026-12-09 主应用视觉精修

经对照预览确认四项调整：设置页图标改为方案 A 主题微染（`--accent-soft` / `--accent`，高危项使用 `--danger-soft` / `--danger`），分组卡片统一 `12px` 圆角与 `--line-subtle` 细边；数字应用锁页及系统栏采样接入当前 9 套主题 `--paper` / `--surface-raised` / `--accent`；修复暗黑模式表面层级反转并新增 `--surface-overlay`（`paper < paper-pure < surface < surface-raised < surface-overlay`），统一主卡片与弹窗圆角为 `16px`，保留可见表单原位报错（输入修改自动清除并同步提示轨），提示轨层级提升至 `--z-notice: 400`；聊天与相册长按遮罩移除 `backdrop-filter` 过渡改用纯透明度，桌面子页阅读轨统一收敛为 `680px`。

## 2026-12-09 聊天富媒体与语音视觉精修

- 外链视频下载抽屉采用主题遮罩、20px 顶部圆角与浮层阴影。次按钮使用基础表面，菜单使用浮层表面，媒体角标使用中性深色底。文字随根字号缩放，链接输入框保留 16px。
- 消息链接卡按气泡文字颜色着色，草稿按主题强调色着色。加载时扫光周期为 1.6 秒，减少动态时关闭。X 卡页码与时长使用半透明深色胶囊，导航、全屏和停止图标在 44px 热区内显示 32px 圆底。文章阅读器使用主题遮罩、20px 圆角和抬高的页头表面。
- 长按贴纸时，半透明遮罩后仍可见聊天。预览卡最宽 320px，内容可滚动，外卡与操作区圆角分别为 16px 和 12px。表情面板及其控件使用主题表面与细边框。
- 语音录制条与辅助浮层统一使用浮层表面、细边框和小阴影。录音与取消圆球的阴影分别取操作色与危险色，裁剪试听条增加 22% 强调色边框。录音圆球保留 72px，暂停后的发送按钮和裁剪手柄保留 44px 热区。

## 2026-12-09 保险箱、文档阅读器与通话视觉精修

- 保险箱显隐钮、照片详情抽屉和删除确认使用主题浮层表面。详情展开时顶底系统栏与抽屉同色。视频时长采用中性深色胶囊和等宽数字。
- 文档目录与阅读设置半屏面板采用浮层表面、20px 顶部圆角和同色底栏。页码输入与总页数同为 1rem，随根字号缩放，搜索框保留 16px。
- 通话工具栏与画中画统一为 16px 圆角。静音和关闭摄像头时交换通话前景色与底色，来电头像波纹使用主题强调色。
- 自动锁定倒计时保留 28px 胶囊，提示文字为 0.75rem。进度填充在浮层底色上混入强调色，锁定选项之间使用细分隔线。

## 2026-12-09 密室、备份恢复与桌面收官视觉精修

- 密室抽屉、改名弹窗和长按菜单使用主题浮层表面与细边框。长按菜单下方保持透明，邀请半屏使用顶部圆角，底部系统栏与面板同色。
- 归档凭证、恢复确认框与故障提示使用浮层表面。备份隐私说明和自动锁定时长面板统一使用半屏圆角，备份设置与通知卡片使用细分隔线。
- 密室、首次进入、通知与反馈等页面的文字随根字号缩放。指定输入框保留 16px，通知预览卡内的示例文字继续随卡片宽度缩放。
- 桌面侧栏与聊天区使用细边框分隔，聊天工具按钮使用主题表面。在线状态线路的空闲色调整为低彩度中性色，在线色与心跳动效沿用原设计。

## 2026-11-19 X Article 阅读器

文章摘要与标题、作者放在原消息气泡中。阅读器接近全屏，顶部固定关闭图标，正文按原文顺序排版并单独滚动。视频切换时按当前视频比例调整画面。播放器默认静音，用扬声器图标切换声音，图标热区 44px。[确认范围与验收](docs/requirements/2026-11-18-x-post-chat-card/README.md#x-article-与发送后解析2026-11-19)

## 2026-11-10 聊天顶栏提示

浮动设置行左侧是一条弹性提示胶囊，右侧依次为在线状态和设置。短文案同样占满剩余宽度。34px 可见面、44px 热区，切换心形状态时跟随剩余空间伸缩。A 动效进入 320ms，右端圆点向左展开；退出 190ms，文字上提，底板收成细线。减少动态效果使用淡入淡出。普通结果、错误、更新和后台任务共用一个位置，多项待办可打开详情。深色发送气泡的视口渐变首尾分别向外延伸。[需求与流程](docs/requirements/2026-11-10-chat-notice-rail/README.md)


## 2026-11-07 长历史阅读窗口

[已确认原型V1与实现记录](docs/requirements/2026-11-07-audit-remediation/long-list.md)沿用现有聊天外观、日期标签、新消息胶囊和输入工具栏。长历史只挂载阅读位置附近的消息；到达、回执和行高变化保留阅读锚点，引用及首条未读跳转先挂载目标。选区冻结窗口，焦点与活动语音保留少量原节点；锁定立即清理。原生查找覆盖当前挂载窗口，不新增全历史查找或跨未挂载区域选择。

窗口边界提供辅助阅读的前后消息动作，普通触控滚动不显示额外栏；键盘聚焦时沿用文本按钮与可见焦点。真实组件样例与验收为`tests/chat-window.e2e.mjs`，完整实现及自动化状态由需求记录持有；移动浏览器模拟不代表物理iPhone。

## 2026-11-03 首条未读分隔

以现有日期标签的字体和表面呈现「以下是新消息」，紧邻首条可读未读消息上方。空间允许时距固定顶栏下沿 8px。收到新消息时仍使用 V1.36 输入框上方胶囊，只有已知实际数量时显示数字。

## 2026-11-02 中央媒体胶囊与引用语音（V1.38）

[确认V1](docs/requirements/2026-11-02-safari-storage-media-loading/README.md)免原型实施。中央图片/视频胶囊保留24px/R12、12px文字与加载环、6px间距、横8px，按当前语言最长阶段及100%预留统一宽度，隐藏尺寸文字不被读屏读取，窄格就地约束省略。最新状态直接替换，不做宽高变换、400ms保留或旧阶段排队，完成即移除。失败/重试保持同槽，发送角标沿用V1.37。

带引用语音的播放器铺满引用撑开的气泡，时间继续距气泡右8px/底6px，同排点击播放及普通语音保持。实际组件样例与差异断言由media-upload、voice-message-ui覆盖，真实iPhone证据独立记录。

## 2026-11-02 紧凑发送胶囊与反馈占位文字（V1.37）

[已确认 V1](docs/requirements/2026-11-02-media-capsule-feedback/README.md)免原型直接实施。图片、视频、相册与表情发送状态全程20px／R10、11px系统字体／等宽数字、20px行高。宽度按该消息当前语言的最终时间文字、4px间距、16px回执和左右8px内距计算；隐藏的尺寸文本不绘制发送时间。上传比例与12px环、待发图标、错误／重试在同一紧凑位置切换。失败的44px热区向上扩展，不放大可见胶囊。表情继续使用原透明信息行与原媒体留白，接收和普通文件保持原有24/20体系。最新事实立即更新，仅沿用180ms内容淡化。

反馈占位文字为“请输入邮箱地址”与“请描述你遇到的问题或建议”，使用各语言静态资源及ink-muted、不透明度1；外部标签、字号、背景、校验和提交不变。实组件样例／差异验收由media-upload、video-upload及language-feedback浏览器专项和本次需求记录拥有。此节替代2026-10-29完成态规定中的24px／固定宽发送外槽，不改变已确认的完成态时间／对勾规格。

## 2026-10-28 新消息与锁定提示（V1.36）

[确认V2](docs/requirements/2026-10-28-chat-entry-device-access/README.md)沿用既有主题和字体。有新消息时将原最新入口呈现为屏幕居中的胶囊，距输入栏8px；28px可视表面放在44px点击区内，圆角999px、1px line边框、surface-raised／ink、12px文字、16px向下图标、6px图文间距和10px横内距，数量等宽、99+显示上限。没有新消息时沿用原右侧44px圆形入口。仅opacity沿用180ms反馈，减少动态与强制颜色保持。

自动锁定提示放在新消息44px热区上方8px，保留原28px表面与44px热区；出现／消失不改变消息高度、输入栏或新消息胶囊位置，弹窗内仍使用原弹窗归属。原设备申请卡片保持同一节点，不随消息／回执刷新重建；设备上限错误复用toast并恢复按钮。实组件样例为chat-bottom-control、privacy-surface和pc-room-access，需求记录分别拥有实际验证与限制。

## 2026-10-28 链接预览 V1.1

网页预览沿用现有主题、16px／22px消息正文与气泡圆角。输入区预览使用主题轻底、网站名、最多两行标题及44px关闭／重试目标，处于现有编辑行上方，由原聊天布局与键盘控制器测量高度。正文网页链接加下划线；消息内预览保留主题底色，来源同时显示实际主机名和新标签提示，标题16px、摘要14px最多三行。完整图保持比例、限高300px，缩略图66px，无图为文字卡片。配图用途仅采用来源／元数据及实际尺寸可核实信号；不同网站不固化为某一种形态。

焦点、加载、失败、关闭、长标题和明暗主题按[静态稿与确认范围](docs/requirements/2026-10-28-chat-link-preview/README.md)核对。预览不增加全局设置或手动切换大小图控件；视觉隐藏不替代认证，临时图片与迟到结果按安全生命周期清理。桌面与移动采用同一业务形态，正式移动键盘及原生浏览器标签行为需要分别取证。

## 2026-10-28 媒体发送连续性（V1.35）

沿用既有主题、字体、Lucide、媒体比例和16px四角；[本轮V1.1](docs/requirements/2026-10-28-media-send-continuity/README.md)获用户动图评审后的正式实施授权。发送图片／视频／相册的进度从首次展示起固定右7／底7；表情预留4px间隔与24px透明状态行，完成也不收回空间。固定状态槽宽max(136px,12em)、高24px；完成底板在槽内上下各内收2px，仍为20px可见高度。时间左8px，图标右8px，百分比独立等宽槽，正常阶段长文案保留无障碍名称。重试至少44px热区向本消息内部延伸，不能挤动媒体和邻条消息；接收提示继续独立。

准备／上传／等待确认／失败均隐藏时间，服务确认保存后在原槽淡入原 sentAt 与单勾；已有有效读回执才双勾。未知进度不画百分比；离线待发／接入暂停静态等待。新发送反馈可延迟200ms出现，成功及失败立即更新，不等待旧阶段；只做180ms内容交叉淡化，不做外壳宽高缩放或400ms最短展示。最多一个无交互退场层，减少动态、后台与隐私中断立即结算。上传转消息保留同一行、外框及状态节点，旧安全预览仅在媒体区域承接，不复制发送状态。

本节替代V1.27、V1.30、V1.31、V1.34中图片／视频／表情发送的对应规定；普通文件与接收处理仍保留旧24/20规则。原型／自动回归／真机／CI／发布证据分别由需求记录拥有。

## 2026-10-26 PC 布局修复

本轮仅修复 PC，沿用当前主题与双向对话图标。完整页返回以所在内容区为中心，设置子页转场冻结来源画布的实际位置和尺寸。新密室不显示旧桌面侧栏按钮；密室列表标题铺满区域并移除齿轮。输入底色覆盖整个聊天宽度，面板不使边缘透明。遮蔽练习独占内容画布，不继承阅读轨留白。更多按钮保持 44px 点击范围，20px 图标双轴居中，距气泡 8px。原设备授权卡沿用 room-connection-card，在目标密室显示。范围和证据由[本轮记录](docs/requirements/2026-10-26-pc-eight-macos/README.md)拥有。

## 2026-10-25 媒体与设备界面一致性（V1.34）

沿用P1及九套配色，用户确认[本轮V1](docs/requirements/2026-10-25-experience-reliability/README.md)免原型直接实施。设置顶部及底部系统采样区均用paper；原生栏另验。设备1–3行各自R12，使用现有三列结构和9px行间距，无卡间分隔线；详情移除所属密室。表情主体不叠正常过程胶囊，右下发送等待只显示旋转环，保留无障碍文字、时间/回执和失败重试，减少动态时静止。

桌面侧栏沿用280px轨道、17px标题和72px起的等高行，名称14px、摘要12px、12px圆角；选中使用accent-soft，悬停用surface-raised，焦点明确，长文/大字允许增高。侧栏底部动作有轻分界。工具与表情浮层统一最大480px、距聊天两侧28px、R16、同一不透明panel表面、细边和轻阴影；工具入口保留现有顺序和可用性。两类浮层均不改变满宽输入行，手机原键盘/面板所有者不变。真实组件样例由desktop-layout与entry-feedback拥有，实际验证见需求记录，不据规范声明真机通过。

## 2026-10-25 后台工作区 V1

2026-10-29 登录表单仅保留一个 6 位动态码输入和登录按钮；清理表单仅保留完整编号与新动态码。沿用既有控件、44px 操作区、错误提示及明暗主题，不增加解释性段落。此次用户明确直接实施，范围与验证由[动态码登录 V1](docs/requirements/2026-10-29-admin-totp-only/README.md)拥有。

桌面 240px 固定导航与明确的工作区/管理分组；页面标题、检查时间、筛选与连续表格构成层级。表情资源内部使用同级分栏，危险操作从日常详情中独立。小屏 700px 以下折叠为双列导航，Escape 可关闭；表格沿用字段标签布局。编号使用可换行等宽文字和独立复制动作，状态同时使用文字。统计来自真实投影，不以大幅装饰图表代替事实。

沿用共享纸面、文字、accent、语义色与当前九套配色/明暗体系，本地系统字体和 Lucide。44px 操作区、16px 表单输入、可见焦点、跳至内容、导航后标题焦点、减少动态及强制颜色保持。无远程字体/脚本。参考 Linear 的列表组织与 Primer 的危险操作分级；本次用户确认免原型直接实施。页面、范围及验收由[需求 V1](docs/requirements/2026-10-25-admin-v1/README.md)维护。

## 2026-10-25 进入与状态修复（V1.33）

用户确认[修复V1／V1.1／V1.2](docs/requirements/2026-10-25-expression-entry-repair/README.md)，免原型及流程图实施。沿用P1：创建完成勾及在线样式选中勾使用 action-surface / action-ink，避免部分浅色配色的 on-accent 深字；在线样式页标题使用 ink。设备行明确图标、正文及尾部标记三列，整行采用 border-box，保留当前分组与详情入口。

本批接入等待与可重试持续信息使用普通状态卡片，最大420px、20px内距、R16，标题17px、正文14px／1.6、12px内容间距，动作至少44px。卡片随消息区域布局，无左侧装饰竖线或重复说明；短暂操作结果沿用toast。表情交接期间只显示正式消息的一组发送状态，旧上传层仅维持预览。隐私清理、认证、成员资格与历史边界不变。

## 2026-10-24 十三项体验（V1.31）

沿用P1，用户确认[十三项V1](docs/requirements/2026-10-24-ui-13-fixes/README.md)免原型直接实施。设置外遮罩76%，底部44px关闭柄覆盖轻渐隐区域，滚动区保留48px末项滚入空间；深浅两种主题均保留下沿。在线单选24px圆形及16px／3px对勾，44px整行热区。创建logo192px、短屏144px，双对话左右5个SVG单位、1.8秒连续轻移；阶段字使用主题色。减少动态禁用位移及旋转。

历史loading为头部下方独立的小圆环与文字，不挤动历史行。图片详情仅保留标题旁44px关闭控件，无底部收起文字。表情等待标记在主体下方，正常过程文字不覆盖表情；可见状态最短400ms，过期中间态合并至最新有效状态，动效仍为原240ms，隐私优先。标签图标在现有品牌右下角绘制本机当前密室未读数，0恢复原图标，超过99显示99+。


## 2026-10-24 媒体、设置与阅读一致性（V1.30）

用户确认[本轮V1与S1](docs/requirements/2026-10-24-ui-consistency-backup/README.md)，明确免原型和流程图直接实施。沿用P1：媒体过程提示居中、触摸不变暗；普通文字及语音时间／回执统一右8px、下6px，媒体局部底板的可见右留白相应收窄。胶囊文字10→8px，灯连接折线端点，心形放大10%。设置保留独立来源画布，底部柄独占44px，外侧35%遮罩、下沿边界及同色顶部系统区。

EPUB撤下搜索，目录、阅读设置与独立页码跳转使用同一P1半屏语言；目录定位当前章节，字号按2px调整并保留阅读锚点。PDF／文本搜索与格式安全边界保留。视频默认应用内最大化，共用图片工具位置及拖拽退出／回弹；显式系统全屏仍独立。创建每阶段仅一句，SVG圆形完成标记平顺显现，真实就绪门槛不变。凭证已设置页的导出下方单独放置自动备份卡，使用现有开关，分类计数来自已提交、校验的备份。

## 2026-10-24 界面与交互一致性（V1.28）

用户确认[22项V1](docs/requirements/2026-10-24-ui-22-refinements/README.md)并明确免原型直接实施。沿用P1，页面往返统一280ms；设置保留来源滚动，设备标题与数量同行、刷新同位。凭证物料、密码与卡外主操作重新排布，占位文字常规字重；提交异常统一toast。创建品牌、阶段文字和圆环集中展示，媒体状态合并过期中间态且完成已开始动画，触控目标及隐私清理不变。完整参数见[移动规范V1.28](docs/design/mobile-visual-standard.md#2026-10-24-界面与交互一致性v128)，替代V1.26对应布局及原位错误描述。

## 2026-10-23 设置与恢复体验（V1.26）

已确认V1.4原型沿用P1；参数和状态见[移动规范V1.26](docs/design/mobile-visual-standard.md#2026-10-23-设置与恢复体验v126)。五组设置及独立在线样式页、同色系统区、透明浮动顶栏、原位创建圆环、三页凭证与独立恢复页替代V1.23的对应呈现。规范不代表真机通过；验证与交付以[本需求记录](docs/requirements/2026-10-23-settings-17-prototype/README.md)为准。

实施预览追加确认：设置不提供消息通知；密室列表共用子页280ms右侧推入／向右返回，遮蔽缩略图上方留24px，设备箭头固定三列布局右侧。

子页动效追加：设置来源画面保持原位，新页从右侧覆盖；密室切换保留独立旧画布的原几何与滚动位置，明确前后层级，返回只移出子页，避免祖先样式切换触发重排和残影。

## 2026-10-23 媒体播放与查看控件

本轮[已确认 V1](docs/requirements/2026-10-23-media-playback-viewer/README.md)将页内视频的中央播放／前后跳转和底部操作、进度条分开，移除重复播放按钮，倍速直接显示当前数值。图片删除和翻页沿用 #242124 深色媒体表面，删除图形使用高对比危险色；文件名与时间只增加局部不透明底，不新增整条遮罩。解码失败和需要再次点按播放独立占位，保留现有重试／关闭／翻页与权限；错误文字不得被播放按钮覆盖。44px 热区、200% 文字、键盘进度和短屏适配沿用 P1；原生播放器及隐私生命周期不变。对应规范 V1.25，原型与正式验证证据由需求记录拥有。

## 2026-10-24 语音气泡融合与同排回执

用户确认[静态V2.3](docs/requirements/2026-10-24-voice-bubble-integrated/README.md)并授权正式实施、验证与合并；实施中另要求收窄最大长度。保留40px主体／44px完整按钮、22×24内向声波和相邻13px整秒（gap8），共享文字消息的R16／收发侧底角R6、连续分组、主题颜色与深色发送渐变。时长驱动主体长度并预留统一元数据空间，包含时间／状态的普通字号总宽最多220px；200%文字允许在消息轨内增宽以保持可读和无重叠。取消语音独有鲜绿表面、R7与侧向菱形尾角。

时间和原回执使用11px字体，在同一语音行的最右端下移3px；收到为声波→秒数→时间，发出为秒数→镜像声波→时间／回执。元数据仍是独立节点，覆盖整行按钮但不截获普通点按，回执刷新保留播放器和媒体状态。加载仅图标淡动与无障碍状态，暂停无额外可见文字；播放失败保留原因，发送失败的44px重试可增加反馈行，防止挤占普通主行。引用仍在主行上方，减少动态保留静态播放边界。录音、试听、裁剪、原菜单、回执含义及隐私生命周期不变。规范V1.29和voice-message-ui拥有几何与真实媒体回归；音质诊断仍由旧语音需求单独拥有。

## 2026-10-22 二十四项精修

沿用P1及[移动规范V1.23](docs/design/mobile-visual-standard.md#2026-10-22-二十四项页面精修v123)：3.6秒分阶段创建、顶部设置抽屉、完整原图凭证、三步回验及页内恢复密码。本人归档改密校验原密码并停用旧在线读取能力；真实历史和应用锁边界由NEW_ROOM_ARCHIVES与SECURITY拥有。原型/流程仅本轮按用户要求免除；逐条证据及未通过项由[24项需求](docs/requirements/2026-10-22-chamber-24-polish/README.md)拥有，不以规范目标声称完成。

## 2026-10-21 设备接入失效页

独立状态页沿用P1主题，520px内容轨、20px左右留白、26px标题、14px正文／1.6行高、三步有序列表和44px底部「返回密室列表」。页面主体独立滚动，操作区不遮挡正文；使用现有锁形图标及accent-soft，不显示聊天或在线控件。参数及实组件样例见[移动规范设备失效补充](docs/design/mobile-visual-standard.md#2026-10-21-设备接入失效页v122)。

## 2026-10-21 页面与恢复流程修订

本轮用户明确直接实施。解锁居中／底部操作、子页标题对称留白、独立本人设备与帮对方进入、凭证卡片与恢复进度、最终双对话品牌、1.6秒创建动效由[移动规范V1.21](docs/design/mobile-visual-standard.md#2026-10-21-页面与恢复流程v121)定义；状态与导航、PNG兼容及授权边界以NEW_ROOM_ARCHIVES.md为准。普通toast1.5秒、错误2秒。其余P1主题与控件保留。


## 2026-10-21 邀请与隐私引导

沿用P1现有卡片、字体与主题。邀请标题改为用户指定的完整句，说明为剩余有效时间，主按钮“复制密室加入链接”。三步引导仅“已开启／已设置”状态片段用accent；说明维持ink-muted，长文自然换行。应用锁使用36×22轨道／44热区开关，“修改”为R12、14px、44高的次按钮。恢复凭证直接使用现有完整设置页及表单，见[移动规范V1.20](docs/design/mobile-visual-standard.md#2026-10-21-邀请与隐私状态v120)。

## 2026-10-20 新密室状态反馈

已确认的新密室沿用 P1，具体呈现见[移动规范 V1.19](docs/design/mobile-visual-standard.md#2026-10-20-新密室与反馈承载v119)。创建／复制原位完成，错误统一 toast，加入／接替由聊天内系统卡承接；备份与恢复继承既有设置页，私有历史气泡的标签、正文与时间各占正常流。静态 S2 保留供追踪，后续 toast 修订优先。实施和设备证据见[本需求记录](docs/requirements/2026-10-20-room-archive-static/06_implementation.md)。

## 2026-10-19 聊天与设置精修

[本轮V1](docs/requirements/2026-10-19-mobile-settings-chat-fixes/README.md)沿用移动视觉V1.18。名称管理、遮蔽页和在线样式使用既有P1页面、R12控件、520px轨道、20px边距；动作最小44px、间隔8px。在线样式预览复用实际SVG，子页无重复关闭；浅色返回和表情选中态具有明确边界。引用不侵占媒体尺寸，滚动渐变逐帧跟随；工具与表情直接交接、Emoji不等待本机收藏读取。语音边界与选区共用实时坐标，Gaussian保持既有强度。真实触控与键盘证据单列。

## Chamber original-device migration and shared settings, 2026-10-19

The [confirmed V2](docs/requirements/2026-10-19-local-migration-ui/README.md) follows [mobile visual standard V1.17](docs/design/mobile-visual-standard.md). Invitation/privacy cards share the message timeline's outer rails. Empty composer height is 44px and real multiline content grows to the existing 88px cap. Four code cells use 2rem/700; their timer is 13px/500 in the legend's right side, accent colored and prefixed “有效期：”. The landing headline stays on one line at default text sizes and reflows when enlarged.

Settings pages share a 520px content limit, 20px sides, 26px heading, R12 surfaces and a scrollable body. Adjacent bottom actions share width, 44px minimum height, 14px type and an 8px gap; the existing Back owner keeps the original handlers. Floating status/settings surfaces gain a weak ink border and shadow. Chamber's compact heart uses existing factual presence, visibility and reduced-motion behavior, without an idle heartbeat.

## Chamber mobile correction, 2026-10-18

The [confirmed nine-item V1](docs/requirements/2026-10-18-chamber-mobile-refinements/README.md) retains P1 tokens. Page Back uses the Auto-lock footer: full available width within 520px, 20px sides, 44px minimum target, R12, neutral surface/ink and bottom max(16px, safe area). Existing page actions are moved with their business handlers and accessible destination intact. The measured footer height reserves page content and floating-gallery controls, including enlarged text. Numeric verification says “输入密码”; loading/errors retain a stable prompt region.

Short timelines begin at their top inset with equal clearance above and below the Settings target; polling does not reset card reading position. The inviter row places “本次验证码” at left and accent-colored tabular countdown at right; the adjacent action says “复制”. Restart uses the exact “邀请链接被其他人占用？重新发起” label and an explicit confirmation. No code or countdown appears before the replacement invitation is claimed.

Mnemonic words occupy an independent page with ordered saving guidance and no quiz. Import and code editing preserve the background canvas; the focused bar follows keyboard geometry. Mnemonic completion reuses one input through word 11. The code bar displays four R12 cells with surface85%/ink15% fill (dark: surface76%/ink24% with a clearer field edge), 28px tabular digits and an accent current-cell indicator. Real keyboard timing is separately verified; samples and endpoint fallback are not a claim of native UIKit access. Parameters and component evidence live in mobile visual standard V1.16.

## Chamber code renewal and identity recovery, 2026-10-18

The [confirmed five-item V1](docs/requirements/2026-10-18-chamber-invite-recovery/README.md) keeps P1 tokens and replaces invitation-card hierarchy with a 20px title, 14px explanation, a readable 32px four-digit display and an adjacent 44px Copy action. The validity text is subordinate; link copy and explicit invitation restart have distinct priority. Expired claimant state replaces the old form, while inviter expiry replaces digits/copy with a clear status and next step. Chamber header controls use one right-aligned flex row without wrapping. Desktop keeps its wide chat layout and removes only its persistent sidebar/toggle for personal-root rooms.

Required daily numeric unlock is immediately present, without Cancel or entrance travel; Delete and optional Forgot remain available. Optional verification retains the established motion and cancellation. Identity import has a 26px heading, 14px lead, three columns of twelve indexed 44px/16px inputs and standard full-width primary/secondary actions. Compact spacing fits 320×568, 390×664 and 390×844 with keyboard closed, without scaling text or targets; enlarged text/keyboard may scroll. The maintained mobile standard records these scoped overrides; privacy teardown remains immediate.

## Chamber chat continuity correction, 2026-10-18

The [confirmed V1](docs/requirements/2026-10-18-chamber-chat-continuity/README.md) retains P1 foundations and 44px targets. Privacy guidance belongs to the timeline throughout invitation and active chat, preserving one keyboard/scroll owner. Focused Chamber headers remain transparent; dark invitation, code and guide cards mix 88% paper / 12% ink in OKLCH without an ordinary rim. Activation preserves the mounted chat shell, composer and reading position.

Auto-lock duration uses the shared 240ms half-sheet lifecycle at 54dvh (540px maximum), scrolling its existing choices. Selection saves and closes; cancellation changes nothing and failures retain the old choice. Its page has no persistent saved label. A sole bottom Back action uses the neutral surface and R12. The cover notice aligns its vertical center with the 80px hot zone and leaves at least 40px for outward rings; the defer button is transparent. Numeric pages commit the offscreen 100% transform before reveal, then use the existing 280ms horizontal transition; six 12px dots use uniform 1px borders. Reduced motion and synchronous privacy teardown remain authoritative. Current parameters and regression examples are recorded in the maintained mobile standard.

## Chamber invitation and privacy correction, 2026-10-18

The [confirmed V1](docs/requirements/2026-10-18-chamber-invite-lock-fixes/README.md) retains P1 palettes, system type and 44px minimum hit targets. Numeric keys contain only centered digits; setup, daily and sensitive-operation numeric verification share one opaque page with 280ms horizontal entry/exit. Privacy removal remains synchronous and reduced motion bypasses travel.

Floating controls start 12px below the top safe inset, inside a header measuring its actual height. The settings disc paints 34px inside its 44px target; the capsule paints a 34px minimum fill inside its at-least-44px target and grows for wrapping. Inviter code digits are 32px display text without per-digit borders or input fills. Invitation/guide/code cards use ordinary opaque surfaces and no default rim. Unchanged network/timer states preserve their DOM and do not replay animation.

Auto-lock has a 26px title, 14px introduction, 12px-corner groups, 14px labels, 12px support and existing switch geometry. Its 44px timing row reveals a scrollable set of existing choices only on request. Cover practice fills the error-page canvas without header/footer bands; an anchored downward arrow points to the 80px hot zone, whose outward rings are more visible. The result dialog puts gray “暂不开启” left and the primary action right. The existing 3.1-second logo sequence repeats, with a static reduced-motion state. The maintained mobile standard contains these parameters; older sections describe previous versions.

## Chamber refinement, 2026-10-17

The auto-lock page also has an independent device-local blank-area double-tap switch, enabled by default to preserve existing behavior. Disabling this gesture does not disable other lock authorities; failed writes retain the prior selection and preference changes reset any partial gesture.

The [confirmed V1](docs/requirements/2026-10-17-chamber-refine/README.md) keeps P1 palettes and opaque control surfaces. The original local mark uses an architectural doorway and two people, centered together with the Chamber wordmark. Its finite 3.1-second frame/door/people sequence does not block actions; reduced motion displays the final mark immediately. Numeric protection adapts keys and decorative space to the actual visible viewport, keeps 44px minimum targets and puts the first-create-only browser hint last.

Chamber removes the full-width header fill; the right-side status capsule and 44px circular Settings control keep separate opaque surfaces and quiet elevation. The invitation card and vertical three-step guide are sibling cards, without nested cards. Code, copy, deadline and restart appear after the unique claim; no visible request number. Mnemonic, cover practice and auto-lock use body titles, independently scrolling content and bottom-safe Back actions, superseding their previous top bars. Existing keyboard/layout ownership, accessible text enlargement and privacy teardown remain authoritative. Actual parameters are maintained in the mobile standard.


## Chamber identity and invitation, 2026-10-17

The [confirmed Chamber scope](docs/requirements/2026-10-16-personal-mnemonic-friends/README.md) retains P1 tokens and uses an original local C/paired-point mark with a finite introductory animation. Reduced motion settles immediately. Create/join artwork keeps a stable horizontal position. App lock comes before identity creation; the chat guide has three ordered, visually explicit steps: 助记词, 入口遮蔽, 自动锁定, without a defer action. Mnemonic confirmation, read guidance and enabled privacy controls are distinct states.

The claimant sees the verification card at the top of a pending chat shell, with request ID and an absolute, tabular, high-contrast 30-minute countdown. The four-digit code uses four separate 64px-high native inputs, numbered accessible labels, automatic next focus, backspace/arrow navigation and whole-code paste/autofill; it does not open the generic single-field mobile draft editor. The inviter also sees four code cells. Chamber chat uses the prototype's right-aligned presence capsule and settings; the inviter's copy action precedes the three-step guidance. Activated creator capsules retain the Safe action, pending invitations and joiners do not. Inactive communication is explained once; primary verification remains reachable on short/320px layouts. New recovery pages separate device approval, historical decryption and joint room recovery, show fixed scope/deadline and retain verified progress after interruption. Existing 44px controls, 16px inputs, body scrolling, light/dark palettes and synchronous privacy cleanup apply. These screens do not confer a security grade or promise native WebView/passkey support. Parameter exceptions and examples are also recorded in the [maintained visual standard](docs/design/mobile-visual-standard.md).

## Composer handoff and first protection pages, 2026-10-16

The confirmed [V1](docs/requirements/2026-10-16-composer-handoff-entry/README.md) gives native keyboard/panel exchange one screen-coordinate presentation owner. Expression/tools to keyboard fade the inert outgoing panel in place; the editing row goes directly from its painted position to the native keyboard edge. Keyboard to expressions brings the panel up while compensating the moving parent, without summing keyboard and panel occupancy. Defer timeline inset settlement to the handoff endpoint, keep bottom-following messages at their existing clearance and retain history anchors. Rapid reversal reuses the current presentation; user scrolling supersedes the captured anchor; privacy abort removes compensation immediately. The existing 360ms bounded fit and actual native viewport evidence remain authoritative, with no new focus exception or promise of UIKit animation control.

Tools paint their whole bottom safe area with composer-panel-surface. Root bottom sampling follows an open panel, then returns to the focused composer for keyboard input. Both first-create and invitation protection screens use the same local lock artwork, 26px/600 centered title, 14px/1.6 centered lead, 14px external name label, 48px/R12 field and bottom 44px actions. Content-driven large/small/no artwork and independent body scrolling retain short-screen and 200% text reachability. Existing passkey/password capability and authentication paths are unchanged. Actual examples and regressions are tests/fixtures/composer-handoff.mjs inside the mobile-safari-feedback entry; automated device contexts and physical iPhone evidence remain separate.

## Space and voice correction, 2026-10-15

The confirmed [space/voice V1](docs/requirements/2026-10-15-mobile-space-voice/README.md) keeps P1 colors, 44px targets and the existing 280ms page motion. A 72px recording disc grows from 1× to 1.25× on leftward cancellation travel; upward locking arms at 144px with the guide moved 72px higher. Paused voice uses themed waveform/selection surfaces, two outward-facing 44px boundary targets that stay separate at the minimum range, an inline compact preview inside the timeline, with its own slot before the trimmed track and the existing send action; preview and export both use the selected range. Delete uses Lucide Trash2 at the shared 1.8 stroke weight.

Mobile form editors use --surface for the field instead of a 15% ink mix; their accessory bar stays neutral. Exiting a nested overlay updates top theme-color and the bottom page canvas. Waiting invite copy is one sentence with a semantic-danger, tabular time. Joined spaces have no expiry label. Create/join fields and copy follow the V1 record; other device enrollment keeps its existing optional notes. List cancellation retains the source list under the editor; successful creation keeps an inert profile presentation until the destination is ready. Reduced motion and immediate privacy cleanup remain authoritative. Examples/acceptance are the real mobile-space-voice and voice-gestures browser entries; native Chrome/Safari results remain separate.

## Mobile continuity correction, 2026-10-15

The [ten-item correction](docs/requirements/2026-10-15-mobile-ten-fixes/README.md) keeps V1.5 geometry. Light inputs retain their 76% composer / 24% raised fill; dark inputs use 88% composer / 12% ink for visible separation. Light tool icon surfaces use 88% panel / 12% ink; dark tools retain accent-soft. These fills have no ordinary border. The input-row plane travels with the row instead of painting the expanded form's final footprint; its join to the tools stays opaque. The keyboard accessory underlay shares the existing keyboard transform, and retiring expressions move in the chat plane without inheriting the moving composer. Keyboard open/close preserves the presence layout. Settings push/pop planes remain opaque. Media long-press retains its concealed source until the inert preview is decoded and revealed in the same frame; privacy cleanup remains immediate. Quick reactions explicitly reset native button borders and backgrounds, with selected state and keyboard focus retained. Synthetic regression examples live in tests/fixtures/mobile-ten-fixes.mjs and the existing mobile-safari-feedback entry; native Safari remains a separate acceptance.

The browser IM visual system follows P1, explicitly approved for implementation on 2026-10-11. The primary reference is the user's Telegram light/dark screenshots, interpreted for Quiet Room's existing two-person product. This replaces the former Liquid Glass direction. Confirmation, source samples and scope live in the [requirement record](docs/requirements/2026-10-10-ui-system-exploration/README.md).

## Maintained mobile visual standard

The [P1 mobile visual standard](docs/design/mobile-visual-standard.md) is the maintained parameter reference. Read its relevant sections before UI work. Approved project adjustments must update the standard, its affected examples and discrepancy/acceptance records in the same task. Word and illustrated HTML are versioned exports. Preserve product and security contracts; never turn an unimplemented proposal into an implementation claim. R1 and the V1.4 media capsule and continuity update were confirmed on 2026-10-12; implementation status is owned by the [audit requirement](docs/requirements/2026-10-12-p1-ui-audit/README.md).

Debug mobile UI in the actual local project through the Codex browser, using verified device emulation before plain responsive resizing. Record mobile mode, touch/coarse-pointer support, UA, DPR and the effective viewport. Inspect live DOM/styles and interactions; retain screenshots only as evidence. Synthetic renderer samples, automated clicks and physical Safari touch/keyboard/chrome verification are distinct evidence. Developer access requires current-session authorization.

## Intent and palette

Messages are the primary surface when two people read a private conversation on a phone in daylight or at night. The interface uses compact typography, opaque controls, quiet borders and limited elevation. Browser chrome and a tall native keyboard are part of the available-space constraint.

`src/design-tokens.css` owns shared foundations, including the standalone administration entry; `src/design-system.css` owns app component rules; `src/appearance.css` supplies the other eight local palettes. The existing `blue` storage identifier now means **经典** and retains compatibility with saved preferences. The nine palettes are 经典、松绿、雾紫、暖杏、海盐、玫瑰、赤陶、柠黄、石墨. Classic retains its approved reference; pine is cooler and violet is muted to separate their previous overlap. Lemon uses bright message fills with dark ink and graphite actions; graphite uses neutral surfaces. All nine have independent light/dark roles, including wallpaper and outgoing gradients. See the confirmed [nine-palette V1](docs/requirements/2026-10-25-appearance-nine/README.md). The independent brightness preference offers system (default), light and dark. Old, malformed or unavailable storage falls back to system. Explicit light/dark overrides the OS inside the app; selecting system resumes OS changes. Palette and brightness save immediately in the current browser/PWA data space, synchronize same-origin tabs and preserve the previous effective value and selection after a failed write. There is no cross-device sync. The synthetic preview never reads private messages. This is the approved [V1 fidelity correction](docs/requirements/2026-10-11-p1-fidelity/README.md).

| Role | Classic light | Classic dark |
| --- | --- | --- |
| Wallpaper anchors | `#CAD381`, `#66AB84`, `#89BE87`, `#D0D7B2` | `#000000` |
| Incoming message | `#FFFFFF` | `#342234` |
| Outgoing message | `#E0FFC6` | Continuous `#944CD5` → `#9349F4` → `#3768FF` |
| Header | `#BCE8CF` | `#242424` |
| Composer | `#BCE8CF` | `#242424` |
| Primary action | `#34784A`, white text | `#7950BD`, white text |
| Secondary message time | `#67726B` incoming / `#3C783B` outgoing | `#C3B4C5` incoming / near-white outgoing |

Wallpaper colors and message fills follow the confirmed samples. Action colors and small metadata are adjusted for readable contrast, rather than copying low-opacity screenshot text. Pure black/white are deliberate reference choices. The local line-art tile is arranged from the existing Lucide 0.468.0 icons, with its ISC notice embedded in `src/assets/chat-pattern.svg`; it is bundled with the app, not fetched remotely. The prototype's larger Telegram pattern is not shipped. The local tile repeats at 200×250px; wallpaper gradients use the P1 top-left yellow-green, top-right green and lower-left teal arrangement. The synthetic appearance preview shares these tokens and the local tile.

## Surfaces and typography

- `--paper`, `--paper-pure`, `--surface`, `--surface-raised` define opaque page, grouped and elevated surfaces. `--ink` and muted variants define text; `--accent`, `--action-surface`, `--action-ink`, `--danger` and `--focus` remain semantic.
- Legacy `--glass*` names are opaque compatibility aliases; sheen, control blur and glass shadows are disabled. New components use the semantic surface tokens. Do not remove media-concealment or privacy filters while changing decorative material.
- Use the system UI font. Messages are 16px / 22px at the default root size; their rem sizing scales with accessible text enlargement. Inputs remain at least 16px to avoid iOS focus zoom. Row labels and action text are 14px, supporting text 12–13px, message time 11px in rem units. Delivery glyphs retain their approximately 16px geometry and accessible descriptions.
- Use 4px within a message group and 12px between adjacent groups. A date separator ends a group. Bubble radius is 16px, with a 6px terminal side corner. Main surface radius is 16px; bounded controls 12px. Borders are quiet 1px lines, not luminous rims.
- Keep controls visually compact while preserving 44px hit targets, visible focus and native text selection. Small glyphs are usually 20–23px. Do not scale whole pages or reduce the body font to make them fit.

`--on-accent` remains the legacy outgoing-message text token. Filled actions use `--action-ink` separately, so pale light-mode bubbles do not force dark text onto a dark action button.

## Chat and keyboard space

The header remains 48px plus the top safe area, including while the keyboard is open. Existing presence, connection information, space navigation and optional heart remain available. Keyboard opening preserves the same presence and status arrangement. It does not add a new title or duplicate the peer information.

The composer starts at 60px with 8px above and max(8px, bottom safe area) below its 44px editing row. The input has 12px corners, no normal border or shadow, and a subtle fill mixing the current composer surface at 76% with surface-raised at 24%. Pointer/touch focus adds no outline; Tab navigation retains a visible keyboard focus. Multiline text grows to 88px and then scrolls internally, retaining native caret, selection and composition behavior. Growth reads the CSS cap. Reply drafts, recording and expression tools keep their existing state owners.

Desktop input uses the same compact vertical scale; its floating tools keep an 8px gap above the composer module, matching the confirmed prototype. The mobile expression panel reuses the measured keyboard plus accessory occupancy, so the editing row reaches the same screen position. Its first unmeasured opening uses a bounded fallback. Vertical rail pulls do not change its detent; horizontal scrolling and collection reordering remain available. Held recording uses a 72px feedback disc inside the viewport; cancel feedback remains destructive red.

The confirmed V1.5 tools panel has square outer corners, no decorative handle, 12px top/bottom spacing and four columns. Its six actions retain their order and availability, with 48×44px icon surfaces and at least 64px targets. Both composer panels use --composer-panel-surface: surface 70% plus composer-surface 30% in light mode, surface-raised in dark mode. The expression rail uses a minimal folded-sticker-plus Add icon, Emoji, Favorites and installed covers; its keyboard-sized panel has square top corners and no Expand/Restore or Collapse controls; the composer Plus stays unchanged. Emoji targets remain at least 44px, with columns adapting to narrow widths; stickers stay five columns. Tools travel for 240ms on a velocity-preserving cubic path. Expression and editing-row handoffs share the existing 360ms keyboard fit; all commit final geometry once and animate only transforms. Closing panels become inert immediately; ordinary visual exit completes before removal. Reversals reuse the painted position and velocity. Reduced motion settles immediately, background ends presentation, and privacy teardown removes it synchronously. Locked recording keeps the 72px send disc; paused previews return to a 44px control.

Mobile form data fields use the shared titled draft overlay defined in the maintained standard: freeze the background layout, follow the visible viewport only in the editor, commit explicitly and clear on privacy/navigation invalidation. Chat input retains its existing continuous editing. The existing VisualViewport, keyboard gesture, list/document scrolling and bottom-following controllers remain authoritative. A header inset change must compensate a history reader's scroll in the same task before paint; latest-following retains its existing endpoint alignment. Group spacing must not alter the established latest-message/composer gap. Keyboard open/close, interrupted motion, Chinese composition and browser toolbar movement need regression coverage. A desktop short-viewport simulation is not evidence of real iPhone keyboard behavior, and native Safari toolbar transparency is not promised.

The current outgoing dark gradient spans the rendered timeline. The maintained target samples the current visible chat viewport, so offscreen history does not stretch it; layout coordinates keep in-flight transforms from changing the field (standard 03 3 / D20). Media and expression bubbles preserve their intrinsic geometry, concealment state and contrasting metadata overlays; expressions retain their transparent exterior.

## Long press and other overlays

Long press uses the approved reaction / selected message / action-list hierarchy. The six existing reactions and their protocol stay unchanged. Replies lead the current actions, destructive deletion is red, and text selection is last behind a divider. Availability still depends on message kind, ownership and confirmation; this design adds no pin, forward or report functions.

A sheet's visible handle is 32 × 4px. Interactive invitation handles retain a full-width 44px drag area around that mark. Restoring an already-open drawer from settings is immediate; a fresh open or close keeps its transition. Increased contrast retains explicit strong input/control boundaries.

The selected bubble is an inert, aria-hidden clone above an 8px blurred focus backdrop. It retains media concealment and removes duplicate element IDs. Placement keeps the reactions above the preview and a scrollable 216px action card below it. If the visible viewport is too short, only the inert preview is clipped; the real message is unchanged. Closing, Escape, keyboard traversal, deletion choices and privacy teardown retain their existing lifecycle.

Simple two-action confirmations use an approximately 280px opaque dialog, 14px corners, a 17px heading and separated horizontal 44px actions. Complex summaries and recovery forms keep wider 16px-corner containers and 20px content insets; do not shrink their security text into the simple-confirmation layout. Half sheets use 18px top corners, a 32×4px handle and scrolling content; invitation drag thresholds and damping are unchanged. Recovery/history input panels keep their viewport-owned placement and security lifecycle. Toasts and tips use opaque 12px-radius surfaces, 13px text and semantic error colors. Successful operations and privacy cleanup never wait for a toast or transition.

Operation verification sheets meet the viewport bottom, including its safe area. Secondary joint-code, history-restore and backup-privacy panels share 17px headings, 18px top corners, 20px horizontal padding and a decorative 32×4px handle on mobile; desktop uses centered 16px-corner forms. Existing close controls retain 44px targets and existing gesture ownership. Their content scrolls independently from the visible action area in a short visual viewport. Device note and passkey-name inputs share the full available width, at least 44px height and 16px type. Empty and single-line chat editors center their 22px line within the 44px field, with symmetric fixed insets that remain clear when the existing 88px capped editor scrolls. Message-information stages are read-only 40px rows; their actions retain 44px targets. Photo details have a 64×44px handle target and square outer edges when expanded to the full viewport. Update notes remain a centered 16px-radius dialog with a single 20px horizontal inset, a fixed header and independently scrolling content.

## Settings and desktop

Settings uses a complete mobile page or desktop content pane, a 48px header, grouped 10px-corner cards, 24px colored icon tiles with 17px glyphs and ordinary 44px rows with 14px copy. Long text and 200% text enlargement may increase row height. Groups follow function without restoring the removed local/space split. The online-style value sits on the same row when space permits. Appearance uses native immediate-choice radios, independent brightness options and a synthetic preview. Notifications have one page heading and one 20px content inset; explanatory, permission and privacy text stays visible, while rows without long text retain the 44px scale. Private-space drawers use compact rows, a 24px selected-space title and a fixed footer. The scrolling body must keep all security, backup, device and appearance controls reachable. Full-screen password, recovery and device pages share the same colors and smaller bounded controls without changing their authorization or storage behavior.

Two-line settings and recovery-entry rows use 14px labels, 12px supporting text and 6px vertical padding; text enlargement or wrapping may grow the row. Drawer headings are 17px. Backup-code input uses the shared 12px-radius surface, 16px input text and an 88px minimum textarea. Cover-practice navigation uses the same compact header scale while retaining the existing practice gesture target.

Desktop layout begins at 1024 CSS px. Chamber and new room-archive rooms use the full workspace without a persistent sidebar or its toggle, including while awaiting the peer; space switching remains inside Settings. Only legacy rooms and the unapproved browser directory retain the 280px collapsible sidebar. Text messages remain bounded to 640px, and new-room invitation/privacy cards share that readable width. Embedded legacy drawers keep square outer edges.

The [PC adaptation V1 continuation](docs/requirements/2026-10-25-pc-ui/README.md), confirmed on 2026-10-29, preserves the later PC content-page Settings contract from #418 rather than the earlier centered-dialog proposal. Main Settings and its children share a 720px reading rail with 28px side insets; the existing full-page Back action, independent scroll owner and source geometry remain authoritative. Short desktop windows retain scrolling. All registered palettes, both schemes, enlarged text and visible keyboard focus remain supported. `src/desktop-polish.css` loads after the current complete cascade. Mobile retains its existing drawer and handle. Gallery headers use three slots when no sidebar toggle exists; media viewers and recording retain their viewport and gesture owners. Call chrome uses the same opaque surfaces, 48px control discs, a compact 24px peer title and 80px identity mark; video overlays retain contrasting dark controls over unpredictable video. The reader uses 52px header chrome, 44px controls and a 16px toolbar; reading typography, pagination and file sanitization remain independent. Administration uses the same foundations, 44px actions and 12px control corners.

Call toolbars retain 18px corners and video previews 16px corners at narrow and landscape breakpoints; the base peer title stays 24px, with the existing 28px desktop variant. App and administration switches use a 36×22px track and 18px thumb inside a 44px target; native confirmation dialogs use the shared 16px/20px/17px dialog scale, 14px body text and 12px content gaps without page-form margins. Reader search-result tips share the 13px text and 12px surface radius.

All existing routes are in scope: welcome and access verification; invitation, device joining and repair; browser access and passkey management; chat, space lists and settings; notifications, appearance and lock timing; devices; backup import/export and recovery; gallery, favorites and media details; document reading; voice and calls; help, releases and cover practice. Confirmations, bottom sheets, menus, inputs, switches, radios, empty/loading/error feedback and toasts share the component scale. Cover and privacy curtains preserve their immediate concealment and quiet browser-error presentation.

## Motion, accessibility and verification

Shared motion tokens live in `src/motion.css` and finite effects in `src/lib/motion.ts`: press feedback 100ms at .96 scale with one WAAPI scale/opacity owner (the voice gesture retains its own press feedback), local/message/page effects 180ms, half sheets 240ms, media 280ms, menu exit 140ms. Gesture settling remains critically damped and keyboard travel remains coordinated with the native viewport. Do not animate layout properties or restart progress/connection animations on every update.

Photo-detail sheet entry and exit use 240ms; viewer fade, zoom and return-to-source use 280ms. Ordinary Toasts remain for 2.6 seconds; errors remain for 5 seconds with the existing inline/status error locations. Toast entry uses 180ms and exit 140ms. Themed tooltips use 13px text, 12px corners and a 400ms mouse/keyboard delay, dismiss on Escape/blur/scroll and clear immediately on privacy concealment. Touch controls keep accessible names; security-critical guidance stays inline. Message/reaction and gallery menus exit in 140ms. Centered update notes use 180ms entry and 140ms exit, without inheriting half-sheet timing.

Reduced motion disables decorative motion. Reduced transparency and increased contrast remove the focus backdrop blur and wallpaper; forced colors uses system surfaces and explicit borders. Preserve keyboard focus, screen-reader state, 44px targets, at least 4.5:1 small-text contrast and the original media privacy lifecycle. No analytics, remote assets or runtime observers are added.

Verify the full product cascade in both effective schemes, all four palettes and at 320/390/768/1024/1440px, including short viewports, 200% text, keyboard focus, reduced motion and forced colors. Capture the actual invitation body and release-notes body, populated media surfaces, reader/expressions/voice/call states and administration dialogs; a substituted mock body is not coverage. Existing timeline, keyboard, scrolling, selection, reactions, deletion, media, recovery and call tests remain the functional authority. True iPhone / iOS 27 Safari keyboard, toolbar and touch validation must be recorded separately from browser automation.

## Private space identity and navigation

The confirmed space navigation uses P1’s existing opaque surfaces and tokens. Mobile lists are full pages with 48px safe-area-aware headers; all rows start at 68px with 40px circular avatars, 14px names and 12px previews. The current row uses a quiet tint/check, without a separate enlarged heading. Authorization has a 32px visual surface and at least a 44px target. The chat entry is avatar-only: 32px inside a 44px target, with the full space name retained for assistive technology. Settings has its own header target.

Creation separates an 80px avatar and change action from the externally labeled, 48px name input. Use a 1px quiet focus boundary, 12px corners and existing theme colors. Avatar source selection is a half sheet with the 32×4px handle in a named 44px button, without redundant heading/X controls. The invitation follows the same handle convention. Emoji editing uses a 96px preview, 44px background targets and six columns (five on narrow screens) of animated emoji. Animate every visible option, pause offscreen/background/inert surfaces, and honor reduced motion with stills. Crop uses a circular preview, drag/pinch gestures and compact accessible zoom/reset alternatives; do not render a native range slider.

Opaque top surfaces extend through the top safe area. The document’s bottom sampling background follows the composer, or the current full-page surface when navigating; source/invitation sheets use their own bottom surface. Native Safari chrome remains browser-controlled and requires real-device verification.

## Entry acceptance refinement (2026-10-13)

Settings uses the same 22px outlined gear in chat and space navigation, with a 44px clickable target. Page return controls share an outlined left arrow. Waiting invitations live in the conversation, including their current progress and remaining lifetime; opening a waiting space never opens a second invitation sheet. Avatar source selection opens directly over the space list. Explanatory copy uses a light outlined information symbol. Gallery empty states use local theme-aware photo artwork.

Full-page overlays and local hierarchy changes share 280ms horizontal navigation; source sheets use 240ms vertical travel. Semantic cancellation clears sensitive state immediately while inert presentation finishes leaving; privacy and runtime aborts still remove content immediately. Reduced motion skips travel. The browser top theme-color hint follows the current top surface, while CSS paints the separate bottom safe area. Actual native browser chrome still requires device validation. Password entry has no fixed reading/typing timeout; cancellation and page lifecycle continue to invalidate verification.

## 2026-10-14 移动交互修订

用户确认本轮免原型／流程图直接实施。移动设置按本次 iPhone 反馈直接进入全屏，无半屏停靠或顶部柄，240ms纵向进退；一级无返回，右上关闭。二级页保留设置画面承接280ms横向转场，返回恢复全屏与滚动。空间列表左侧进入、向左退出，右上关闭，移除列表设置入口。头像来源改内容高度，保留两项44px操作与安全区。

表单编辑满宽贴可见区下沿，标题14px、字段16px，完成按钮内嵌右侧44px热区；无取消按钮，遮罩／Escape仍放弃草稿。底色采用中性输入辅助栏表面；本地调试同步辅助栏颜色，原生Safari颜色另作真机验证。表情首行是“+”、Emoji和已添加合集，不再使用搜索或底部Tab。现有Fluent动画在Emoji最前，普通Unicode分类在同一滚动内容中。

聊天末行到输入栏目标12px；最新按钮按实际末行是否进入输入栏遮挡区判断，不按悬浮按钮自身位置判断。更新提示使用44px目标内的紧凑文字操作。键盘交接保持原输入节点和草稿，隐私清理立即执行。

## iPhone feedback revision (2026-10-14)

The [seven-item correction](docs/requirements/2026-10-14-mobile-safari-feedback/README.md) supersedes the earlier Settings detents. Settings fills the visible viewport and its scrolling body receives all remaining height, without a reserved bottom block. Chat header and composer share the effective surface, including the existing focused variant, across four palettes and both schemes. The form editor paints an opaque accessory underlay beyond the visible keyboard boundary and uses a stronger field fill; explicit Done and native keyboard Done finalize composition before commit, while cancellation and invalidation remain authoritative. Expression dismissal releases occupancy once and moves the editing row with the panel using synchronized transforms. Rapid handoff taps preserve focus. Fluent originals remain byte-identical; preview size is bounded to 36 CSS px and its physical pixel density. Progress updates with unchanged geometry retain their current motion, and retiring status snapshots never recursively clone earlier snapshots. Native iPhone keyboard, input accessory and browser material still require separate evidence.

## Composer and microphone correction, 2026-10-15

The confirmed [eight-item V1](docs/requirements/2026-10-15-composer-voice-refine/README.md) replaces the former expanded expression detent and independent preview. The Add page has only its 22px, 1.8-stroke Back inside a 44px target; Add is a 44px/R12 primary action and removal is a danger text action. Text and paused-voice Send use centered 23px SVGs. Permission preparation keeps the ordinary composer visible; first authorization releases its tracks and requires a fresh recording gesture. Only actual capture reveals recording chrome. Successful permission preparation is memory-only for the current private runtime, tolerates an optional query remaining prompt and clears on rejection/teardown. Keyboard opening waits for native geometry, follows reported intermediate samples directly and uses a smooth 360ms fallback for endpoint-only reports. A stale opening flag cannot prevent a trusted rearm after 900ms. The shared track owns both trim positions and pointer-to-sample mapping; outward 44px targets remain separate at the minimum range. Browser toolbars and the native animation clock remain outside page control. Regression examples are composer-voice-refine, mobile-safari-feedback and voice-gestures; physical-device evidence remains separate.

## Confirmed numeric password V1 (2026-10-15)

The [approved V1 prototype and flow](docs/requirements/2026-10-15-iphone-numeric-passcode/README.md) replace only new-password setup and numeric-wrapper daily unlock with the iPhone six-digit layout. Center the lock, title, six dots, three columns of circular keys with telephone letters, and the final centered zero. At 390×844, keys are 78px with 30px column and 20px row gaps; short/narrow layouts use 66–72px keys and scroll when needed. Default geometry matches the approved prototype. Intrinsic header/action height keeps enlarged text reachable without scaling the entire page. This surface uses the prototype’s neutral light/dark colors as a local P1 exception. System font, visible keyboard focus, original page motion, reduced motion and immediate privacy cleanup remain authoritative. No input field or native keyboard is created. Existing text-password pages and sensitive-operation sheets retain their current presentation.

## Compact attachment status, approved V1 (2026-10-23)

The [approved prototype and flow](docs/requirements/2026-10-23-media-status-compact/README.md) supersede the 32px media capsule: preparation, upload, submission and errors paint at 24px/R12; completed receipts and reveal hints paint at 20px/R10. Keep 12px process copy, 11px completed copy, 12px rings, 6px gaps, 8px horizontal padding and independent 44px action targets. Expressions retain transparent completed metadata below the image. File selections own their message card and progress from preparation onward. Unknown progress has no percentage; offline pending says waiting for connection. Upload completion is separate from server acceptance and read receipts. Same-ID retries restore complete feedback; a submission failure reuses its prepared payload without uploading again. A persistent shell uses 240ms width/height FLIP, inverse content scaling and 180ms crossfade, at most one retiring layer. Reduced motion settles immediately; privacy cleanup never waits. The maintained standard 11.3 and requirement validation record own actual implementation evidence.

## 2026-10-28 语言与反馈 V1.1

用户确认[静态V1.1](docs/requirements/2026-10-28-language-feedback/README.md)并要求去掉新增页面解释性提示。沿用P1配色、系统字体、20px边距、26px标题、44px操作和R12控件；11种语言以本地名称展示，设置子页底部返回。反馈表单仅保留邮箱/正文、必填标识、字数、提交/返回、必要校验与提交结果。后台沿用240px侧栏、连续表格与详情文本；未读/已读明确文字表达。阿拉伯语使用RTL，用户内容采用自身文本方向。未添加新的字体、远程资源或第三方运行期翻译。

## 2026-10-29 媒体完成时间

图片、视频、相册与表情的双方完成时间共用20px高／11px字／20px行高／横8px／R10；发送时间与对勾4px。发送外槽继续预留24px和固定几何，可见完成内容在其右端紧凑排列；表情透明。规范、实际组件样例与验收由[本次记录](docs/requirements/2026-10-29-inapp-media-keyboard/README.md)拥有。

已确认的故障反馈 V1 在失败提示中提供故障编号、复制、反馈和未确认时的重报操作，按[移动规范](docs/design/mobile-visual-standard.md#故障反馈-v12026-11-03)和[需求样例](docs/requirements/2026-11-03-fault-feedback/README.md)验收。

## 2026-11-04 聊天视频最大化播放

聊天页内视频与保险箱视频在实际开播时收起操作层；轻点空白区域切换控件，播放继续。暂停、结束、错误或键盘操作时显示相应操作。系统全屏由浏览器处理。[视频缓存与播放器 V1](docs/requirements/2026-11-04-video-cache-playback/README.md)记录设计及验证范围。


## 2026-11-16 链接视频 V3 一致性

沿用用户已确认的 2026-11-13 V3，修复记录见[本次需求](docs/requirements/2026-11-13-chat-video-interaction/README.md)。双列封面、12px 输入表面／链接与清空、20px 标题、选中序号和全选／计数、底部发送主操作及逐项任务进度替代旧横向列表。颜色使用当前主题，44px 操作区、独立滚动与隐私立即清理保持；参数及实组件验收见移动规范的本次补充，不据规范声明已经上线或通过真机。
