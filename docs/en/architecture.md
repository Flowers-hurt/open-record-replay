# Architecture

[English home](../../README.en.md) · [简体中文](../architecture.md)

Open Record/Replay is split into four layers.

## 1. Capture and Runtime

`packages/platform-macos` owns the primary native macOS recorder. It captures generic foreground activity with Accessibility and event-tap APIs, including app/window changes, AX tree/diff evidence, mouse events, keyboard events, drag gestures, and selection changes.

The native macOS layer is intentionally separate from the JavaScript modules because stable low-level macOS capture requires native APIs.

## 2. Artifacts and Schema

`packages/schema` defines portable artifacts:

- `session.json`
- `events.jsonl`
- `orr_session.json`
- `recording_manifest.json`

Raw events are kept as evidence. `events.jsonl` is the public source of truth.

The public artifact target is compatible with the observed Codex Record & Replay shape: `session.json` defines recording boundaries and paths using the five observed fields (`endedAt`, `endReason`, `eventsPath`, `id`, `startedAt`), while `events.jsonl` is the primary structured evidence stream. `orr_session.json` is internal state for this open-source engine and should not be treated as a host compatibility contract.

## 3. Skill Evidence Handoff

`packages/core-engine/src/skillPackage.mjs` turns a completed session into a skill evidence package:

- `README.md`
- `events.jsonl`
- `session.json`

The package is handed to the current host agent's native skill creator. Open Record/Replay does not write or install the final skill itself.

`packages/privacy` contains local redaction helpers used by CLI utilities.

## 4. Host Integration

`packages/cli` is the primary integration surface. Any host agent that can run shell commands can use it.

The engine must not depend on Codex, Claude Code, or any single agent host.

## Daily recording and login

Use `node bin/orr.js record continuous` (alias for `record start --daily`) for local-date folders under
`runs/sessions/YYYY-MM-DD/HH-mm-ss_<UUID>/`. Each segment has its own UUID. The prefix is the local start time and is excluded from the ID. Legacy UUID-only folders remain readable. List segments
with `node bin/orr.js session list --date 2026-12-21`. There is no menu bar indicator.
Use `node bin/orr.js record status` and `node bin/orr.js record stop`
from the repository root. Use the same `--out` directory for all recording commands.

`node bin/orr.js autostart enable` installs a per-user login prompt. Type `YES` in
Terminal to start daily capture. Return skips it. `autostart status` checks configuration
files. `autostart disable` removes future prompts and leaves active recordings alone.
Raw recordings and evidence packages are retained locally until manually removed.

## Startup and failure handling

A single build serves both preflight and launch. The native recorder verifies permissions, locks the output directory, enables the event tap and atomically publishes its PID before sending `ready` on standard output. The CLI reports timeout or early exit. Process exit releases the lock. A failed event write stops capture and attempts to mark the session failed.

The standalone `screenshot take` command invokes the native Swift executable to use ScreenCaptureKit, checks the PNG header and creates the destination exclusively without starting the Swift recorder.

Run `node bin/orr.js autostart enable --apps-only` to open Terminal and automatically log foreground app changes at each graphical login. This mode logs app names, bundle IDs and timestamps without a prompt. Check its status with `node bin/orr.js record status`. Full recording at login still requires `YES`.

With `capture_mode: "apps_only"`, the recorder samples the foreground app every 0.75 seconds and emits `app.changed` on first observation and changes. Brief switches may be missed. No input tap, AX tree or screenshots are used. App history can be sensitive. Full workflow validation expects additional events.
