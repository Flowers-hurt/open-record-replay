# Privacy

[English home](../../README.en.md) · [简体中文](../privacy.md)

Open Record/Replay is local-first, but its output can be sensitive.

**There is no menu bar indicator. Closing Terminal leaves recording active.** Before entering passwords or verification codes or handling private information, run `node bin/orr.js record stop` and then `node bin/orr.js record status`. Confirm that it reports `"recording": false`. Each check covers one output directory. If you used a custom `--out`, pass it to both commands.

## What Gets Written

The core recorder writes:

- `session.json`: recording boundary metadata.
- `events.jsonl`: one event per line. This is the primary evidence stream.
- `orr_session.json`: internal engine state.
- `recording_manifest.json`: artifact index and event count.

`events.jsonl` may contain UI-derived content, including:

- App names and bundle identifiers.
- Window titles.
- URLs.
- Typed text and submitted input.
- Selected text and selected file names.
- Accessibility tree text and diffs.
- Mouse, keyboard, drag, and selection targets.

## What Is Not Uploaded

Open Record/Replay does not upload recordings by default. Files are written to the local output directory, usually:

```text
runs/sessions/<session-id>/
```

The skill evidence package is also local:

```text
skill-inputs/<session-id>/
```

## Before Sharing

Before sharing a recording, review:

- `events.jsonl`
- `session.json`
- any manual screenshots you plan to share

Remove or replace secrets, personal data, private document names, customer names, internal URLs, and local file paths.

## Skill Handoff

`orr skill prepare` copies raw evidence into a package for a host-native skill creator. The receiving agent should use the evidence to create reusable instructions, but it should not copy sensitive values into the final skill. Use placeholders for private values such as recipients, account names, tokens, file paths, and message content.

## Permission Scope

The native macOS recorder requires:

- Accessibility.
- Input Monitoring.

The core recorder does not require Screen Recording. Manual screenshots may require Screen Recording.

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

Packaged metadata uses a relative event path. Raw events may still contain full paths and sensitive text. Review file paths in diagnostic messages before sharing logs.

Manual screenshots include all visible windows and notifications on the selected display. Review files under `screenshots/` separately. There is no automatic deletion or redaction.

The CLI invokes a Swift executable for recording and screenshots. For screenshots check `screenCaptureTrusted` and request access separately with `permissions request --screen`. Full recording checks `recorderReady`. App-only tracking requires neither Accessibility nor Input Monitoring.

Run `node bin/orr.js autostart enable --apps-only` to open Terminal and automatically log foreground app changes at each graphical login. This mode logs app names, bundle IDs and timestamps without a prompt. Check its status with `node bin/orr.js record status`. Full recording at login still requires `YES`.

With `capture_mode: "apps_only"`, the recorder samples the foreground app every 0.75 seconds and emits `app.changed` on first observation and changes. Brief switches may be missed. No input tap, AX tree or screenshots are used. App history can be sensitive. Full workflow validation expects additional events.

Only `orr update` checks the configured Git upstream and fast-forwards the checkout when possible. Other commands skip update checks. The update command does not push local files.
