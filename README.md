<p align="center">
  <img src="./assets/cover.png" alt="Open Record/Replay" width="100%">
</p>

<h1 align="center">Open Record/Replay</h1>

<p align="center">
  <strong>演示一次桌面操作，让智能体学会这套流程。</strong>
</p>

<p align="center">
  在 Mac 上记录操作和界面变化，交给智能体生成可复用的技能。
</p>

<p align="center">
  <a href="https://github.com/humblebanana/open-record-replay/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/humblebanana/open-record-replay/actions/workflows/ci.yml/badge.svg"></a>
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="Platform: macOS" src="https://img.shields.io/badge/platform-macOS-lightgrey.svg">
  <img alt="Status: alpha" src="https://img.shields.io/badge/status-alpha-orange.svg">
</p>

<p align="center">
  简体中文 | <a href="./README.en.md">English</a>
</p>

[快速演示](#快速演示) · [按天录制](#持续录制按本地日期归档) · [登录提示](#登录时启动命令行提示) · [安装与排错](./docs/install.md)

Open Record/Replay 用来通过一次真实演示，让 Computer Use Agent 学会一个 macOS 桌面工作流。

它会把用户在 Mac 上的真实操作录制成 `session.json` 和 `events.jsonl`，检查录制质量，并打包成 Agent 可以读取的 Skill 输入包。最终 Skill 不由 Open Record/Replay 直接生成，而是交给当前 Agent 使用自己的 Skill 创建流程完成。

核心目标很简单：如果用户可以演示一次工作流，Agent 就应该有足够的证据去学习它。

```mermaid
flowchart LR
  A["用户演示 macOS 工作流"] --> B["Open Record/Replay 录制事件"]
  B --> C["session.json + events.jsonl"]
  C --> D["验证录制质量"]
  D --> E["打包 Skill 输入"]
  E --> F["Agent 创建自己的可复用 Computer Use Skill"]
```

## 为什么需要它

有些工作流很难直接写成提示词：

- 它依赖真实桌面 UI。
- 它涉及文件选择器、菜单、弹窗或拖拽。
- 它横跨多个 App。
- 它依赖个人工作区布局或团队内部习惯。
- 用户演示一次，比写一份很长的操作说明更清楚。

Agent 可以从事件中查到用户点击的控件、输入的内容和操作后的界面变化。

## 可以录制什么

典型场景包括：

- 在桌面聊天 App 里发送文件或图片。
- 创建文档并分享链接。
- 打开网页、搜索内容并播放指定媒体。
- 在浏览器和桌面 App 之间切换操作。
- 复现一个没有稳定 API 或连接器 的 UI 流程。

录制器可以捕捉：

- `window.changed`
- `mouse.click`
- `mouse.drag`
- `keyboard.text_input`
- `keyboard.submit`
- `selection.changed`
- App / 窗口归属
- 界面控件及其标签
- 选中文件或文本
- 辅助功能树（AX）及其变化

`events.jsonl` 是最关键的证据。截图不是当前核心录制链路的一部分。

## 全局命令

在仓库根目录执行一次 `npm run global:enable`，之后可在任意目录用 `orr` 代替 `node bin/orr.js`。全局命令默认使用仓库内的 `runs/` 和 `skill-inputs/`。显式传入的相对路径（如 `--out runs`）按当前目录解析，跨目录共用默认数据时请省略这些路径参数。

全局 `orr` 每次成功执行后会检查安装仓库当前分支的 Git 上游，有新提交时自动快进，已是最新版时在终端提示。自动提示写入标准错误。可用 `orr update` 单独检查，或用 `ORR_NO_UPDATE=1 orr record status` 跳过本次自动检查。直接运行 `node bin/orr.js` 仅在指定 `update` 时检查。

```bash
orr --help
orr record status
orr session list
```

该命令通过 npm 链接当前仓库，请保留仓库并确保 `$(npm prefix -g)/bin` 在 PATH 中。在仓库内执行 `npm run global:disable` 可移除链接。启用或移除链接均不会启动录制或更改登录项。

## 快速演示

安装并检查项目：

```bash
git clone https://github.com/humblebanana/open-record-replay.git
cd open-record-replay
npm install
npm run check
```

检查 macOS 权限：

```bash
node bin/orr.js permissions check
```

请求缺失权限：

```bash
node bin/orr.js permissions request
```

开始录制：

```bash
node bin/orr.js record start --name send-file-demo --out runs --request-permissions
```

然后在 Mac 上演示你的工作流。比如：

1. 打开一个桌面聊天 App。
2. 选择联系人或群聊。
3. 附加一个本地文件。
4. 确认上传。
5. 发送一条补充消息。

完成后停止录制：

```bash
node bin/orr.js record stop latest
```

验证录制质量：

```bash
node bin/orr.js session validate-recording latest
```

准备 Skill 输入包：

```bash
node bin/orr.js skill prepare latest --runs runs --out skill-inputs
```

产物会写入：

```text
skill-inputs/<session-id>/
├── README.md
├── events.jsonl
└── session.json
```

把这个目录交给当前 Agent 的 Skill 创建流程即可。

## 命令行权限

在仓库根目录执行 `npm ci` 和 `npm run build:native`。命令行直接运行 Swift 可执行文件。文件缺失时自动构建，修改 Swift 源码后请重新构建。直接运行 `node bin/orr.js` 时，默认输出位于当前目录的 `runs/` 和 `skill-inputs/`。

| 操作 | 命令 | 检查结果 |
| --- | --- | --- |
| 查看权限与程序路径 | `node bin/orr.js permissions check` | `executable` 和 `launcher` |
| 只申请截图权限 | `node bin/orr.js permissions request --screen` | `screenCaptureTrusted` |
| 申请事件录制权限 | `node bin/orr.js permissions request` | `accessibilityTrusted`、`inputMonitoringTrusted` 和 `recorderReady` |

切换到命令行后，旧应用的授权可能不适用。请在实际运行命令的终端中检查权限，并按系统提示确认。截图和事件录制可分别授权。

## 手动全屏截图

在仓库根目录执行一次，截取主显示器的完整画面并输出文件路径。

```bash
node bin/orr.js screenshot take
```

按 Mac 本地时间归档，例如 `runs/screenshots/2026-12-21/screenshot_2026-12-21_14-05-09.png`。同一秒重复截图会依次追加 `_001`、`_002` 等后缀。

- 用 `--display 2` 指定第二台显示器，默认编号为 1。一次只截一台显示器。
- 用 `--out ~/ORR` 将截图保存到 `~/ORR/screenshots/YYYY-MM-DD/`。
- 截图需要为运行命令的终端或宿主应用开启屏幕录制权限。截图前请检查画面中的私人信息。
- 截图可单独运行。持续录制和登录提示不会触发截图，图片也不会自动写入事件流或证据包。

## 持续录制，按本地日期归档

`node bin/orr.js record continuous` 启动持续录制，等同于 `record start --daily`。关闭启动命令的终端后录制继续，跨天自动分段。用 `node bin/orr.js record stop` 停止。普通 `record start` 仍使用原来的单会话目录。

运行 `node bin/orr.js autostart enable --apps-only` 后，下次图形登录会打开终端并自动按天记录前台应用切换，无需输入 `YES`。只记录应用名、Bundle ID 和切换时间，菜单栏显示 REC。完整操作录制仍需在登录时确认。

如需在每次登录时收到启动提示，单独执行 `node bin/orr.js autostart enable`。登录后在终端输入 `YES` 才开始持续录制。停止当前录制不会移除下次登录提示。要取消提示，执行 `node bin/orr.js autostart disable`。注销、重启或进程异常退出都会中断录制。

```bash
# 启动一次，保持录制
node bin/orr.js record continuous --name activity --out runs

# 查看指定日期的录制
node bin/orr.js session list --date 2026-12-21 --out runs

# 停止最近的录制，也可以把 latest 换成启动时返回的会话 ID
node bin/orr.js record stop latest --out runs
```

```text
runs/sessions/
├── 2026-12-21/
│   ├── <会话 ID 1>/events.jsonl
│   └── <会话 ID 2>/events.jsonl
└── 2026-12-22/
    └── <会话 ID 3>/events.jsonl
```

按 Mac 本地日期切换目录。每段都有独立的会话文件，可按 ID 查看、校验或打包。
同一天重新启动会新建会话。跨天时菜单栏的 REC 状态标识保持显示，休眠后直接切到唤醒当天。
录制启停均由命令行控制。普通 `record start` 使用下方目录结构。

录制可能包含输入文字和窗口内容，处理隐私信息前请先停止录制。记录保存在本地，不会自动清理，请留意磁盘空间。

### 登录时启动命令行提示

```bash
# 启用登录提示
node bin/orr.js autostart enable

# 分别查看登录配置和当前录制进程
node bin/orr.js autostart status
node bin/orr.js record status

# 如需关闭后续登录提示，单独执行下方命令
# node bin/orr.js autostart disable
```

自启默认关闭。启用后，当前用户下次登录 macOS 时，LaunchAgent 会打开终端。
确认模式下，输入 `YES` 后开始按天录制，直接回车或关闭窗口则跳过。菜单栏仅显示录制状态。
`autostart status` 检查本地配置文件是否存在。关闭自启只移除后续登录提示，
当前录制请用 `node bin/orr.js record stop` 停止。若启用时指定了 `--out`，
查询和停止时也需指定同一目录。移动仓库或更换 Node 路径后，请重新执行启用命令。

## 产物结构

录制输出：

```text
runs/sessions/<session-id>/
├── session.json
├── events.jsonl
├── orr_session.json
└── recording_manifest.json
```

Skill 输入包：

```text
skill-inputs/<session-id>/
├── README.md
├── events.jsonl
└── session.json
```

`session.json` 记录录制边界、时间和事件路径。`events.jsonl` 是还原操作过程的主要依据。

## Agent 如何接入

仓库里包含一个给 Agent 使用的说明 Skill：

[skills/open-record-replay/SKILL.md](./skills/open-record-replay/SKILL.md)

Agent 应该通过它理解什么时候开始录制、什么时候停止、如何读取 `events.jsonl`，以及如何把证据包交给自己的 Skill 创建流程。

推荐流程：

1. 检查或请求必要的 macOS 权限。
2. 只在用户准备好时开始录制。
3. 录制开始后，Agent 停止当前回合，等待用户演示完成。
4. 用户说完成后，Agent 停止录制。
5. 读取 `session.json` 和 `events.jsonl`。
6. 验证录制质量。
7. 准备 Skill 输入包。
8. 使用当前 Agent 自己的 Skill 创建系统生成并验证最终 Skill。

## CLI 命令

```bash
node bin/orr.js permissions check
node bin/orr.js permissions request
node bin/orr.js record start --name my-workflow --out runs --request-permissions
node bin/orr.js record status
node bin/orr.js record stop latest
node bin/orr.js session list
node bin/orr.js session inspect latest
node bin/orr.js session events latest
node bin/orr.js session validate-recording latest
node bin/orr.js skill prepare latest --runs runs --out skill-inputs
```

完整命令见 `node bin/orr.js --help`。质量对比方法见[录制数据契约](./docs/recording-data-contract.md)。

## 环境要求

- macOS 14 或更高版本。
- Node.js 18+。
- Swift 5.10 或更高版本，运行原生测试需 Swift 6 和 Swift Testing。
- 辅助功能权限。
- 输入监控权限。

核心录制器不需要 屏幕录制权限。

## 隐私

录制默认保存在本地，但 `events.jsonl` 可能包含敏感信息：

- 窗口标题。
- URL。
- 输入文本。
- 选中文本。
- 文件名。
- 本地路径。
- App 和网页里的 辅助功能树文本。

分享录制前必须先检查内容。不要公开包含密钥、私有文档、客户数据、内部 URL 或个人信息的原始录制。

详见 [隐私说明](./docs/privacy.md)。

## 项目状态

Open Record/Replay 目前是 alpha 版本。

当前公开范围：

```text
macOS 原生录制器
+ CLI
+ session.json / events.jsonl
+ 录制质量验证
+ Skill 输入包
+ 交给宿主 Agent 创建最终 Skill
```

未来可能会增加更丰富的适配器或可选视觉证据，但这些不是当前稳定公开路径。

## 文档

- [命令行速查表](./docs/cli.md)
- [安装说明](./docs/install.md)
- [Agent 使用说明](./docs/agent-integration.md)
- [录制数据契约](./docs/recording-data-contract.md)
- [隐私说明](./docs/privacy.md)
- [发布检查清单](./docs/release-checklist.md)
- [贡献指南](./CONTRIBUTING.md)
- [仓库协作规则](./AGENTS.md)
- [项目架构](./docs/architecture.md)
- [安全政策](./SECURITY.md)
- [行为准则](./CODE_OF_CONDUCT.md)

## 判断启动是否成功

真实录制会等待原生进程确认就绪。若启动失败，请查看 [权限与启动排错](docs/install.md#启动诊断)。只有已完成的会话可以打包。包内的 `eventsPath` 相对于包目录，移动整个包后仍可读取。
