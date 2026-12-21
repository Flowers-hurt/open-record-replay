import test from "node:test";
import assert from "node:assert/strict";
import { realpath, mkdtemp, rm, readFile, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createSession, getSession, listSessions, localDay, localTime, stopSession, writeJson } from "../packages/core-engine/src/store.mjs";
import { prepareSkillEvidencePackage } from "../packages/core-engine/src/skillPackage.mjs";

test("daily sessions coexist with legacy sessions, can be filtered, stopped and packaged", async t => {
  const out = await mkdtemp(path.join(tmpdir(), "orr-daily-"));
  t.after(() => rm(out, { recursive: true, force: true }));
  const legacy = await createSession({ out, recorder: false });
  const start = () => createSession({ out, daily: true, recorder: false });
  const first = await start();
  await stopSession({ out, sessionId: legacy.id });
  const ended = await stopSession({ out, sessionId: first.id });
  const second = await start();
  const day = localDay(new Date(first.startedAt));
  assert.equal(localDay(new Date(2026, 0, 2, 23, 59)), "2026-01-02");
  assert.equal(first.artifacts.events_path, path.join(out, "sessions", day, localTime(new Date(first.startedAt)) + "_" + first.id, "events.jsonl"));
  assert.equal(first.series_id, first.id);
  assert.notEqual(first.id, second.id);
  assert.equal((await listSessions(out)).length, 3);
  assert.equal((await listSessions(out, day)).length, 2);
  assert.deepEqual(await listSessions(out, "2001-01-01"), []);
  await assert.rejects(listSessions(out, "../"), /YYYY-MM-DD/);
  assert.equal((await getSession(legacy.id, out)).id, legacy.id);
  assert.equal((await getSession("latest", out)).id, second.id);
  assert.equal(ended.status, "completed");
  const pkg = await prepareSkillEvidencePackage({ sessionId: first.id, runs: out, out: path.join(out, "pkg") });
  assert.match(await readFile(pkg.files.events_jsonl, "utf8"), /session.ended/);
  // Simulate the next segment created by the Swift recorder.
  second.series_id = first.id;
  await writeJson(path.join(path.dirname(second.eventsPath), "orr_session.json"), second);
  const final = await stopSession({ out, sessionId: first.id });
  assert.equal(final.id, second.id);
  assert.equal(final.status, "completed");
});

test("local time sorts by name and old daily folders remain readable alongside new ones", async t => {
  assert.equal(localTime(new Date(2026, 0, 1, 9, 5, 7)), "09-05-07");
  assert.equal(localTime(new Date(2026, 0, 1, 23, 59, 58)), "23-59-58");
  const out = await mkdtemp(path.join(tmpdir(), "orr-mixed-"));
  t.after(() => rm(out, { recursive: true, force: true }));
  const start = () => createSession({ out, daily: true, recorder: false });
  const old = await start();
  const legacyDir = path.join(out, "sessions", old.day, old.id);
  await rename(path.dirname(old.eventsPath), legacyDir);
  assert.equal((await getSession(old.id, out)).eventsPath, path.join(legacyDir, "events.jsonl"));
  await stopSession({ out, sessionId: old.id });
  const current = await start();
  assert.equal((await getSession(current.id, out)).id, current.id);
  assert.deepEqual((await listSessions(out)).map(s => s.id), [current.id, old.id]);
  const pkg = await prepareSkillEvidencePackage({ sessionId: old.id, runs: out, out: path.join(out, "pkg") });
  assert.match(await readFile(pkg.files.events_jsonl, "utf8"), /session.ended/);
});

test("continuous is opt-in and normal start retains the original layout", async t => {
  const { execFileSync } = await import("node:child_process");
  const home = await mkdtemp(path.join(await realpath(tmpdir()), "orr-continuous-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const cli = (...args) => JSON.parse(execFileSync(process.execPath, [path.resolve("bin/orr.js"), ...args],
    { cwd: home, env: { ...process.env, HOME: home } }));
  const normal = cli("record", "start", "--no-recorder").session;
  assert.equal(normal.eventsPath, path.join(home, "runs/sessions", normal.id, "events.jsonl"));
  cli("record", "stop", normal.id);
  const active = cli("record", "continuous", "--no-recorder", "--name", "activity", "--out", "my runs").session;
  assert.equal(active.series_id, active.id);
  assert.equal(active.day, localDay(new Date(active.startedAt)));
  assert.equal(active.name, "activity");
  assert.equal(active.eventsPath, path.join(home, "my runs/sessions", active.day, localTime(new Date(active.startedAt)) + "_" + active.id, "events.jsonl"));
  assert.equal(cli("record", "stop", "--out", "my runs").session.status, "completed");
  assert.equal(cli("autostart", "status").enabled, false);
});
