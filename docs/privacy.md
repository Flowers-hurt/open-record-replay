# 录制与隐私

[中文首页](../README.md) · [English](en/privacy.md)

## 录制期间

完整录制需要辅助功能和输入监控权限。**录制时菜单栏没有状态图标，关闭终端后录制仍会继续。** 输入密码、验证码或处理私人资料前，先运行 `node bin/orr.js record stop`，再运行 `node bin/orr.js record status`，确认返回 `"recording": false`。每次查询只检查一个输出目录。如使用了自定义目录，两条命令都要加上启动时使用的 `--out`。

登录提示默认关闭。启用确认模式后，每次登录需在终端输入 `YES` 才开始按天录制。关闭登录提示不会停止当前进程，也不会删除历史记录。

## 文件内容与保存期限

- `events.jsonl` 可能包含应用标识、窗口标题、网址、输入和提交的文字、快捷键、选中的文本和文件名、操作目标、辅助功能树及其变化。即使没有截图，也可能包含其他可见文档或对话内容。
- `session.json`、`orr_session.json` 和 `recording_manifest.json` 包含时间、路径、会话状态或进程信息。
- 普通会话保存在 `runs/sessions/<ID>/`，按天录制使用 `runs/sessions/YYYY-MM-DD/HH-mm-ss_<UUID>/`。文件默认保存在本地，不会自动上传或清理。持续录制时请检查剩余磁盘空间。

## 分享前

`skill prepare` 会把原始事件复制到 `skill-inputs/<ID>/`。删除原录制后，已生成的副本仍会保留。请分别检查两处文件，尤其是本地路径、密钥、客户资料和内部链接。

`redaction preview` 只提示部分疑似敏感内容，不会改写文件。建议通过标准输入传入测试文本，避免把真实凭据写进终端历史。

```bash
printf '%s' '验证码 123456' | node bin/orr.js redaction preview
```

对外分享前请人工检查副本并替换敏感值。发现泄露风险时按[安全政策](../SECURITY.md)联系维护者。

包内元数据使用相对路径。原始事件仍可能含完整路径和敏感文字。格式错误提示会显示文件路径与行号，分享日志前也请检查路径。

手动截图会保存指定显示器的整个画面，包括通知和其他窗口。图片保存在输出目录的 `screenshots/` 下，不会自动清理或脱敏。请在分享前单独检查。

录制和截图由 CLI 调用 Swift 可执行文件完成。仅截图时检查 `screenCaptureTrusted`，需要时用 `permissions request --screen` 单独申请。完整操作录制检查 `recorderReady`，仅记录应用切换时无需辅助功能或输入监控权限。

持续录制使用 `record continuous`，与 `record start --daily` 相同。登录提示单独启用，每次登录需输入 `YES` 确认。用 `record stop` 停止当前录制。

运行 `node bin/orr.js autostart enable --apps-only` 后，下次图形登录会打开终端并自动按天记录前台应用切换，无需输入 `YES`。只记录应用名、Bundle ID 和切换时间。用 `node bin/orr.js record status` 检查录制状态。完整操作录制仍需在登录时确认。

在 `capture_mode: "apps_only"` 下，录制器每 0.75 秒检查前台应用，首次观察和变化时写入 `app.changed`。短暂切换可能遗漏。此模式不监听键鼠、不读取 AX 树、不截图。应用使用记录仍可能敏感，且不满足完整工作流校验要求。

只有执行 `orr update` 时才会检查 Git 上游并尝试快进更新。其他命令不会检查版本。更新命令不会推送本地文件。
