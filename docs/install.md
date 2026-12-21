# 安装与日常使用

[中文首页](../README.md) · [English](en/install.md)

## 一键初始化

已有代码时，在项目目录运行：

```sh
sh install.sh
```

脚本检查 macOS、Node.js、npm 和 Swift，依次执行 `npm ci`、`npm run build:native`、`npm run global:enable` 和 `orr --help`，并确认全局命令指向当前项目。安装不会启动录制、申请系统权限或更改登录项。已有录制进行时，请等录制结束后再安装。

如果缺少 Swift，运行 `xcode-select --install`。如果终端找不到刚链接的命令，执行 `export PATH="$(npm prefix -g)/bin:$PATH"` 后重试。脚本遇错会停止，解决问题后可重新运行。

## 全局命令

在仓库根目录执行一次 `sh install.sh`，之后可在任意目录用 `orr` 代替 `node bin/orr.js`。全局命令默认使用仓库内的 `runs/` 和 `skill-inputs/`。显式传入的相对路径（如 `--out runs`）按当前目录解析，跨目录共用默认数据时请省略这些路径参数。

只有执行 `orr update` 时才会检查 Git 上游并尝试快进更新。其他命令不会检查版本。录制期间只检查版本，等录制结束后再运行 `orr update` 安装。这适用于完整录制和仅记录应用切换两种模式，也包括自定义输出目录和跨天会话。有新版暂未安装时，命令返回非零退出码，不停止或重启录制器，也不在录制结束后自动安装。

请使用可信的上游仓库。更新在下次调用时生效。Git 会保留不影响快进的本地修改，包括已暂存的修改。若更新会覆盖本地文件，命令会显示 Git 的具体提示。分支分叉时需手动处理。拉取超时为 60 秒。`orr update` 失败时返回非零退出码。若提示依赖或原生代码变化，请在仓库内按提示执行 `npm ci` 或 `npm run build:native`。

```bash
orr --help
orr record status
orr session list
```

该命令通过 npm 链接当前仓库，请保留仓库并确保 `$(npm prefix -g)/bin` 在 PATH 中。在仓库内执行 `npm run global:disable` 可移除链接。启用或移除链接均不会启动录制或更改登录项。

## 环境与安装

需要 macOS 14 或更高版本、Node.js 18+ 和 Swift 5.10+。可通过 Xcode 或命令行工具安装 Swift。原生测试另需 Swift 6 和 Swift Testing。

```bash
git clone https://github.com/Flowers-hurt/open-record-replay.git &&
cd open-record-replay &&
sh install.sh
```

以下命令均在仓库根目录执行。`npm run check` 会运行 Node.js 测试并编译原生录制器。单独编译用 `npm run build:native`，运行跨天测试用 `npm run test:native`。

## 首次授权

```bash
node bin/orr.js permissions check
```

查看 `permissions.recorderReady`。如果为 `false`，运行 `node bin/orr.js permissions request`，再到“系统设置 → 隐私与安全性”中按提示开启“辅助功能”和“输入监控”，然后重新检查。核心录制流程无需屏幕录制权限。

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

## 选择录制方式

`node bin/orr.js record continuous` 启动持续录制，等同于 `record start --daily`。关闭启动命令的终端后录制继续，跨天自动分段。用 `node bin/orr.js record stop` 停止。普通 `record start` 仍使用原来的单会话目录。

运行 `node bin/orr.js autostart enable --apps-only` 后，下次图形登录会打开终端并自动按天记录前台应用切换，无需输入 `YES`。只记录应用名、Bundle ID 和切换时间。用 `node bin/orr.js record status` 检查录制状态。完整操作录制仍需在登录时确认。

升级后先运行 `npm run build:native`。用 `autostart status` 核对 `enabled: true` 和 `mode: "apps_only"`。立即启动可用 `record continuous --apps-only`。重新执行不带该选项的 `autostart enable` 可恢复确认模式。请用 `record stop` 单独停止当前会话。

如需在每次登录时收到启动提示，单独执行 `node bin/orr.js autostart enable`。登录后在终端输入 `YES` 才开始持续录制。停止当前录制不会移除下次登录提示。要取消提示，执行 `node bin/orr.js autostart disable`。注销、重启或进程异常退出都会中断录制。

| 用途 | 启动命令 | 会话目录 |
| --- | --- | --- |
| 演示一次操作 | `node bin/orr.js record start --name demo` | `runs/sessions/<ID>/` |
| 持续记录，按本地日期归档 | `node bin/orr.js record continuous --name activity` | `runs/sessions/YYYY-MM-DD/HH-mm-ss_<UUID>/` |

启动后记下返回的 `session_id`。菜单栏没有录制图标。运行 `node bin/orr.js record status`，确认 `recording` 为 `true`，并核对 `sessions` 中的 `id`。同一输出目录已有录制器运行时，再次启动会报错。

```bash
# 查看正在运行的录制进程
node bin/orr.js record status

# 查看全部会话，或只查看某个日期目录
node bin/orr.js session list
node bin/orr.js session list --date 2026-12-21

# 结束当前录制
node bin/orr.js record stop
```

同一天多次启动会生成多个 ID。按天录制的目录名以本地开始时间开头，命令参数只填 UUID。旧目录无需改名。跨午夜时自动结束前一段并新建当天会话，休眠期间跳过的日期不会补建空目录。可用启动时的 ID 停止整个连续录制。查看、验证和打包则按单段 ID 操作，详见[录制数据契约](recording-data-contract.md)。

## 登录时启动录制

自启默认关闭。按需执行下表中的单条命令。

| 命令 | 作用 |
| --- | --- |
| `node bin/orr.js autostart enable` | 安装当前用户的登录提示，从下次图形登录起生效 |
| `node bin/orr.js autostart enable --apps-only` | 从下次登录起自动记录前台应用切换 |
| `node bin/orr.js autostart status` | 检查配置文件与启动脚本是否存在且非空 |
| `node bin/orr.js autostart disable` | 移除后续登录提示，当前录制继续运行 |

确认模式下，登录时终端会询问是否开始按天录制。输入大写 `YES` 并回车才开始，直接回车或关闭窗口即可跳过。要结束正在进行的录制，请执行 `node bin/orr.js record stop`。

配置写入当前用户的两个文件。

- `~/Library/LaunchAgents/org.open-record-replay.login-prompt.plist`
- `~/Library/Application Support/Open Record Replay/Start recording.command`

若移动仓库、更换 Node 路径或调整输出目录，请重新执行启用命令。使用自定义目录时，例如 `autostart enable --out ~/ORR`，后续 `record status`、`record stop` 和 `session list` 都要带上 `--out ~/ORR`。打包时用 `--runs ~/ORR` 指定来源，`--out` 指定包的去向。

## 排查问题

- **已启用但没有录制**。检查所选模式、确认模式下是否输入 YES、启动命令的终端是否具备权限，以及查询目录是否正确。用 `record status` 确认进程。
- **缺少键鼠事件**。从实际启动录制的终端重新执行权限检查。
- **只想验证文件读写**。以下命令仅生成会话边界，不会采集桌面活动，质量校验预期会失败。

```bash
node bin/orr.js record start --daily --no-recorder --out .tmp-smoke
node bin/orr.js record stop latest --out .tmp-smoke
node bin/orr.js session validate-recording latest --out .tmp-smoke
```

## 启动诊断

`permissions check` 和 `permissions request` 返回实际原生文件路径 `executable`、Node 启动路径 `launcher` 和本次是否调用申请流程 `requested`。这些路径帮助区分开发构建，不能据此判断 macOS 最终把权限归属给哪个程序。没有弹窗时，请从实际运行录制的应用再次检查 `missing` 和 `recorderReady`。请求发出不代表已获授权。

真实录制会执行权限预检。等待原生就绪超过 15 秒会结束本次启动。参数缺值、重复、未知选项和不存在的日历日期会报错。

| 提示 | 处理方法 |
| --- | --- |
| `permissions_missing`、`event_tap_unavailable` | 从同一启动环境复查两项权限 |
| `recorder_busy` | 用相同的 `--out` 查询已有进程 |
| `lock_unavailable`、`state_write_failed`、`event_write_failed` | 检查目录写权限和可用空间 |
| `Skipped unreadable session metadata` | 先备份并检查提示中的会话文件，列表会跳过损坏的记录 |
