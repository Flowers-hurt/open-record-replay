import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

test("only explicit update fetches and fast-forwards the linked checkout, protecting local work", async t => {
  const home = await mkdtemp(path.join(tmpdir(), "orr update-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const env = { ...process.env, HOME: home, GIT_CONFIG_NOSYSTEM: "1" };
  const upstream = path.join(home, "source");
  const repo = path.join(home, "checkout");
  const git = (cwd, ...args) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.org", ...args],
    { cwd, env, encoding: "utf8" }).trim();
  await mkdir(upstream);
  git(upstream, "init", "-q", "-b", "main");
  await mkdir(path.join(upstream, "bin"));
  for (const file of ["package.json", "bin/orr.js"]) await copyFile(file, path.join(upstream, file));
  const commit = async (dir, text) => {
    await writeFile(path.join(dir, "sample"), text);
    git(dir, "add", ".");
    git(dir, "commit", "-qm", text);
  };
  await commit(upstream, "first");
  git(home, "clone", "-q", upstream, repo);
  await symlink(path.resolve("packages"), path.join(repo, "packages"));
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
  const updated = cli(["update"]);
  assert.equal(updated.status, 0);
  assert.match(updated.stdout, /已更新到最新版/);
  assert.equal(await readFile(file, "utf8"), "next");
  assert.match(cli(["update"]).stdout, /已经是最新版/);
  await commit(upstream, "third");
  await writeFile(file, "mine");
  const dirty = cli(["update"]);
  assert.equal(dirty.status, 1);
  assert.match(dirty.stderr, /未提交/);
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
