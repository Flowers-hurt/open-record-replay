<p align="center">
  <img src="./assets/cover.png" alt="Open Record/Replay" width="100%">
</p>

<h1 align="center">Open Record/Replay</h1>

<p align="center">
  <strong>Teach Computer Use agents by demonstration.</strong>
</p>

<p align="center">
  Record a macOS workflow once, save the evidence, and let an agent turn it into a reusable skill.
</p>

<p align="center">
  <a href="https://github.com/humblebanana/open-record-replay/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/humblebanana/open-record-replay/actions/workflows/ci.yml/badge.svg"></a>
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="Platform: macOS" src="https://img.shields.io/badge/platform-macOS-lightgrey.svg">
  <img alt="Status: alpha" src="https://img.shields.io/badge/status-alpha-orange.svg">
</p>

<p align="center">
  English | <a href="./README.md">简体中文</a>
</p>

Open Record/Replay is a local-first macOS recorder for workflows that are easier to show than to write down. It captures a user's real desktop actions into structured artifacts such as `session.json` and `events.jsonl`, validates the recording quality, and packages the evidence for an agent's skill creation flow.

The goal is simple: if a user can demonstrate a desktop workflow once, an agent should have enough evidence to learn it.

```mermaid
flowchart LR
  A["User demonstrates a macOS workflow"] --> B["Open Record/Replay records events"]
  B --> C["session.json + events.jsonl"]
  C --> D["Validate recording quality"]
  D --> E["Prepare skill input package"]
  E --> F["Agent creates its own reusable Computer Use skill"]
```

## Why This Exists

Some workflows are hard to describe as prompts:

- They depend on visible desktop UI.
- They involve file pickers, menus, modals, or drag-and-drop.
- They span multiple apps.
- They depend on personal workspace layout or team-specific conventions.
- They are easier to learn from a demonstration than from a written runbook.

Open Record/Replay gives agents a concrete evidence stream instead of asking them to infer the workflow from a vague description.

## What You Can Record

Open Record/Replay can capture action-level evidence for workflows such as:

- Sending files or images through a desktop chat app.
- Creating a document and sharing its link.
- Opening a browser page, searching, and starting the right media.
- Moving between browser and desktop apps.
- Repeating a UI process that is not covered by a clean API or connector.

The recorder can capture:

- `window.changed`
- `mouse.click`
- `mouse.drag`
- `keyboard.text_input`
- `keyboard.submit`
- `selection.changed`
- app/window attribution
- UI targets
- selected items
- Accessibility tree or diff context

`events.jsonl` is the primary evidence. Screenshots are not part of the current core recording path.

## Global command

After running `npm run global:enable` once in the repository root, use `orr` from any directory in place of `node bin/orr.js`. The linked command defaults to the repository’s `runs/` and `skill-inputs/`. Explicit relative paths such as `--out runs` resolve from the current directory. Omit these flags to share defaults across directories.

After each successful global command, `orr` checks the checkout’s Git upstream and fast-forwards when possible. Update messages go to stderr. Run `orr update` to check explicitly or `ORR_NO_UPDATE=1 orr record status` to skip the automatic check. Direct `node bin/orr.js` calls only check when given `update`.

```bash
orr --help
orr record status
orr session list
```

This links the checkout using npm. Keep it in place and include `$(npm prefix -g)/bin` in your PATH. Run `npm run global:disable` in the repository to unlink. Neither command changes login settings or starts recording.

## Quick Demo

This is the typical flow for teaching an agent a new desktop workflow.

```bash
git clone https://github.com/humblebanana/open-record-replay.git
cd open-record-replay
npm install
npm run check
```

Check macOS permissions:

```bash
node bin/orr.js permissions check
```

Request missing permissions:

```bash
node bin/orr.js permissions request
```

Start a recording:

```bash
node bin/orr.js record start --name send-file-demo --out runs --request-permissions
```

Now demonstrate the workflow on your Mac. For example:

1. Open a desktop chat app.
2. Choose a recipient or channel.
3. Attach a local file.
4. Confirm the upload.
5. Send a short follow-up message.

When finished, stop the recording:

```bash
node bin/orr.js record stop latest
```

Validate the evidence:

```bash
node bin/orr.js session validate-recording latest
```

Prepare a skill input package:

```bash
node bin/orr.js skill prepare latest --runs runs --out skill-inputs
```

The package will be written to:

```text
skill-inputs/<session-id>/
├── README.md
├── events.jsonl
└── session.json
```

Give this directory to the current agent's skill creation flow.

## CLI permissions

Run `npm ci` and `npm run build:native` in the repository root. The CLI runs the Swift executable directly and builds it if missing. Rebuild after Swift edits. Output defaults to `runs/` and `skill-inputs/` in the working directory.

| Action | Command | Result |
| --- | --- | --- |
| Inspect identity and access | `node bin/orr.js permissions check` | `executable` and `launcher` |
| Request screenshot access only | `node bin/orr.js permissions request --screen` | `screenCaptureTrusted` |
| Request event capture access | `node bin/orr.js permissions request` | `accessibilityTrusted`, `inputMonitoringTrusted`, `recorderReady` |

Prior app grants may not apply. Check permissions from your actual terminal and follow the macOS prompts. Screenshot and recording permissions are independent.

## Manual full-screen screenshots

Run once from the project root to capture the main display and print the saved path.

```bash
node bin/orr.js screenshot take
```

The Mac's local time determines the path, for example `runs/screenshots/2026-12-21/screenshot_2026-12-21_14-05-09.png`. Same-second captures add `_001`, `_002`, and so on.

- Use `--display 2` for the second display. Each call captures one display, defaulting to 1.
- Use `--out ~/ORR` to write under `~/ORR/screenshots/YYYY-MM-DD/`.
- Grant Screen Recording permission to the terminal or host running the CLI. Check the screen for sensitive content first.
- Screenshots run independently. Recording and login prompts never trigger them. Event streams and evidence packages exclude them.

## Continuous recording by local date

Use `node bin/orr.js record continuous` for ongoing recording with local-day rotation. This is equivalent to `record start --daily`. Closing the launching terminal leaves the recorder running. Use `node bin/orr.js record stop` to stop it. Plain `record start` keeps its original layout.

Run `node bin/orr.js autostart enable --apps-only` to open Terminal and automatically log foreground app changes at each graphical login. This daily mode records app names, bundle IDs and timestamps, shows REC and skips the prompt. Full recording at login still requires `YES`.

Run `node bin/orr.js autostart enable` separately for a Terminal prompt at login. Type `YES` to start continuous recording. Stopping a recording leaves future prompts enabled. Use `node bin/orr.js autostart disable` to remove them. Logout, reboot or process failure interrupts recording.

```bash
node bin/orr.js record continuous --name activity --out runs
node bin/orr.js session list --date 2026-12-21 --out runs
node bin/orr.js record stop latest --out runs
```

Start once and leave the visible recorder running. Each local day gets a new session under
`runs/sessions/YYYY-MM-DD/<UUID>/`. The menu bar shows a read-only REC indicator. After sleep the
recorder switches directly to the current day. Use the initial session ID instead of
`latest` to stop a specific continuous recording. Use `node bin/orr.js record status` to check the active process.
Raw text and window contents stay on disk until you remove them. Stop before private tasks.

Run `node bin/orr.js autostart enable` to open a Terminal prompt at each login.
Type `YES` to start daily recording or press Return to skip. Use `autostart status`
to check the installed files and `autostart disable` to remove them. Disabling
the prompt leaves the current recording running. Use the same `--out` for status
and stop if you configured a custom directory.
Plain `record start` uses the original layout below.

## Output Artifacts

Recording output:

```text
runs/sessions/<session-id>/
├── session.json
├── events.jsonl
├── orr_session.json
└── recording_manifest.json
```

Skill input package:

```text
skill-inputs/<session-id>/
├── README.md
├── events.jsonl
└── session.json
```

`session.json` records the recording boundary, timing, and event path. `events.jsonl` is the source of truth for what happened during the demonstration.

## Agent Integration

This repository includes a host instruction skill:

[skills/open-record-replay/SKILL.md](./docs/en/skill-guide.md)

An agent should use it to understand when to start recording, when to stop, how to inspect `events.jsonl`, and how to hand the evidence package to its own skill creation flow.

Expected agent flow:

1. Check or request required macOS permissions.
2. Start recording only when the user is ready.
3. After recording starts, stop the current turn and wait for the user to finish the demonstration.
4. Stop the recorder when the user says the demonstration is complete.
5. Read `session.json` and `events.jsonl`.
6. Validate the recording.
7. Prepare the skill input package.
8. Use the agent's own skill creation system to create and validate the final skill.

## CLI Reference

```bash
node bin/orr.js permissions check
node bin/orr.js permissions request
node bin/orr.js record start --name my-workflow --out runs --request-permissions
node bin/orr.js record status
node bin/orr.js record stop latest
node bin/orr.js session list
node bin/orr.js session inspect latest
node bin/orr.js session events latest
node bin/orr.js session validate-recording latest
node bin/orr.js skill prepare latest --runs runs --out skill-inputs
```

The stable public path is recording, validation, and skill input packaging.

## Requirements

- macOS 14 or later.
- Node.js 18+.
- Swift 5.10+ for builds. Swift 6 with Swift Testing for native tests.
- Accessibility permission.
- Input Monitoring permission.

The core recorder does not require Screen Recording.

## Privacy

Recordings are local by default, but `events.jsonl` can contain sensitive data:

- Window titles.
- URLs.
- Typed text.
- Selected text.
- File names.
- Local paths.
- Accessibility tree text from apps and web pages.

Review recordings before sharing them. Do not publish raw recordings that contain secrets, private documents, customer data, internal URLs, or personal information.

See [Privacy](./docs/en/privacy.md).

## Status

Open Record/Replay is alpha software.

Current public scope:

```text
macOS native recorder
+ CLI
+ session.json / events.jsonl
+ recording validation
+ skill input package
+ host-agent skill creation handoff
```

Future work may include richer adapters or optional visual evidence. They are not part of the current stable public path.

## Documentation

- [CLI reference](./docs/en/cli.md)
- [Installation](./docs/en/install.md)
- [Agent Usage](./docs/en/agent-integration.md)
- [Recording Data Contract](./docs/en/recording-data-contract.md)
- [Privacy](./docs/en/privacy.md)
- [Release Checklist](./docs/en/release-checklist.md)
- [Contributing](./docs/en/CONTRIBUTING.md)
- [Architecture](./docs/en/architecture.md)
- [Security](./docs/en/SECURITY.md)
- [Code of conduct](./docs/en/CODE_OF_CONDUCT.md)

## Checking startup

Live recording waits for the native recorder to signal readiness. See [startup diagnostics](docs/en/install.md#startup-diagnostics) if it fails. Only completed sessions can be packaged. Packaged `eventsPath` is relative to the package directory so the files can move together.
