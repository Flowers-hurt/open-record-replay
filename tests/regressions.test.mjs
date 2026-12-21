import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { waitForReady } from "../packages/core-engine/src/nativeRecorder.mjs";
import { main } from "../packages/cli/src/index.mjs";
import { createSession, getSession, listSessions, stopSession, readEvents, matchesRecorderCommand } from "../packages/core-engine/src/store.mjs";
import { prepareSkillEvidencePackage } from "../packages/core-engine/src/skillPackage.mjs";

test("CLI rejects missing, repeated and misplaced options before side effects", async () => {
  for (const args of [
    "session list --date", "session list --date --out runs",
    "session list --date 2026-02-29", "session list --date 2026-04-31",
    "record start --out x --out y", "record start --skip-permission-check",
    "record start --no-recorderr", "autostart disable --out test",
    "record stop a b", "session inspect ../invalid"
  ]) await assert.rejects(main(args.split(" ")), /Missing|Expected|Duplicate|Unknown|Unexpected|Invalid/);
  assert.deepEqual(await listSessions("missing", "2024-02-29"), []);
});

test("sample lookup works outside the repository", () => {
  const result = execFileSync(process.execPath, [path.resolve("bin/orr.js"), "quality", "sources"], { cwd: tmpdir() });
  assert.equal(JSON.parse(result).sources.length, 2);
});

test("archive moves preserve local event paths and unfinished sessions cannot be packaged", async t => {
  const root = await mkdtemp(path.join(tmpdir(), "orr-move-"));
  t.after(() => rm(root, { force: true, recursive: true }));
  const out = path.join(root, "old");
  const runs = path.join(root, "new");
  const session = await createSession({ out, recorder: false, daily: true });
  await rename(out, runs);
  const moved = await getSession(session.id, runs);
  assert.equal(moved.eventsPath, session.eventsPath.replace(out, runs));
  await assert.rejects(prepareSkillEvidencePackage({ runs, out: root }), /completed/);
  await stopSession({ out: runs });
  const pkg = await prepareSkillEvidencePackage({ runs, out: root });
  assert.equal(path.resolve(pkg.package_dir, pkg.session.eventsPath), pkg.files.events_jsonl);
  assert.equal(Object.keys(pkg.session).length, 5);
  await assert.rejects(prepareSkillEvidencePackage({ runs, out: path.dirname(path.dirname(moved.eventsPath)) }), /overlaps/);
});

test("CLI waits for native readiness and handles failed or late starts", async () => {
  const run = code => spawn(process.execPath, ["-e", code]);
  await waitForReady(run('process.stdout.write("rea"); setTimeout(()=>console.log("dy"), 5)'));
  await assert.rejects(waitForReady(run("process.exit(1)")), /before startup/);
  await assert.rejects(waitForReady(spawn("/missing-orr-binary")), /ENOENT/);
  await assert.rejects(waitForReady(run("setInterval(()=>{}, 1000)"), 50), /timed out/);
});

test("PID matching checks the entire recorder argument list, including paths with spaces", () => {
  const dir = "/test runs/sessions/abc";
  const events = dir + "/events.jsonl";
  const cmd = `/bin/orr-platform-macos record --session ${dir}/orr_session.json --events ${events} --manifest ${dir}/recording_manifest.json`;
  assert.equal(matchesRecorderCommand(cmd + "\n", events), true);
  const apps = cmd.replace(" record --session ", " record-apps --session ");
  assert.equal(matchesRecorderCommand(apps, events, true), true);
  assert.equal(matchesRecorderCommand(apps, events), false);
  assert.equal(matchesRecorderCommand(cmd, events, true), false);
  assert.equal(matchesRecorderCommand(cmd + " other", events), false);
  assert.equal(matchesRecorderCommand(cmd, "/other/events.jsonl"), false);
});

test("malformed event errors locate the line without leaking its contents", async t => {
  const dir = await mkdtemp(path.join(tmpdir(), "orr-events-"));
  t.after(() => rm(dir, { force: true, recursive: true }));
  const file = path.join(dir, "events.jsonl");
  await writeFile(file, '{"kind":"session.started"}\n\n{"private":"secret"}');
  await assert.rejects(readEvents(file), { message: "Invalid event at " + file + ":3" });
});

test("corrupt history does not block a later session from stopping", async t => {
  const out = await mkdtemp(path.join(tmpdir(), "orr-broken-"));
  t.after(() => rm(out, { force: true, recursive: true }));
  const old = await createSession({ out, recorder: false });
  await writeFile(path.join(path.dirname(old.eventsPath), "orr_session.json"), "{");
  const active = await createSession({ out, recorder: false });
  assert.equal((await stopSession({ out })).id, active.id);
});

test("screen permission requests are separate from recorder startup", async () => {
  await assert.rejects(main(["record", "start", "--screen"]), /Unknown option/);
  await assert.rejects(main(["permissions", "request", "--screen", "--screen"]), /Duplicate/);
});
