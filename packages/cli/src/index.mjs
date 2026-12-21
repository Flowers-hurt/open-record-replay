import path from "node:path";
import { takeScreenshot } from "../../core-engine/src/screenshot.mjs";
import { autostart } from "../../core-engine/src/autostart.mjs";
import {
  checkNativeMacOSPermissions,
  createSession,
  getSession,
  listSessions,
  readEvents,
  recordingStatus,
  stopSession
} from "../../core-engine/src/store.mjs";
import { validateOfficialRecordingContract } from "../../core-engine/src/recordingContract.mjs";
import { compareRecordingToSource, listQualitySources } from "../../core-engine/src/recordingQuality.mjs";
import { prepareSkillEvidencePackage } from "../../core-engine/src/skillPackage.mjs";
import { redactionPreview } from "../../privacy/src/index.mjs";

export async function main(argv, defaultRoot) {
  const [area, command, ...rest] = argv;
  if (!area || area === "help" || area === "--help" || area === "-h") return printHelp();

  const key = area + " " + command;
  const commands = {
    "permissions check": [permissionsCheck],
    "permissions request": [permissionsRequest, ["screen"]],
    "autostart enable": [options => autostart("enable", { out: options.out, appsOnly: options["apps-only"] }), ["out", "apps-only"]],
    "autostart status": [() => autostart("status")],
    "autostart disable": [() => autostart("disable")],
    "screenshot take": [takeScreenshot, ["out", "display"]],
    "record status": [options => recordingStatus(options.out), ["out"]],
    "record start": [recordStart, ["name", "out", "daily", "no-recorder", "request-permissions"]],
    "record continuous": [options => recordStart({ ...options, daily: true }),
      ["name", "out", "no-recorder", "apps-only", "request-permissions"]],
    "record stop": [recordStop, ["out"], 1],
    "session list": [sessionList, ["out", "date"]],
    "session inspect": [sessionInspect, ["out"], 1],
    "session events": [sessionEvents, ["out"], 1],
    "session validate-recording": [sessionValidateRecording, ["out"], 1],
    "redaction preview": [redaction, [], Infinity],
    "quality sources": [qualitySources],
    "quality compare": [qualityCompare, ["out", "events", "source"], 1],
    "skill prepare": [skillPrepare, ["runs", "out"], 1]
  };
  if (!commands[key]) throw new Error("Unknown command: " + key);
  const [handler, allowed = [], maxArgs = 0] = commands[key];
  const options = parseOptions(rest, allowed);
  if (defaultRoot) {
    if (allowed.includes("runs")) options.runs ??= path.join(defaultRoot, "runs");
    if (allowed.includes("out")) options.out ??= path.join(defaultRoot, key === "skill prepare" ? "skill-inputs" : "runs");
  }
  if (options._.length > maxArgs) throw new Error("Unexpected arguments for " + key);
  return print(await handler(options));
}

async function recordStart(options) {
  const session = await createSession({
    name: options.name ?? "screen-activity",
    out: options.out ?? "runs",
    recorder: !options["no-recorder"],
    daily: Boolean(options.daily),
    appsOnly: Boolean(options["apps-only"]),
    requestPermissions: Boolean(options["request-permissions"])
  });
  return { session_id: session.id, session };
}

async function permissionsCheck() {
  return { permissions: await checkNativeMacOSPermissions({ request: false }) };
}

async function permissionsRequest(options) {
  return { permissions: await checkNativeMacOSPermissions({ request: true, screen: options.screen }) };
}

async function recordStop(options) {
  const session = await stopSession({ sessionId: options._[0] ?? "latest", out: options.out ?? "runs" });
  return { session_id: session.id, session };
}

async function sessionList(options) {
  return { sessions: await listSessions(options.out ?? "runs", options.date) };
}

async function sessionInspect(options) {
  return { session: await getSession(options._[0] ?? "latest", options.out ?? "runs") };
}

async function sessionEvents(options) {
  const session = await getSession(options._[0] ?? "latest", options.out ?? "runs");
  return { session_id: session.id, events: await readEvents(session.artifacts.events_path) };
}

async function sessionValidateRecording(options) {
  const session = await getSession(options._[0] ?? "latest", options.out ?? "runs");
  return {
    session_id: session.id,
    events_path: session.artifacts.events_path,
    official_record_replay_contract: await validateOfficialRecordingContract({ session })
  };
}

async function qualitySources() {
  return { sources: await listQualitySources() };
}

async function qualityCompare(options) {
  const sourceId = options.source ?? "feishu-file-send";
  let eventsPath = options.events;
  if (!eventsPath) {
    const session = await getSession(options._[0] ?? "latest", options.out ?? "runs");
    eventsPath = session.artifacts.events_path;
  }
  return await compareRecordingToSource({ eventsPath, sourceId });
}

async function skillPrepare(options) {
  return await prepareSkillEvidencePackage({
    sessionId: options._[0] ?? "latest",
    runs: options.runs ?? "runs",
    out: options.out ?? "skill-inputs"
  });
}

async function redaction(options) {
  const input = options._.length ? options._.join(" ") : await readStdin();
  return redactionPreview(input);
}

function parseOptions(args, allowed) {
  const parsed = { _: [] };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--") {
      parsed._.push(...args.slice(index + 1));
      break;
    }
    if (!arg.startsWith("--")) {
      parsed._.push(arg);
      continue;
    }
    const key = arg.slice(2);
    if (!allowed.includes(key)) throw new Error("Unknown option: " + arg);
    if (Object.hasOwn(parsed, key)) throw new Error("Duplicate option: " + arg);
    if (["daily", "apps-only", "no-recorder", "request-permissions", "screen"].includes(key)) {
      parsed[key] = true;
      continue;
    }
    const value = args[++index];
    if (!value?.trim() || value.startsWith("--")) throw new Error("Missing value for " + arg);
    parsed[key] = value;
  }
  return parsed;
}

function print(value) {
  console.log(JSON.stringify(value, null, 2));
}

function printHelp() {
  console.log(`Open Record/Replay CLI

Run sh install.sh once in the repository to build and link orr for use from any directory.
Linked orr defaults to runs/ and skill-inputs/ in the repository.
Explicit relative paths and node bin/orr.js defaults use the current directory.

Commands:
  orr update  (fetch and fast-forward the configured upstream)
      During recording, only check for updates. Run again after recording ends.
      Other commands never check for updates.
  orr permissions check
  orr permissions request [--screen]  (request only Screen Recording with --screen)
  orr screenshot take [--display 1] [--out runs/]
  orr record start --name screen-activity --out runs/ [--daily] [--request-permissions] [--no-recorder]
  orr record continuous [--apps-only] [--name activity] [--out runs/] [--request-permissions] [--no-recorder]
      Record until stopped, with a new session each local day. Login prompts are opt-in.
  orr record stop [session-id] [--out runs/]
  orr record status [--out runs/]
  orr autostart enable [--apps-only] [--out runs/]
      --apps-only starts foreground app tracking automatically at login. Full recording requires YES.
  orr autostart status
  orr autostart disable
  orr session list [--date YYYY-MM-DD] [--out runs/]
  orr session inspect [session-id] [--out runs/]
  orr session events [session-id] [--out runs/]
  orr session validate-recording [session-id] [--out runs/]
  orr redaction preview <text>
  orr quality sources
  orr quality compare [session-id] --source feishu-file-send|youtube-play-video [--events events.jsonl] [--out runs/]
  orr skill prepare [session-id] --runs runs/ --out skill-inputs/
`);
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}
