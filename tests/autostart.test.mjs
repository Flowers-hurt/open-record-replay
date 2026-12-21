import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { autostart } from "../packages/core-engine/src/autostart.mjs";
import { recordingStatus } from "../packages/core-engine/src/store.mjs";

test("login prompt is opt-in, interactive, and removable", async t => {
  const home = await mkdtemp(path.join(tmpdir(), "orr & test-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const options = { home, out: path.join(home, "today's runs") };
  assert.equal((await autostart("status", options)).enabled, false);
  const { plist, prompt, enabled } = await autostart("enable", options);
  assert.equal(enabled, true);
  assert.equal((await stat(prompt)).mode & 0o777, 0o700);
  execFileSync("/usr/bin/plutil", ["-lint", plist]);
  const config = await readFile(plist, "utf8");
  assert.match(config, /Terminal/);
  assert.doesNotMatch(config, /KeepAlive|record start/);
  const script = await readFile(prompt, "utf8");
  assert.ok(script.includes('录制') && script.includes('record stop --out'));
  assert.match(script, /\[ "\$answer" = YES \] \|\| exit 0[\s\S]*record continuous --out/);
  execFileSync("/bin/sh", ["-n", prompt]);
  assert.equal(execFileSync(prompt, [], { input: "YES\n" }).length, 0);
  assert.deepEqual(await recordingStatus(options.out), { recording: false, sessions: [] });
  await autostart("disable", options);
  assert.equal((await autostart("disable", options)).enabled, false);
  for (const file of [plist, prompt]) await assert.rejects(stat(file), { code: "ENOENT" });
});

test("an unrelated PID does not count as an active recorder", async t => {
  const out = await mkdtemp(path.join(tmpdir(), "orr-status-"));
  t.after(() => rm(out, { recursive: true, force: true }));
  const { createSession, writeJson } = await import("../packages/core-engine/src/store.mjs");
  const session = await createSession({ out, recorder: false, daily: true });
  session.recorder = { pid: process.pid };
  await writeJson(path.join(path.dirname(session.eventsPath), "orr_session.json"), session);
  assert.equal((await recordingStatus(out)).recording, false);
});
