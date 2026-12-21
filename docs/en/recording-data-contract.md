# Recording Data Contract

[English home](../../README.en.md) · [简体中文](../recording-data-contract.md)

The public compatibility target is the observed Codex Record & Replay artifact shape:

- A session directory named by UUID, prefixed with the local start time for daily recordings.
- `session.json` with `id`, `startedAt`, `endedAt`, `endReason`, and `eventsPath`.
- `events.jsonl` as the primary evidence stream.

Screenshots are auxiliary evidence only. They must not be used to claim official Record & Replay parity.

## Required Event Strength

An official-parity recording must include action-level semantic events when the user performs those actions:

- `window.changed` with full AX tree or AX diff text, not only the window title.
- `mouse.click` with target role/title/description when available.
- `mouse.drag` for drag gestures.
- `keyboard.text_input` and `keyboard.submit` for typed text and submitted input.
- `selection.changed` with selected target and `selectedItems` for lists/file pickers when available.

For workflows like Feishu sending files, `events.jsonl` should be sufficient to identify the file picker, selected files, click/drag targets, and return to Feishu. Screenshot paths alone are not sufficient.

## Validation

Run:

```bash
orr session validate-recording <session-id> --out runs
```

The validator fails screenshot-first recordings that do not contain action-level semantic events or full-tree/diff-scale AX evidence.

## Source-Of-Truth Fixtures

The public repo includes sanitized data-quality fixtures:

- `fixtures/source-of-truth/feishu-file-send`: synthetic sample for sending files in a chat app.
- `fixtures/source-of-truth/youtube-play-video`: synthetic sample for searching YouTube and starting playback.

These fixtures preserve the expected event shape and semantic strength without including private user data. Do not judge quality from screenshots or aggregate event count alone; compare semantic evidence quality.

Baseline profile:

| Fixture | Events | AX chars | Mouse targets | Drag origin/destination | Selection events | Rich selected items | Keyboard target events | Screenshots |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `feishu-file-send` | 20 | 128,010 | 4 | 1 | 4 | 4 | 2 | 0 |
| `youtube-play-video` | 23 | 153,986 | 4 | 0 | 5 | 5 | 6 | 0 |

Use these commands during recorder work:

```bash
orr quality sources
orr quality compare <session-id> --source feishu-file-send --out runs
orr quality compare <session-id> --source youtube-play-video --out runs
orr quality compare --events /path/to/events.jsonl --source feishu-file-send
```

A candidate recording should be considered weak if it lacks the source event kinds, has shallow AX text, lacks mouse targets, lacks keyboard targets, lacks rich selected items, or uses screenshots as primary evidence.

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

The public metadata has five fields. Internal daily state also stores `day`,
`series_id` and `initial_events_path`. Rotation closes the previous segment with
`day_changed` and restarts event numbering at 1. The initial ID can stop the series.
Validation and packaging each process a single segment. Check the JSON status and
failures. Validation requires session boundaries, a window change, an action, mouse
target metadata, selection metadata, keyboard activity and at least 1,000 AX characters.

## Moving and packaging

Keep the original folder names and layout when moving completed sessions. The reader resolves local event and manifest files after relocation. Listing skips malformed metadata with a warning. Invalid event rows report file and line number. Package only completed sessions. Choose a destination outside the session tree to avoid duplicate IDs in a date folder. The five public fields include a package-relative `eventsPath` of `events.jsonl`. Raw event data is unchanged.

Screenshots use local paths of the form `runs/screenshots/YYYY-MM-DD/screenshot_YYYY-MM-DD_HH-mm-ss.png` with a numeric suffix on collision. The response includes UTC `captured_at` and local `day`. Session IDs and quality metrics are unaffected.

Run `node bin/orr.js autostart enable --apps-only` to open Terminal and automatically log foreground app changes at each graphical login. This mode logs app names, bundle IDs and timestamps without a prompt. Check its status with `node bin/orr.js record status`. Full recording at login still requires `YES`.

With `capture_mode: "apps_only"`, the recorder samples the foreground app every 0.75 seconds and emits `app.changed` on first observation and changes. Brief switches may be missed. No input tap, AX tree or screenshots are used. App history can be sensitive. Full workflow validation expects additional events.
