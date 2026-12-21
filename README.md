<p align="center">
  <img src="./assets/cover.png" alt="Open Record/Replay" width="100%">
</p>

<h1 align="center">Open Record/Replay</h1>

<p align="center">
  在 Mac 上记录操作和界面变化，交给智能体生成可复用的技能。
</p>

<p align="center">
  <a href="https://github.com/Flowers-hurt/open-record-replay/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Flowers-hurt/open-record-replay/actions/workflows/ci.yml/badge.svg"></a>
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="Platform: macOS" src="https://img.shields.io/badge/platform-macOS-lightgrey.svg">
  <img alt="Status: alpha" src="https://img.shields.io/badge/status-alpha-orange.svg">
</p>

<p align="center">
  简体中文 | <a href="./README.en.md">English</a>
</p>

[持续监控与登录自启](#持续监控与登录自启) · [查记录和更新](#查记录和更新)

## 1. 安装

需要 macOS 14+、Node.js 18+ 和 Swift 5.10+（随 Xcode 或命令行工具安装）。

**首次安装**，打开终端，复制整段运行。看到 `Open Record/Replay CLI` 就安装好了。

```bash
git clone https://github.com/Flowers-hurt/open-record-replay.git &&
cd open-record-replay &&
npm ci &&
npm run build:native &&
npm run global:enable &&
orr --help
```

<details>
<summary>已经下载了最新代码？在项目目录里只运行这四行</summary>

```bash
npm ci &&
npm run build:native &&
npm run global:enable &&
orr --help
```

</details>

安装后在**任意目录**都能用 `orr`。请保留项目文件夹，全局命令和默认录制数据都依赖它。安装遇到问题？查看[安装与排错](./docs/install.md)。

## 2. 首次授权

在日常使用的终端里运行一次：

```bash
orr permissions request
```

按提示到「系统设置 → 隐私与安全性」，为终端开启「辅助功能」和「输入监控」。如果系统要求，退出并重新打开终端，再检查权限。

```bash
orr permissions check
```

看到 `"recorderReady": true` 就可以开始了。录制操作无需屏幕录制权限。

## 3. 录一次操作

**完整录制会保存输入文字、选中内容和窗口信息。** 请用测试数据演示，输入密码或处理私人资料前先停止录制。

**开始**，看到菜单栏出现红色 REC 后，切到目标应用，演示一遍操作。

```bash
orr record start --name demo
```

**演示结束后**，回到终端停止录制。看到 `"recording": false` 表示已停止。

```bash
orr record stop &&
orr record status
```

## 4. 交给智能体

把最近一次已完成的演示打包：

```bash
orr skill prepare latest
```

在输出中找到 `handoff.evidence_package_dir`，它指向项目下的 `skill-inputs/<会话 ID>/`。包里有原始事件，分享前请[检查敏感信息](./docs/privacy.md)。把目录路径交给能读取本地文件的智能体，请它根据演示创建并验证可复用的 Skill。

## 持续监控与登录自启

安装后可以直接从这里开始。**选一种模式**，无需先录制演示。如果菜单栏已有 REC，切换模式前先运行 `orr record stop`。

### 只记录应用切换，登录后自动开始

适合查看一天里用过哪些应用。只保存前台应用名、Bundle ID 和切换时间，无需辅助功能或输入监控权限。

复制整段，**现在开始记录，以后每次登录也自动开始**。登录时会打开终端，无需输入 `YES`。

```bash
orr autostart enable --apps-only &&
orr record continuous --apps-only
```

只想从下次登录开始，单独运行 `orr autostart enable --apps-only` 即可。

### 持续录制完整操作

适合让智能体学习跨应用操作。请先完成首次授权。录制会保存键盘输入、鼠标操作、选中内容和窗口信息，处理私人资料前请先停止。

**立即开始**，关闭终端后仍会继续录制。

```bash
orr record continuous
```

**可选：每次登录时提示开始完整录制**。下次登录后，在终端输入 `YES` 开始，直接回车跳过。此设置会替换上面的应用切换自启模式。

```bash
orr autostart enable
```

### 确认是否正在录制

```bash
orr autostart status
orr record status
```

- `"enabled": true` 表示已配置自启。`apps_only` 表示自动记录应用切换，`confirm_at_login` 表示登录时询问。
- `"recording": true` 和菜单栏 REC 表示当前正在录制。注销、重启或进程退出都会结束本次录制。

### 查看今天的记录

```bash
orr session list --date "$(date +%F)"
```

按天录制时，文件夹名前 8 位是这段录制在 Mac 上的本地开始时间。比如上午 9 点半和下午 1 点 20 分各录一次，在 Finder 里按名称升序排列会看到：

```text
runs/sessions/2026-12-21/
├── 09-30-15_A1B2C3D4-…/
└── 13-20-08_E5F6A7B8-…/
```

示例省略了部分 UUID。命令行仍使用完整 UUID，不含时间前缀。`orr session list` 按开始时间从晚到早排列。旧目录保留原名，文件不会自动清理。

### 停止录制与关闭自启

只停止当前录制，保留下次登录设置：

```bash
orr record stop
```

只关闭以后的登录自启，当前录制继续运行：

```bash
orr autostart disable
```

要完全关闭，请依次执行上面两条命令，再检查 `recording` 和 `enabled` 是否都为 `false`。

## 查记录和更新

单次演示保存在项目的 `runs/sessions/<会话 ID>/`。

| 想做什么 | 复制这条命令 |
| --- | --- |
| 列出历史会话 | `orr session list` |
| 查看最近一次会话的文件路径 | `orr session inspect latest` |
| 检查最近一次完整录制的质量 | `orr session validate-recording latest` |
| 立即检查并拉取更新 | `orr update` |
| 查看所有命令 | `orr --help` |

只有执行 `orr update` 时才会检查 Git 上游并尝试快进更新。其他命令不会检查版本。录制期间只检查版本，等录制结束后再运行 `orr update` 安装。

## 更多文档

[命令速查](./docs/cli.md) · [Agent 接入](./docs/agent-integration.md) · [Skill 说明](./skills/open-record-replay/SKILL.md) · [录制数据契约](./docs/recording-data-contract.md) · [项目架构](./docs/architecture.md)

[贡献指南](./CONTRIBUTING.md) · [协作规则](./AGENTS.md) · [发布检查](./docs/release-checklist.md) · [安全政策](./SECURITY.md) · [行为准则](./CODE_OF_CONDUCT.md)
