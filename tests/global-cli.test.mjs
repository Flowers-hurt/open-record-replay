import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

test("linked orr shares repository defaults and respects explicit relative paths", async t => {
  const root = await mkdtemp(path.join(await realpath(tmpdir()), "orr global-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const repo = path.join(root, "repo");
  const other = path.join(root, "other");
  await mkdir(other);
  await mkdir(path.join(repo, "bin"), { recursive: true });
  for (const file of ["package.json", "bin/orr.js"]) await copyFile(file, path.join(repo, file));
  await symlink(path.resolve("packages"), path.join(repo, "packages"));
  const orr = path.join(root, "orr");
  await symlink(path.join(repo, "bin/orr.js"), orr);
  const cli = (cwd, ...args) => JSON.parse(execFileSync(orr, args, { cwd, env: { ...process.env, ORR_NO_UPDATE: "1" } }));
  const { session } = cli(root, "record", "start", "--no-recorder");
  assert.equal(session.eventsPath, path.join(repo, "runs/sessions", session.id, "events.jsonl"));
  assert.equal(cli(other, "record", "stop").session.id, session.id);
  const pkg = cli(other, "skill", "prepare");
  assert.equal(pkg.files.events_jsonl, path.join(repo, "skill-inputs", session.id, "events.jsonl"));
  const custom = cli(other, "record", "start", "--no-recorder", "--out", "my runs").session;
  assert.equal(custom.eventsPath, path.join(other, "my runs/sessions", custom.id, "events.jsonl"));
});
