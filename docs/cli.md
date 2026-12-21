# 命令行速查表

[English](en/cli.md) · [项目首页](../README.md)

在项目根目录执行。表中每条子命令前加 `node bin/orr.js`。

在仓库根目录执行一次 `npm run global:enable`，之后可在任意目录用 `orr` 代替 `node bin/orr.js`。全局命令默认使用仓库内的 `runs/` 和 `skill-inputs/`。显式传入的相对路径（如 `--out runs`）按当前目录解析，跨目录共用默认数据时请省略这些路径参数。

只有执行 `orr update` 时才会检查 Git 上游并尝试快进更新。其他命令不会检查版本。录制期间只检查版本，等录制结束后再运行 `orr update` 安装。这适用于完整录制和仅记录应用切换两种模式，也包括自定义输出目录和跨天会话。有新版暂未安装时，命令返回非零退出码，不停止或重启录制器，也不在录制结束后自动安装。

请使用可信的上游仓库。更新在下次调用时生效。Git 会保留不影响快进的本地修改，包括已暂存的修改。若更新会覆盖本地文件，命令会显示 Git 的具体提示。分支分叉时需手动处理。拉取超时为 60 秒。`orr update` 失败时返回非零退出码。若提示依赖或原生代码变化，请在仓库内按提示执行 `npm ci` 或 `npm run build:native`。

```bash
node bin/orr.js --help
node bin/orr.js record status
node bin/orr.js session list --date 2026-12-21
```

- 方括号表示可选项，尖括号表示需要替换的值。执行时去掉括号。
- 省略会话 ID 时使用 `latest`。默认会话目录是 `runs/`，查看和停止时要使用与创建时相同的目录。
- 本表按用途整理。带 `--no-recorder` 的命令用于 测试会话流程，不启动原生输入采集器，省略了启动时申请权限的选项。

## 权限与截图

| 子命令 | 用途 |
| --- | --- |
| `permissions check` | 检查权限，不弹出授权请求。 |
| `permissions request [--screen]` | 请求系统授权。带 --screen 时仅申请屏幕录制权限。 |
| `screenshot take [--display 1] [--out runs/]` | 截取指定显示器一次，默认主屏，按日期保存 PNG。 |

## 录制与状态

| 子命令 | 用途 |
| --- | --- |
| `record start --no-recorder [--name demo] [--out runs/] [--daily]` | 创建测试会话。--daily 表示按本地日期分段。 |
| `record continuous --apps-only [--out runs/]` | 立即按天记录前台应用切换，不采集键鼠和窗口内容。 |
| `record continuous --no-recorder [--name demo] [--out runs/]` | 测试按天模式的会话管理，需手动停止。 |
| `record status [--out runs/]` | 查看当前录制状态。 |
| `record stop [session-id] [--out runs/]` | 停止指定会话。 |

## 登录提示

| 子命令 | 用途 |
| --- | --- |
| `autostart enable [--out runs/]` | 启用登录时的终端确认提示，需用户确认才开始。 |
| `autostart enable --apps-only [--out runs/]` | 登录后自动记录前台应用切换，无需确认。 |
| `autostart status` | 检查是否启用及所选模式。 |
| `autostart disable` | 移除登录配置。正在运行的会话需另行停止。 |

## 会话查询与校验

| 子命令 | 用途 |
| --- | --- |
| `session list [--date YYYY-MM-DD] [--out runs/]` | 列出会话，可按日期筛选。 |
| `session inspect [session-id] [--out runs/]` | 查看会话元数据和文件路径。 |
| `session events [session-id] [--out runs/]` | 输出事件明细，分享前检查敏感信息。 |
| `session validate-recording [session-id] [--out runs/]` | 检查录制数据是否符合格式约定。 |

## 脱敏、质量与打包

| 子命令 | 用途 |
| --- | --- |
| `redaction preview <text>` | 预览文本脱敏效果，建议用虚构数据。 |
| `quality sources` | 列出可用的对比基准。 |
| `quality compare [session-id] --source <source> [--events events.jsonl] [--out runs/]` | 与基准比较。指定 --events 时直接读取该文件。 |
| `skill prepare [session-id] [--runs runs/] [--out skill-inputs/]` | 从已完成的会话生成技能素材包。--runs 指定输入目录，--out 指定输出目录。 |

将 `<source>` 替换为 `feishu-file-send` 或 `youtube-play-video`，每次选一个。
