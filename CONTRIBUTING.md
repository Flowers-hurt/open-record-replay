# 贡献指南

[中文首页](README.md) · [English](docs/en/CONTRIBUTING.md) · [仓库协作规则](AGENTS.md)

## 开发与测试

面向用户的一键安装入口是 `sh install.sh`。下方开发检查命令不会更改 npm 全局链接。

按[安装说明](docs/install.md)准备 macOS、Node.js 和 Swift 环境。在仓库根目录执行以下命令。

```bash
npm ci
npm run check
npm run test:native
```

`npm run check` 包含 Node.js 测试和 Swift 构建。原生测试单独执行。改动录制质量时，按[录制数据契约](docs/recording-data-contract.md)与飞书发文件或 YouTube 播放样本比较。

## 维护录制协议

- 保留 `events.jsonl` 中的窗口、鼠标、键盘、拖拽、选择事件和辅助功能树信息。修改结构时同步更新样本、校验和测试。
- 保持旧会话可读，验证按天录制的日期切换、会话编号和归档路径。截图只能作为辅助信息。
- 保持核心引擎独立于具体宿主，技能的解释、生成与安装交给宿主。
- 不提交 `runs/`、`skill-inputs/`、`.tmp*/` 或 `packages/platform-macos/.build/`。新增样本需脱敏，并说明适合公开的理由。

## 提交变更

每次改动都要检查相关中英文文档，在同一次任务中同步更新。提交说明应包含改动范围、受影响的操作或数据协议、验证命令和结果，以及权限、隐私或兼容性影响。发布前参阅[发布检查清单](docs/release-checklist.md)。

原生代码变更后运行 `npm run build:native`、`npm run test:native` 和 `node bin/orr.js --help`。
