# 项目架构

[中文首页](../README.md) · [English](en/architecture.md)

## 从命令到录制文件

1. `bin/orr.js` 调用 `packages/cli/src/index.mjs`，解析命令并输出 JSON。
2. `packages/core-engine/src/store.mjs` 检查权限、创建会话，并通过 `nativeRecorder.mjs` 直接启动 Swift 可执行文件。查询或停止录制时会核对进程号和启动参数，避免误操作复用同一进程号的其他程序。
3. `packages/platform-macos` 使用辅助功能 API 和 CGEventTap 采集前台窗口、键鼠、拖拽和选择变化。命令行通过 `record status` 查询录制进程。停止命令发送 SIGTERM，录制器写完缓冲输入、结束事件和清单后退出。
4. `packages/schema` 描述事件和内部会话结构。公开的五字段元数据与内部状态分开保存，详见[录制数据契约](recording-data-contract.md)。

## 按天切换

使用 `--daily` 时，Swift 的 `DailyRecording.swift` 在主事件循环中检查本地日期。切换时先将缓冲输入写入旧会话，结束原因记为 `day_changed`。新会话沿用进程和 `series_id`，重新分配 UUID，事件编号从 1 开始，并重置窗口及选中项缓存。首段由 Node.js 创建，跨天分段由 Swift 创建，均使用本地开始时间命名为 `HH-mm-ss_<UUID>`。查询时使用 UUID，兼容旧目录。

## 登录提示

`packages/core-engine/src/autostart.mjs` 管理当前用户的 LaunchAgent 和终端脚本。确认模式下启动脚本等待交互确认，用户输入 `YES` 后调用按天录制命令。配置状态与进程状态分别查询，详见[安装说明](install.md)。

## 校验与交付

`recordingContract.mjs` 检查事件完整性，`recordingQuality.mjs` 与样本做比较。`skillPackage.mjs` 写入公开会话元数据并复制原始事件，并生成使用说明。`packages/privacy` 提供独立的敏感内容预览。各宿主自行创建、安装和执行技能，核心引擎不依赖特定 Agent。

## 启动与异常退出

CLI 在单次启动中复用同一个构建结果。原生进程复查权限、获取输出目录下的排他锁、启用事件监听并原子写入进程号后，通过标准输出发送 `ready`。主进程等待就绪信号，启动超时或提前退出时报告错误。进程退出时系统释放锁。事件写入失败时停止并尝试记录失败状态。

独立命令 `screenshot take` 调用 Swift 的 ScreenCaptureKit 截图功能，CLI 检查 PNG 头后以排他方式保存。无需启动 Swift 录制器。

持续录制使用 `record continuous`，与 `record start --daily` 相同。登录提示单独启用，每次登录需输入 `YES` 确认。用 `record stop` 停止当前录制。

运行 `node bin/orr.js autostart enable --apps-only` 后，下次图形登录会打开终端并自动按天记录前台应用切换，无需输入 `YES`。只记录应用名、Bundle ID 和切换时间。用 `node bin/orr.js record status` 检查录制状态。完整操作录制仍需在登录时确认。

在 `capture_mode: "apps_only"` 下，录制器每 0.75 秒检查前台应用，首次观察和变化时写入 `app.changed`。短暂切换可能遗漏。此模式不监听键鼠、不读取 AX 树、不截图。应用使用记录仍可能敏感，且不满足完整工作流校验要求。
