import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

export async function updateCheckout(root) {
  if (!existsSync(path.join(root, ".git"))) throw new Error("安装目录不是 Git 工作区。");
  // A caller may be inside an unrelated checkout or Git hook.
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
  for (const key of ["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY"]) {
    delete env[key];
  }
  async function git(...args) {
    try {
      const { stdout } = await run("git", args, { cwd: root, env, timeout: args[0] === "fetch" ? 15000 : 0 });
      return stdout.trim();
    } catch (error) {
      if (error.code === "ENOENT") throw new Error("找不到 Git。");
      if (error.killed) throw new Error("Git 更新检查超时。");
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
  if (await git("status", "--porcelain", "--untracked-files=no")) {
    throw new Error("发现新版本，但本地有未提交的改动。请处理后运行 orr update。");
  }
  const changed = await git("diff", "--name-only", head, target, "--", "package.json", "package-lock.json", "packages/platform-macos");
  if (await git("branch", "--show-current") !== branch || await git("rev-parse", "HEAD") !== head) {
    throw new Error("检查期间本地分支发生变化，请重试。");
  }
  await git("merge", "--ff-only", "--no-autostash", "--no-overwrite-ignore", target);
  const steps = [];
  if (/^package(-lock)?\.json$/m.test(changed)) steps.push("npm ci");
  if (changed.includes("packages/platform-macos/")) steps.push("npm run build:native");
  const hint = steps.length ? " 请在仓库内执行 " + steps.join(" && ") + "。" : "";
  return { status: "updated", message: `已更新到最新版（${head.slice(0, 8)} → ${short}），下次调用生效。${hint}` };
}
