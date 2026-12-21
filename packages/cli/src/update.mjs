import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { withCheckoutLock } from "./checkoutLock.mjs";

const run = promisify(execFile);
const fetchTimeoutSeconds = 60;

// A running recorder keeps its original arguments across day changes, even
// for custom output directories and processes started before this upgrade.
export async function recordingInCheckout(root) {
  const prefix = path.join(root, "packages/platform-macos/.build") + path.sep;
  let stdout;
  try {
    ({ stdout } = await run("/bin/ps", ["-axww", "-o", "command="], { maxBuffer: 16 * 1024 * 1024 }));
  } catch {
    throw new Error("无法确认录制进程状态，本次未安装更新。");
  }
  return stdout.split("\n").some(line => line.startsWith(prefix) &&
    /\/orr-platform-macos record(-apps)? --session /.test(line));
}

export async function updateCheckout(root) {
  if (!existsSync(path.join(root, ".git"))) throw new Error("安装目录不是 Git 工作区。");
  // A caller may be inside an unrelated checkout or Git hook.
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
  for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY"]) {
    delete env[key];
  }
  async function git(...args) {
    try {
      const { stdout } = await run("git", args, { cwd: root, env, timeout: args[0] === "fetch" ? fetchTimeoutSeconds * 1000 : 0 });
      return stdout.trim();
    } catch (error) {
      if (error.code === "ENOENT") throw new Error("找不到 Git。");
      if (args[0] === "fetch" && error.killed) {
        throw new Error(`Git 拉取超过 ${fetchTimeoutSeconds} 秒，请检查网络后重试 orr update。`);
      }
      if (args[0] === "merge") {
        const detail = error.stderr?.trim() || "请检查 git status。";
        throw new Error(`Git 快进更新失败。请在 ${root} 检查以下提示后重试 orr update。\n${detail}`);
      }
      if (args[0] === "fetch") throw new Error("拉取失败，请检查网络、远端分支和 Git 访问权限。");
      throw new Error(`Git ${args[0]} 失败，请在安装目录检查 git status。`);
    }
  }

  const branch = await git("branch", "--show-current");
  if (!branch) throw new Error("当前未检出分支，已跳过更新。");
  const ref = "refs/heads/" + branch;
  const info = await git("for-each-ref", "--format=%(upstream:remotename) %(upstream:remoteref) %(upstream)", ref);
  const [remote, source, tracking] = info.split(" ");
  if (!source?.startsWith("refs/heads/") || !tracking?.startsWith("refs/remotes/")) {
    throw new Error("请先为当前分支配置远端跟踪分支。");
  }
  await git("fetch", "--no-tags", "--no-recurse-submodules", "--", remote, `+${source}:${tracking}`);
  const target = await git("rev-parse", "--verify", tracking);
  const head = await git("rev-parse", "HEAD");
  const short = target.slice(0, 8);
  if (head === target) return { status: "current", message: `已经是最新版了（${short}）。` };
  const [ahead, behind] = (await git("rev-list", "--left-right", "--count", head + "..." + target)).split(/\s+/);
  if (behind === "0") return { status: "ahead", message: "本地分支领先远端，无需更新。" };
  if (ahead !== "0") throw new Error("本地与远端分支已分叉，请手动合并。");
  const changed = await git("diff", "--name-only", head, target, "--", "package.json", "package-lock.json", "packages/platform-macos");
  await withCheckoutLock(root, async () => {
    if (await recordingInCheckout(root)) {
      throw new Error(`发现新版本（${short}），正在录制，本次未安装更新。录制结束后请重新运行 orr update。`);
    }
    if (await git("branch", "--show-current") !== branch || await git("rev-parse", "HEAD") !== head) {
      throw new Error("检查期间本地分支发生变化，请重试。");
    }
    // Let Git check for overwrites while applying the fast-forward. Unrelated edits can stay staged or unstaged.
    await git("merge", "--ff-only", "--no-autostash", "--no-overwrite-ignore", target);
  });
  const steps = [];
  if (/^package(-lock)?\.json$/m.test(changed)) steps.push("npm ci");
  if (changed.includes("packages/platform-macos/")) steps.push("npm run build:native");
  const hint = steps.length ? " 请在仓库内执行 " + steps.join(" && ") + "。" : "";
  return { status: "updated", message: `已更新到最新版（${head.slice(0, 8)} → ${short}），下次调用生效。${hint}` };
}
