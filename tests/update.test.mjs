import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { once } from "node:events";
import { withCheckoutLock } from "../packages/cli/src/checkoutLock.mjs";
import { tmpdir } from "node:os";
import path from "node:path";

test("only explicit update fetches and fast-forwards the linked checkout, protecting local work", async t => {
  const home = await mkdtemp(path.join(await realpath(tmpdir()), "orr update-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const env = { ...process.env, HOME: home, GIT_CONFIG_NOSYSTEM: "1" };
  const upstream = path.join(home, "source");
  const repo = path.join(home, "checkout");
  const git = (cwd, ...args) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.org", ...args],
    { cwd, env, encoding: "utf8" }).trim();
  await mkdir(upstream);
  git(upstream, "init", "-q", "-b", "main");
  await mkdir(path.join(upstream, "bin"));
  for (const file of ["package.json", "package-lock.json", "bin/orr.js"]) await copyFile(file, path.join(upstream, file));
  const commit = async (dir, text) => {
    await writeFile(path.join(dir, "sample"), text);
    git(dir, "add", ".");
    git(dir, "commit", "-qm", text);
  };
  await commit(upstream, "first");
  git(home, "clone", "-q", upstream, repo);
  const build = path.join(repo, "packages/platform-macos/.build/debug");
  await mkdir(build, { recursive: true });
  for (const name of ["cli", "core-engine", "privacy", "schema"]) {
    await symlink(path.resolve("packages", name), path.join(repo, "packages", name));
  }
  const command = path.join(home, "orr");
  await symlink(path.join(repo, "bin/orr.js"), command);
  const cli = (args, extra = {}) => spawnSync(command, args, { cwd: upstream, env: { ...env, ...extra }, encoding: "utf8" });
  const status = ["record", "status"];
  await commit(upstream, "next");
  for (const args of [status, ["--help"], ["session", "list"], ["autostart", "status"]]) {
    // Git writes trace output to this file even if the CLI suppresses stderr.
    const trace = path.join(home, "git.trace");
    const result = cli(args, { GIT_TRACE: trace });
    assert.equal(result.status, 0);
    assert.equal(result.stderr, "");
    await assert.rejects(readFile(trace), { code: "ENOENT" });
  }
  const file = path.join(repo, "sample");
  assert.equal(await readFile(file, "utf8"), "first");
  assert.equal(git(repo, "rev-parse", "origin/main"), git(repo, "rev-parse", "HEAD"));
  // Reproduce local npm edits while upstream changes only an unrelated file.
  for (const name of ["package.json", "package-lock.json"]) {
    const local = path.join(repo, name);
    await writeFile(local, (await readFile(local, "utf8")) + "\n");
  }
  git(repo, "add", "package-lock.json");
  const staged = git(repo, "diff", "--cached");
  const unstaged = git(repo, "diff");
  assert.match(staged, /package-lock.json/);
  assert.match(unstaged, /package.json/);
  await withCheckoutLock(repo, async () => {
    assert.match(cli(["update"]).stderr, /稍后重试/);
    await assert.rejects(withCheckoutLock(repo, async () => {}), /稍后重试/);
    assert.equal(cli(status).status, 0);
  });

  // A FIFO keeps cat alive with the same command layout as the recorder.
  // Neither the real recorder nor any user session is touched.
  const recorder = path.join(build, "orr-platform-macos");
  await symlink("/bin/cat", recorder);
  for (const mode of ["record", "record-apps"]) {
    execFileSync("/usr/bin/mkfifo", [path.join(home, mode)]);
    const child = spawn(recorder, [mode, "--session", path.join(home, "custom output/first/orr_session.json")],
      { cwd: home, stdio: "ignore" });
    await once(child, "spawn");
    try {
      const busy = cli(["update"]);
      assert.equal(busy.status, 1, busy.stdout);
      assert.match(busy.stderr, /正在录制/);
      assert.equal(await readFile(file, "utf8"), "first");
      assert.equal(child.exitCode, null);
    } finally {
      const closed = once(child, "close");
      child.kill();
      await closed;
    }
  }

  const updated = cli(["update"]);
  assert.equal(updated.status, 0);
  assert.match(updated.stdout, /已更新到最新版/);
  assert.equal(git(repo, "diff", "--cached"), staged);
  assert.equal(git(repo, "diff"), unstaged);
  assert.equal(git(repo, "stash", "list"), "");
  assert.equal(await readFile(file, "utf8"), "next");
  assert.match(cli(["update"]).stdout, /已经是最新版/);
  const previous = git(repo, "rev-parse", "HEAD");
  await writeFile(path.join(upstream, "new-file"), "remote");
  await commit(upstream, "third");
  const untracked = path.join(repo, "new-file");
  await writeFile(untracked, "local");
  const blocked = cli(["update"]);
  assert.equal(blocked.status, 1);
  assert.match(blocked.stderr, /new-file/);
  assert.equal(await readFile(untracked, "utf8"), "local");
  assert.equal(git(repo, "rev-parse", "HEAD"), previous);
  await rm(untracked);
  await writeFile(file, "mine");
  const dirty = cli(["update"]);
  assert.equal(dirty.status, 1);
  assert.match(dirty.stderr, /sample/);
  assert.equal(git(repo, "rev-parse", "HEAD"), previous);
  assert.equal(git(repo, "diff", "--cached"), staged);
  assert.equal(await readFile(file, "utf8"), "mine");
  git(repo, "add", "sample");
  git(repo, "commit", "-qm", "local");
  assert.match(cli(["update"]).stderr, /分叉/);
  git(repo, "remote", "set-url", "origin", path.join(home, "missing"));
  const offline = cli(status);
  assert.equal(offline.status, 0);
  assert.equal(offline.stderr, "");
  const failed = cli(["update"]);
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /拉取失败/);
  assert.equal(JSON.parse(offline.stdout).recording, false);
});
