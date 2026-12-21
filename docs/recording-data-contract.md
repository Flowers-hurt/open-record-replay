# 录制数据契约

[中文首页](../README.md) · [English](en/recording-data-contract.md)

## 会话与文件

普通录制使用 `runs/sessions/<UUID>/`。按天录制使用 `runs/sessions/YYYY-MM-DD/HH-mm-ss_<UUID>/`，日期和 24 小时制的开始时间均取自该段开始时的 Mac 本地时间。时间前缀不属于会话 ID，同一秒开始的会话由 UUID 区分。旧版日期目录下仅以 UUID 命名的会话仍可读取。文件中的时间戳使用 ISO 8601 格式，按日期查找时请注意时区。

| 文件 | 内容 |
| --- | --- |
| `session.json` | 公开元数据，仅含 `id`、`startedAt`、`endedAt`、`endReason` 和 `eventsPath` |
| `events.jsonl` | 每行一个 JSON 事件，含 `id`、`kind`、`timestamp` 和相应的操作上下文 |
| `orr_session.json` | 内部状态、进程和文件路径。按天模式另有 `day`、`series_id`、`initial_events_path` |
| `recording_manifest.json` | 原生录制结束时生成的事件数量、路径及结束信息 |

跨天后，旧段以 `day_changed` 结束，新段获得独立 UUID，事件编号重新从 1 开始。`series_id` 始终指向首次会话。用首次 ID 可以停止连续录制，但校验和打包只处理指定的单段。

```bash
node bin/orr.js session list --date 2026-12-21
node bin/orr.js session inspect latest
node bin/orr.js session events latest
node bin/orr.js session validate-recording latest
```

日期筛选只查日期目录。要检查某一段，请将 `latest` 换成列表中的 ID。长时间录制的事件文件可能很大，`session events` 会读取并打印整个文件。

## 如何判断录制质量

查看 `official_record_replay_contract.status`、`failures` 和 `metrics`。校验要求出现会话开始、窗口变化和会话结束事件，至少一种操作事件、鼠标目标、选择信息、键盘事件，以及总长至少 1,000 个字符的 AX 文本。纯键盘或纯鼠标演示也可能缺少其中某项。

分析具体动作时，检查 `window.changed` 的辅助功能树或差异、点击目标、拖拽起止位置、输入和提交目标，以及 `selection.changed` 的选中项。截图数量和事件总数都不足以说明能否还原操作。

## 与合成样本比较

```bash
node bin/orr.js quality sources
node bin/orr.js quality compare latest --source feishu-file-send
node bin/orr.js quality compare latest --source youtube-play-video
node bin/orr.js quality compare --events fixtures/source-of-truth/feishu-file-send/events.jsonl --source feishu-file-send
```

选择与演示相近的样本，查看 `comparison.checks`。对比会检查缺失的事件类型及各项指标。

| 样本 | 事件 | AX 字符 | 鼠标目标 | 拖拽起止 | 选择事件 | 有语义的选中项 | 键盘目标 | 截图 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `feishu-file-send` | 20 | 128,010 | 4 | 1 | 4 | 4 | 2 | 0 |
| `youtube-play-video` | 23 | 153,986 | 4 | 0 | 5 | 5 | 6 | 0 |

## 移动与打包

移动已完成的会话时，保留原有目录层级、目录名及其中的文件。读取时按当前目录定位事件和清单。损坏的元数据会在列举时跳过并提示，事件格式错误会报告文件名和行号。打包只接受已完成的会话，请将输出目录放在录制目录树之外，避免在同一日期下生成重复 ID。包内 `session.json` 仅保留公开字段，`eventsPath` 为相对于包目录的 `events.jsonl`，原始事件内容保持不变。

截图使用本地时间路径 `runs/screenshots/YYYY-MM-DD/screenshot_YYYY-MM-DD_HH-mm-ss.png`。重名时追加数字后缀。返回的 `captured_at` 使用 UTC，`day` 为本地日期。截图不影响会话编号和质量指标。

持续录制使用 `record continuous`，与 `record start --daily` 相同。登录提示单独启用，每次登录需输入 `YES` 确认。用 `record stop` 停止当前录制。

运行 `node bin/orr.js autostart enable --apps-only` 后，下次图形登录会打开终端并自动按天记录前台应用切换，无需输入 `YES`。只记录应用名、Bundle ID 和切换时间。用 `node bin/orr.js record status` 检查录制状态。完整操作录制仍需在登录时确认。

在 `capture_mode: "apps_only"` 下，录制器每 0.75 秒检查前台应用，首次观察和变化时写入 `app.changed`。短暂切换可能遗漏。此模式不监听键鼠、不读取 AX 树、不截图。应用使用记录仍可能敏感，且不满足完整工作流校验要求。
