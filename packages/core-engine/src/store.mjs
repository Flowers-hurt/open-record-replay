import { appendFile, mkdir, readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { launchRecorder, nativePermissions, resolveBinary } from "./nativeRecorder.mjs";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export function resolveRunRoot(out = "runs") {
  return path.resolve(process.cwd(), out);
}

export function sessionDir(runRoot, sessionId) {
  return path.join(runRoot, "sessions", sessionId);
}

export function sessionMetadataPath(dir) {
  return path.join(dir, "session.json");
}

export function sessionStatePath(dir) {
  return path.join(dir, "orr_session.json");
}

export async function ensureDir(dir) {
  await mkdir(dir, { recursive: true, mode: 0o700 });
}

export async function writeJson(file, value) {
  await ensureDir(path.dirname(file));
  const tmp = file + "." + randomUUID();
  await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, { flag: "wx", mode: 0o600 });
  await rename(tmp, file);
}

export async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

export async function appendEvent(eventsPath, event) {
  await ensureDir(path.dirname(eventsPath));
  await appendFile(eventsPath, `${JSON.stringify(event)}\n`, "utf8");
}

export async function readEvents(eventsPath) {
  const raw = await readFile(eventsPath, "utf8");
  const events = [];
  for (const [index, line] of raw.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    try {
      const event = JSON.parse(line);
      if (typeof event?.kind !== "string") throw new Error("Missing event kind");
      events.push(event);
    } catch {
      throw new Error(`Invalid event at ${eventsPath}:${index + 1}`);
    }
  }
  return events;
}

export async function createSession({
  name = "screen-activity",
  out = "runs",
  recorder = true,
  daily = false,
  appsOnly = false,
  requestPermissions = false
} = {}) {
  if (recorder && (await recordingStatus(out)).recording) {
    throw new Error("A recorder is already running in this output directory. Run orr record status.");
  }
  let binary;
  if (recorder && appsOnly) {
    binary = await resolveBinary();
  } else if (recorder) {
    const permissions = await nativePermissions({ request: requestPermissions });
    binary = permissions.executable;
    if (!permissions.recorderReady) throw new RecorderPermissionError(permissions);
  }

  const runRoot = resolveRunRoot(out);
  const id = randomUUID().toUpperCase();
  const start = new Date();
  const day = daily ? localDay(start) : null;
  const dir = day ? path.join(runRoot, "sessions", day, localTime(start) + "_" + id) : sessionDir(runRoot, id);
  const eventsPath = path.join(dir, "events.jsonl");
  const recordingManifestPath = path.join(dir, "recording_manifest.json");
  const startedAt = start.toISOString();
  const metadata = {
    endedAt: null,
    endReason: null,
    eventsPath,
    id,
    startedAt
  };
  const session = {
    schema_version: 1,
    kind: "session",
    ...(appsOnly && { capture_mode: "apps_only" }),
    ...(daily && { day, series_id: id, initial_events_path: eventsPath }),
    id,
    startedAt,
    endedAt: null,
    endReason: null,
    eventsPath,
    name,
    status: "recording",
    started_at: startedAt,
    ended_at: null,
    end_reason: null,
    platform: {
      os: "macos",
      arch: process.arch
    },
    demo: null,
    artifacts: {
      events_path: eventsPath,
      recording_manifest_path: recordingManifestPath
    },
    recorder: null
  };
  await writeJson(sessionMetadataPath(dir), metadata);
  await writeJson(sessionStatePath(dir), session);
  await appendEvent(eventsPath, {
    id: 1,
    kind: "session.started",
    timestamp: startedAt
  });
  if (!recorder) return session;

  try {
    await launchRecorder(binary, sessionStatePath(dir), eventsPath, recordingManifestPath, appsOnly);
    return await readJson(sessionStatePath(dir));
  } catch (error) {
    const state = await readJson(sessionStatePath(dir));
    if (state.status === "recording") {
      const endedAt = new Date().toISOString();
      const endReason = "startup_failed";
      await writeJson(sessionMetadataPath(dir), { ...metadata, endedAt, endReason });
      await writeJson(sessionStatePath(dir), { ...state, status: "failed", endedAt, endReason,
        ended_at: endedAt, end_reason: endReason });
    }
    throw new Error(state.endReason ?? error.message, { cause: error });
  }
}

export class RecorderPermissionError extends Error {
  constructor(permissions) {
    super([
      "Native macOS recorder permissions are not ready.",
      `Missing: ${permissions.missing?.length ? permissions.missing.join(", ") : "unknown"}.`,
      "Run `node bin/orr.js permissions request` and enable the requested macOS permissions, then retry recording."
    ].join("\n"));
    this.name = "RecorderPermissionError";
    this.permissions = permissions;
  }
}

export { nativePermissions as checkNativeMacOSPermissions };

export function matchesRecorderCommand(command, events, appsOnly = false) {
  const dir = path.dirname(events);
  const suffix = "/orr-platform-macos " + (appsOnly ? "record-apps" : "record") + " --session " + sessionStatePath(dir)
    + " --events " + events + " --manifest " + path.join(dir, "recording_manifest.json");
  return command.trimEnd().endsWith(suffix);
}

// A PID in an old session may have been reused after a reboot. Match
// the original session path even when the recorder has since rotated.
async function isRecorder(session, out) {
  const pid = session.recorder?.pid;
  if (!Number.isSafeInteger(pid) || pid <= 1 || pid === process.pid) return false;
  const first = !session.initial_events_path && session.series_id && session.series_id !== session.id
    ? await getSession(session.series_id, out).catch(() => null) : session;
  const events = session.initial_events_path ?? first?.artifacts?.events_path;
  if (!events) return false;
  try {
    const { stdout } = await execFileAsync("/bin/ps", ["-ww", "-p", String(pid), "-o", "command="]);
    return matchesRecorderCommand(stdout, events, session.capture_mode === "apps_only");
  } catch (error) {
    if (error.code === 1) return false;
    throw error;
  }
}

export async function recordingStatus(out = "runs") {
  const sessions = [];
  for (const session of await listSessions(out)) {
    if (session.status === "recording" && await isRecorder(session, out)) {
      sessions.push({ id: session.id, pid: session.recorder.pid, events_path: session.artifacts.events_path });
    }
  }
  return { recording: sessions.length > 0, sessions };
}

export async function stopSession({ sessionId = "latest", out = "runs" } = {}) {
  if (sessionId === "latest") {
    sessionId = (await recordingStatus(out)).sessions[0]?.id ?? sessionId;
  }
  let session = await getSession(sessionId, out);
  // The ID printed at start remains a stop handle across midnight.
  if (session.series_id && session.status !== "recording") {
    const active = (await listSessions(out)).find(item =>
      item.series_id === session.series_id && item.status === "recording");
    if (active) session = active;
  }
  if (session.status !== "recording") return session;
  const dir = path.dirname(session.artifacts.events_path);
  if (session.recorder?.pid) {
    if (!await isRecorder(session, out)) {
      throw new Error("No matching recorder process. No signal sent or session files changed.");
    }
    try {
      process.kill(session.recorder.pid, "SIGTERM");
    } catch {
      // The recorder may already have exited. The session can still be closed.
    }
    await waitForProcessExit(session.recorder.pid, 15000);
    // The native signal handler finalizes the files.
    const final = await getSession(session.id, out);
    if (final.status !== "recording") {
      if (final.endReason === "day_changed") {
        const latest = (await listSessions(out)).find(item => item.series_id === final.series_id);
        return latest ?? final;
      }
      return final;
    }
  }
  const events = await readEvents(session.artifacts.events_path);
  const existingEndedEvent = [...events].reverse().find((event) => event.kind === "session.ended");
  const latestState = existsSync(sessionStatePath(dir)) ? await readJson(sessionStatePath(dir)) : session;
  const endedAt = existingEndedEvent?.timestamp ?? new Date().toISOString();
  const endReason = latestState.endReason ?? latestState.end_reason ?? "recording_controls_stopped";
  const status = latestState.status === "cancelled" ? "cancelled" : "completed";
  const updated = {
    ...latestState,
    status,
    ended_at: endedAt,
    endedAt,
    end_reason: endReason,
    endReason,
    recorder: latestState.recorder ? { ...latestState.recorder, stopped_at: latestState.recorder.stopped_at ?? endedAt } : null
  };
  let finalEventCount = events.length;
  if (!existingEndedEvent) {
    await appendEvent(session.artifacts.events_path, {
      id: events.length + 1,
      kind: "session.ended",
      timestamp: endedAt
    });
    finalEventCount += 1;
  }
  await finalizeRecordingManifest(session, endedAt, finalEventCount);
  await writeJson(sessionMetadataPath(dir), {
    endedAt,
    endReason,
    eventsPath: session.artifacts.events_path,
    id: session.id,
    startedAt: session.startedAt ?? session.started_at
  });
  await writeJson(sessionStatePath(dir), updated);
  return updated;
}

async function finalizeRecordingManifest(session, endedAt, finalEventCount) {
  const manifestPath = session.artifacts?.recording_manifest_path;
  if (!manifestPath || !existsSync(manifestPath)) return;
  const manifest = await readJson(manifestPath);
  await writeJson(manifestPath, {
    ...manifest,
    event_count: finalEventCount,
    ended_at: endedAt,
    includes_session_ended: true
  });
}

async function waitForProcessExit(pid, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      process.kill(pid, 0);
      await new Promise((resolve) => setTimeout(resolve, 250));
    } catch {
      return;
    }
  }
  throw new Error(`Recorder ${pid} is still running after ${timeoutMs} ms`);
}

const dayPattern = /^\d{4}-\d{2}-\d{2}$/;

export function localDay(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, "0")).join("-");
}

export function localTime(date) {
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map(part => String(part).padStart(2, "0")).join("-");
}

// Only daily folders have a time prefix. Keep legacy names and IDs intact.
const timedSession = /^(?:[01]\d|2[0-3])-[0-5]\d-[0-5]\d_([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i;

function sessionIdFromDir(dir) {
  const name = path.basename(dir);
  if (!dayPattern.test(path.basename(path.dirname(dir)))) return name;
  return timedSession.exec(name)?.[1] ?? name;
}

async function sessionDirectories(root, day) {
  if (day !== undefined) {
    const date = new Date(day + "T00:00:00Z");
    if (!dayPattern.test(day) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
      throw new Error("Expected --date YYYY-MM-DD with a valid calendar date");
    }
  }
  const dirs = [];
  if (!existsSync(root)) return dirs;
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(root, entry.name);
    if (dayPattern.test(entry.name)) {
      if (day !== undefined && entry.name !== day) continue;
      for (const child of await readdir(dir, { withFileTypes: true })) {
        if (child.isDirectory()) dirs.push(path.join(dir, child.name));
      }
    } else if (day === undefined) dirs.push(dir);
  }
  return dirs;
}

export async function listSessions(out = "runs", day) {
  const root = path.join(resolveRunRoot(out), "sessions");
  const sessions = [];
  for (const dir of await sessionDirectories(root, day)) {
    const file = existsSync(sessionStatePath(dir)) ? sessionStatePath(dir) : sessionMetadataPath(dir);
    if (!existsSync(file)) continue;
    try {
      const metadata = await stat(file);
      sessions.push({ ...normalizeSession(await readJson(file), dir), metadata_mtime_ms: metadata.mtimeMs });
    } catch (error) {
      if (!(error instanceof SyntaxError || error.code === "INVALID_SESSION" || error.code === "ENOENT")) throw error;
      console.warn("Skipped unreadable session metadata: " + file);
    }
  }
  return sessions.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)
    || Number(b.status === "recording") - Number(a.status === "recording")
    || b.metadata_mtime_ms - a.metadata_mtime_ms);
}

export async function getSession(sessionId = "latest", out = "runs") {
  if (sessionId === "latest") {
    const sessions = await listSessions(out);
    if (!sessions.length) throw new Error("No sessions found.");
    return sessions[0];
  }
  const root = path.join(resolveRunRoot(out), "sessions");
  if (!sessionId || path.basename(sessionId) !== sessionId || [".", ".."].includes(sessionId)) {
    throw new Error("Invalid session ID");
  }
  let dir = path.join(root, sessionId);
  if (!existsSync(dir)) {
    dir = (await sessionDirectories(root)).find(candidate => sessionIdFromDir(candidate) === sessionId);
    if (!dir) throw new Error(`Session not found: ${sessionId}`);
  }
  const file = existsSync(sessionStatePath(dir)) ? sessionStatePath(dir) : sessionMetadataPath(dir);
  if (!existsSync(file)) throw new Error(`Session not found: ${sessionId}`);
  return normalizeSession(await readJson(file), dir);
}

function normalizeSession(session, dir) {
  if (session?.id !== sessionIdFromDir(dir) || (session.artifacts && typeof session.artifacts !== "object")) {
    throw Object.assign(new Error("Invalid session metadata in " + dir), { code: "INVALID_SESSION" });
  }
  // A copied archive can still contain absolute paths from its original machine.
  session.eventsPath = path.join(dir, "events.jsonl");
  if (session.artifacts) {
    session.artifacts.events_path = session.eventsPath;
    if (session.artifacts.recording_manifest_path) {
      session.artifacts.recording_manifest_path = path.join(dir, "recording_manifest.json");
    }
  }
  if (session.artifacts?.events_path) return session;
  if (!session.eventsPath) return session;
  return {
    schema_version: 1,
    kind: "session",
    id: session.id,
    startedAt: session.startedAt,
    endedAt: session.endedAt ?? null,
    endReason: session.endReason ?? null,
    eventsPath: session.eventsPath,
    name: session.name ?? "imported-recording",
    status: session.endedAt ? "completed" : "recording",
    started_at: session.startedAt,
    ended_at: session.endedAt ?? null,
    end_reason: session.endReason ?? null,
    platform: { os: "macos", arch: process.arch },
    demo: null,
    artifacts: {
      events_path: session.eventsPath,
      recording_manifest_path: null
    },
    recorder: null
  };
}
