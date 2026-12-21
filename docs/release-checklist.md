# 发布检查清单

[中文首页](../README.md) · [English](en/release-checklist.md)

## 仓库与构建

- [ ] 确认已提交锁文件，样本已脱敏，未提交依赖、构建目录、临时文件、录制、证据包或个人配置。
- [ ] 执行 `npm ci`、`npm run check` 和 `npm run test:native`。确认 Node.js 测试、原生编译和跨天测试通过。
- [ ] 按 [AGENTS.md](../AGENTS.md) 核对中英文文档和 CLI 帮助，检查链接与示例。

- [ ] 使用临时 npm 全局目录运行两次 `sh install.sh`，验证首次安装、重复安装和跨目录调用 `orr --help`。

## 在测试用 Mac 上验证

使用专门的演示数据，先确认用户同意录制。

```bash
node bin/orr.js permissions check
node bin/orr.js record start --daily --name release-smoke --out .tmp-release
node bin/orr.js record status --out .tmp-release
# 演示窗口切换、点击、输入和选择操作后再停止
node bin/orr.js record stop latest --out .tmp-release
node bin/orr.js session validate-recording latest --out .tmp-release
node bin/orr.js skill prepare latest --runs .tmp-release --out .tmp-release/packages
```

- [ ] 核对 `record status` 在启动后返回 `recording: true`、停止后返回 `recording: false`。检查日期目录、本地时间前缀、旧版 UUID 目录兼容性、会话边界、校验结果和证据包内容。
- [ ] 验证旧目录仍可读取。检查跨天分段、休眠唤醒及同日多次录制。
- [ ] 在独立测试账户中验证登录提示的启用、跳过、确认和关闭。结束测试后停止录制并恢复原配置。

## 发布说明

写明当前为 macOS 原生录制器和命令行工具，需辅助功能与输入监控权限。说明原始事件可能含敏感内容，部分 Electron 或网页控件的识别精度有限。技能生成与执行依赖宿主，项目未提供独立的确定性回放引擎。

原生代码变更后运行 `npm run build:native`、`npm run test:native` 和 `node bin/orr.js --help`。

- [ ] 在测试账户中验证 `autostart enable --apps-only` 免确认启动、录制状态查询、仅记录应用切换、跨天、停止、切换模式和移除配置。
