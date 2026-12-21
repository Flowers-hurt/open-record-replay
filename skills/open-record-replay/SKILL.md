---
name: open-record-replay
description: 当用户希望演示 macOS 桌面操作、录制工作流或根据演示创建和改进 Computer Use 技能时，使用 Open Record/Replay CLI 录制、检查事件并将证据包交给宿主的技能创建工具。
---

# Open Record/Replay

在仓库根目录运行命令。仅在用户明确希望录制且已准备好时开始。录制器提供操作证据，最终技能由宿主创建。

在仓库根目录执行一次 `sh install.sh`，之后可在任意目录用 `orr` 代替 `node bin/orr.js`。全局命令默认使用仓库内的 `runs/` 和 `skill-inputs/`。显式传入的相对路径（如 `--out runs`）按当前目录解析，跨目录共用默认数据时请省略这些路径参数。

只有执行 `orr update` 时才会检查 Git 上游并尝试快进更新。其他命令不会检查版本。录制期间只检查版本，等录制结束后再运行 `orr update` 安装。不要为了安装更新而停止正在进行的录制。

## 录制演示

1. 执行 `node bin/orr.js permissions check`。若 `permissions.recorderReady` 为 `false`，执行 `node bin/orr.js permissions request`，说明缺失的权限，等待用户开启后复查。
2. 用 `node bin/orr.js record status --out runs` 检查已有录制。避免重复启动或停止其他任务的录制。
3. 执行 `node bin/orr.js record start --name my-workflow --out runs`，保存返回的 `session_id`。用户需要按天归档时加 `--daily`。登录提示是独立选项，见[安装说明](../../docs/install.md)。
4. 用 `node bin/orr.js record status --out runs` 确认该会话正在录制。告诉用户录制已开始、菜单栏没有提示，请其演示并在完成后告知。结束当前回合，不循环轮询。
5. 用户确认完成后执行 `node bin/orr.js record stop latest --out runs`。有多个会话时用已保存的 ID 替换 `latest`。用户取消时确认录制已停止，必要时查看会话状态，结束流程并说明不会创建技能。
6. 执行 `node bin/orr.js session validate-recording latest --out runs`，检查校验结果和失败原因。普通会话位于 `runs/sessions/<ID>/`。按天会话多一层日期目录，跨天时用 `session list --date YYYY-MM-DD` 找到相关 ID，逐段检查和打包。
7. 执行 `node bin/orr.js skill prepare latest --runs runs --out skill-inputs`。核对返回的包路径和其中的 `README.md`、`session.json`、`events.jsonl`。

## 解读与交付

`session.json` 提供时间边界和路径。以 `events.jsonl` 为依据，核对应用、窗口、点击、拖拽、输入、提交、选中项和辅助功能树变化。遇到仅有 `AXGroup`、`AXScrollArea` 等通用目标或意图不明的操作，先向用户澄清。

证据充分时，使用宿主原生技能创建工具生成或改进可发现的技能并验证。除非用户只需要摘要，否则应完成技能交付。按用户目标拆分步骤，优先使用稳定控件，缺少语义目标时再考虑坐标。将收件人、路径、网址、搜索词和消息参数化。发送、上传、创建、保存或发布前核对目标，之后验证结果。

## 隐私

不要在摘要或技能中写入密码、验证码、密钥、证件号、支付信息、个人资料、医疗、法律、人事或客户数据。私人路径和文档名用占位符代替。未经用户明确要求，不外传原始事件。

等待启动确认后再安排演示。只打包已完成的会话，按包目录解析相对路径 `eventsPath`。

录制和截图由 CLI 调用 Swift 可执行文件完成。仅截图时检查 `screenCaptureTrusted`，需要时用 `permissions request --screen` 单独申请。事件录制只检查 `recorderReady`。

持续录制使用 `record continuous`，与 `record start --daily` 相同。登录提示单独启用，每次登录需输入 `YES` 确认。用 `record stop` 停止当前录制。

运行 `node bin/orr.js autostart enable --apps-only` 后，下次图形登录会打开终端并自动按天记录前台应用切换，无需输入 `YES`。只记录应用名、Bundle ID 和切换时间。用 `node bin/orr.js record status` 检查录制状态。完整操作录制仍需在登录时确认。
