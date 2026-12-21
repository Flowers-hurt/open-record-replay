# Agent 接入指南

[中文首页](../README.md) · [English](en/agent-integration.md) · [技能说明](../skills/open-record-replay/SKILL.md)

宿主 Agent 需要能执行本地命令、与用户确认演示进度，并具备自己的技能创建流程。桌面操作由宿主执行。Open Record/Replay 负责记录、校验和打包。

在仓库根目录执行一次 `sh install.sh`，之后可在任意目录用 `orr` 代替 `node bin/orr.js`。全局命令默认使用仓库内的 `runs/` 和 `skill-inputs/`。显式传入的相对路径（如 `--out runs`）按当前目录解析，跨目录共用默认数据时请省略这些路径参数。

只有执行 `orr update` 时才会检查 Git 上游并尝试快进更新。其他命令不会检查版本。录制期间只检查版本，等录制结束后再运行 `orr update` 安装。不要为了安装更新而停止正在进行的录制。

## 录制一次演示

在仓库根目录执行以下命令。先检查权限和已有录制，确认用户准备好再启动。

```bash
node bin/orr.js permissions check
node bin/orr.js record status
node bin/orr.js record start --name my-workflow --out runs
```

若 `permissions.recorderReady` 为 `false`，先按[安装说明](install.md)处理权限。保存启动命令返回的会话 ID。用 `node bin/orr.js record status --out runs` 确认该 ID 正在录制后，明确告知用户录制已开始、菜单栏没有提示。结束当前回合并等待用户演示完成。

用户确认完成后执行下面的命令。多个会话并存时，将 `latest` 替换为本次会话 ID。

```bash
node bin/orr.js record stop latest --out runs
node bin/orr.js session validate-recording latest --out runs
node bin/orr.js skill prepare latest --runs runs --out skill-inputs
```

逐步检查结果。用户取消时停止对应录制并结束流程。若校验失败，先检查缺失证据，再判断是否需要补录。按天模式跨午夜后，使用 `session list --date YYYY-MM-DD` 找到相关片段，分别验证和打包。避免将整天无关的活动交给宿主。

## 创建技能

检查 `skill-inputs/<ID>/` 中的 `README.md`、`session.json` 和 `events.jsonl`。打包会复制原始内容，分享前请阅读[隐私说明](privacy.md)。

- 以事件为依据，按用户意图拆分步骤。每一步写明目标、应用或窗口、证据事件、操作、控件、成功条件和失败处理。
- 优先使用稳定的控件名称和 AX 角色。只有通用容器或坐标时，请用户澄清关键动作。
- 把收件人、文件路径、网址、搜索词和消息内容参数化。发送、上传或发布前核实目标，之后验证结果。
- 将证据包交给宿主原生技能创建工具，例如 Codex 的 `skill-creator`。宿主负责格式、安装位置、发现和验证。没有原生支持时，可将材料作为操作说明，并如实说明交付范围。

确认启动命令成功后再请用户演示。仅打包状态为 `completed` 的会话。读取证据包时，相对于包目录解析 `eventsPath`。

用户明确要求截图时，可单独运行 `node bin/orr.js screenshot take`，从返回的 `path` 读取图片位置。图片不会自动加入技能包。

录制和截图由 CLI 调用 Swift 可执行文件完成。仅截图时检查 `screenCaptureTrusted`，需要时用 `permissions request --screen` 单独申请。完整操作录制检查 `recorderReady`，仅记录应用切换时无需辅助功能或输入监控权限。

持续录制使用 `record continuous`，与 `record start --daily` 相同。登录提示单独启用，每次登录需输入 `YES` 确认。用 `record stop` 停止当前录制。

运行 `node bin/orr.js autostart enable --apps-only` 后，下次图形登录会打开终端并自动按天记录前台应用切换，无需输入 `YES`。只记录应用名、Bundle ID 和切换时间。用 `node bin/orr.js record status` 检查录制状态。完整操作录制仍需在登录时确认。
