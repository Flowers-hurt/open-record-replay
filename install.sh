#!/bin/sh
set -eu

fail() {
  printf '安装未完成：%s\n' "$1" >&2
  exit 1
}

# Resolve relative paths from the checkout even when called from elsewhere.
CDPATH='' cd -P "$(dirname "$0")"
[ -f package-lock.json ] && [ -f bin/orr.js ] || fail '请在完整的项目副本中运行 install.sh。'

printf '%s\n' '[1/5] 检查 macOS、Node.js 和 Swift'
[ "$(uname -s)" = Darwin ] || fail '需要 macOS 14 或更高版本。'
version=$(sw_vers -productVersion)
[ "${version%%.*}" -ge 14 ] || fail '需要 macOS 14 或更高版本。'
command -v node >/dev/null && command -v npm >/dev/null || fail '请先安装 Node.js 18+ 和 npm。'
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 18 ? 0 : 1)' || fail '请升级到 Node.js 18 或更高版本。'
swift_version=$(swift --version 2>&1) || fail '请安装 Xcode 或运行 xcode-select --install。'
printf '%s\n' "$swift_version" | awk '/Swift version/ {
  sub(/.*Swift version /, ""); split($1,v,"[.]")
  ok = v[1]+0 > 5 || (v[1]+0 == 5 && v[2]+0 >= 10)
} END { exit !ok }' || fail '请升级到 Swift 5.10 或更高版本。'

# Share the CLI's checkout lock so recording cannot start during a rebuild.
exec 9<.
/usr/bin/lockf -t 0 9 || fail '项目正忙，请稍后重试。'
if [ -d packages/platform-macos/.build ]; then
  node --input-type=module <<'JS'
import { recordingInCheckout } from "./packages/cli/src/update.mjs";
if (await recordingInCheckout(process.cwd())) {
  console.error("正在录制，请等录制结束后再运行 sh install.sh。");
  process.exitCode = 1;
}
JS
fi

printf '%s\n' '[2/5] 安装项目依赖'
npm ci --no-audit --no-fund
printf '%s\n' '[3/5] 编译 macOS 录制器'
npm run build:native
[ -x packages/platform-macos/.build/debug/orr-platform-macos ] || fail '未找到编译后的录制器。'

printf '%s\n' '[4/5] 启用全局 orr 命令'
npm run global:enable
printf '%s\n' '[5/5] 验证全局命令'
hash -r
cli=$(command -v orr || true)
if [ -z "$cli" ] || ! node -e 'const { realpathSync } = require("node:fs");
  process.exit(realpathSync(process.argv[1]) === realpathSync("bin/orr.js") ? 0 : 1)' "$cli"; then
  fail '请将 npm 全局 bin 目录放到 PATH 最前面，再运行 sh install.sh。可先执行 export PATH="$(npm prefix -g)/bin:$PATH"'
fi
"$cli" --help >/dev/null
printf '%s\n' 'Open Record/Replay 安装完成。' '查看命令：orr --help' '首次录制完整操作前，请运行 orr permissions request 并按系统提示授权。'
