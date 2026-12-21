# Installation

[English home](../../README.en.md) · [简体中文](../install.md)

Open Record/Replay runs locally on macOS. The CLI is the primary entry point.

## One-command setup

If you already have the code, run this in the repository root.

```sh
sh install.sh
```

The script checks macOS, Node.js, npm and Swift, then runs `npm ci`, `npm run build:native`, `npm run global:enable` and `orr --help`. It checks that the command points to this checkout. It leaves recordings, permissions and login settings alone. Wait for any active recording to finish before reinstalling.

If Swift is missing, run `xcode-select --install`. If your shell cannot find the linked command, run `export PATH="$(npm prefix -g)/bin:$PATH"` and retry. The script stops on errors. Run it again after correcting the problem.

## Global command

After running `sh install.sh` once in the repository root, use `orr` from any directory in place of `node bin/orr.js`. The linked command defaults to the repository’s `runs/` and `skill-inputs/`. Explicit relative paths such as `--out runs` resolve from the current directory. Omit these flags to share defaults across directories.

Only `orr update` checks the configured Git upstream and fast-forwards the checkout when possible. Other commands skip update checks. During recording, updates are check-only. Run `orr update` again after recording ends. This covers both recording modes, custom output paths and daily rotation. If an update is pending, the command exits nonzero without stopping or restarting the recorder. It does not install later on its own.

Use a trusted upstream. Updates apply on the next invocation. Git preserves unrelated staged and unstaged changes. If updating would overwrite local files, the CLI shows Git’s error. Diverged branches require manual resolution. Fetch times out after 60 seconds. `orr update` exits nonzero on failure. If prompted, run `npm ci` or `npm run build:native` in the checkout.

```bash
orr --help
orr record status
orr session list
```

This links the checkout using npm. Keep it in place and include `$(npm prefix -g)/bin` in your PATH. Run `npm run global:disable` in the repository to unlink. Neither command changes login settings or starts recording.

## Requirements

- macOS 14 or later.
- Node.js 18+.
- Swift 5.10+ with Xcode or Command Line Tools.
- Accessibility permission for the native recorder.
- Input Monitoring permission is required by the default preflight.

## Install From Source

```bash
git clone https://github.com/Flowers-hurt/open-record-replay.git &&
cd open-record-replay &&
sh install.sh
```

Check recorder permissions before recording:

```bash
node bin/orr.js permissions check
```

If either permission is missing, ask macOS to open the relevant prompts:

```bash
node bin/orr.js permissions request
```

Then enable the requested entries in System Settings and run `permissions check` again.

Run a smoke test without starting the native recorder:

```bash
node bin/orr.js record start --name smoke --out .tmp-smoke --no-recorder
node bin/orr.js record stop latest --out .tmp-smoke
node bin/orr.js session validate-recording latest --out .tmp-smoke
```

The smoke test may fail the official recording contract because `--no-recorder` intentionally does not capture action-level events. It verifies CLI/session file wiring only.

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

## Local CLI Usage

From the repo:

```bash
node bin/orr.js permissions check
node bin/orr.js record start --name my-workflow --out runs
node bin/orr.js record stop latest --out runs
node bin/orr.js session validate-recording latest --out runs
node bin/orr.js skill prepare latest --runs runs --out skill-inputs
```

If installed globally in the future, the same commands become:

```bash
orr permissions check
orr record start --name my-workflow --out runs
orr record stop latest --out runs
orr skill prepare latest --runs runs --out skill-inputs
```

## macOS Permissions

The native recorder relies on macOS Accessibility APIs and a CG event tap.

`record start` runs a native permission preflight by default. If Accessibility or Input Monitoring is missing, it refuses to start the recording because the resulting `events.jsonl` would be too shallow to use as skill evidence.

Grant permissions in System Settings:

- Privacy & Security -> Accessibility.
- Privacy & Security -> Input Monitoring.

Check permissions for the terminal or host running the command.

Use these commands as the first troubleshooting step:

```bash
node bin/orr.js permissions check
node bin/orr.js permissions request
```

If a recording has shallow events or missing keyboard/mouse activity, check these permissions first.

The core native recorder does not require Screen Recording. The separate screenshot command requires Screen Recording.

## Output Locations

Default recording output:

```text
runs/sessions/<session-id>/
├── events.jsonl
├── orr_session.json
├── recording_manifest.json
└── session.json
```

Default skill evidence package:

```text
skill-inputs/<session-id>/
├── README.md
├── events.jsonl
└── session.json
```

`events.jsonl` is the primary evidence stream. Screenshots are auxiliary and are not used by the native recorder by default.

## Daily recording and login

Use `node bin/orr.js record continuous` for ongoing recording with local-day rotation. This is equivalent to `record start --daily`. Closing the launching terminal leaves the recorder running. Use `node bin/orr.js record stop` to stop it. Plain `record start` keeps its original layout.

Run `node bin/orr.js autostart enable --apps-only` to open Terminal and automatically log foreground app changes at each graphical login. This mode logs app names, bundle IDs and timestamps without a prompt. Check its status with `node bin/orr.js record status`. Full recording at login still requires `YES`.

Run `npm run build:native` after upgrading. Check `autostart status` for `enabled: true` and `mode: "apps_only"`. Use `record continuous --apps-only` to start now. Run `autostart enable` without the flag to restore confirmation. Stop the active session separately with `record stop`.

Run `node bin/orr.js autostart enable` separately for a Terminal prompt at login. Type `YES` to start continuous recording. Stopping a recording leaves future prompts enabled. Use `node bin/orr.js autostart disable` to remove them. Logout, reboot or process failure interrupts recording.

Use `node bin/orr.js record continuous` (alias for `record start --daily`) for local-date folders under
`runs/sessions/YYYY-MM-DD/HH-mm-ss_<UUID>/`. Each segment has its own UUID. The prefix is the local start time and is excluded from the ID. Legacy UUID-only folders remain readable. List segments
with `node bin/orr.js session list --date 2026-12-21`. There is no menu bar indicator.
Use `node bin/orr.js record status` and `node bin/orr.js record stop`
from the repository root. Use the same `--out` directory for all recording commands.

`node bin/orr.js autostart enable` installs a per-user login prompt. Type `YES` in
Terminal to start daily capture. Return skips it. `autostart status` checks configuration
files. `autostart disable` removes future prompts and leaves active recordings alone.
Raw recordings and evidence packages are retained locally until manually removed.

Use Swift 5.10+ for the build and Swift 6 with Swift Testing for native tests.
The login files are `~/Library/LaunchAgents/org.open-record-replay.login-prompt.plist`
and `~/Library/Application Support/Open Record Replay/Start recording.command`.
Re-enable after moving the repository or changing the Node executable.
For custom directories, use the recording directory as `skill prepare --runs`
and the package destination as `--out`.

## Startup diagnostics

Permission commands report the native executable, Node launcher and whether a request was made (`executable`, `launcher`, `requested`). Paths alone do not identify the app macOS attributes permissions to. Recheck `missing` and `recorderReady` from the launching app. Live capture always checks permissions and waits up to 15 seconds for native readiness. Invalid dates, unknown options, duplicates and missing values are rejected.

For `permissions_missing` or `event_tap_unavailable`, check both permissions. For `recorder_busy`, check status with the same output directory. For lock or write errors, check permissions and available space. Back up any unreadable session metadata reported as skipped before investigating it.
