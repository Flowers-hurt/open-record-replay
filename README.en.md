<p align="center">
  <img src="./assets/cover.png" alt="Open Record/Replay" width="100%">
</p>

<h1 align="center">Open Record/Replay</h1>

<p align="center">
  Record a macOS workflow once, save the evidence, and let an agent turn it into a reusable skill.
</p>

<p align="center">
  <a href="https://github.com/Flowers-hurt/open-record-replay/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Flowers-hurt/open-record-replay/actions/workflows/ci.yml/badge.svg"></a>
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="Platform: macOS" src="https://img.shields.io/badge/platform-macOS-lightgrey.svg">
  <img alt="Status: alpha" src="https://img.shields.io/badge/status-alpha-orange.svg">
</p>

<p align="center">
  English | <a href="./README.md">简体中文</a>
</p>

[Continuous monitoring and login startup](#continuous-monitoring-and-login-startup) · [Find recordings and update](#find-recordings-and-update)

## 1. Install

You need macOS 14+, Node.js 18+ and Swift 5.10+ (included with Xcode or its Command Line Tools).

**First install** — Paste this block into Terminal. The script installs dependencies, builds the recorder, then links and verifies the global command.

```bash
git clone https://github.com/Flowers-hurt/open-record-replay.git &&
cd open-record-replay &&
sh install.sh
```

**Already have the latest code?** Run this one command in the project folder.

```bash
sh install.sh
```

You can now run `orr` **from any directory**. Keep the project folder in place. The global command links to it and recordings live there by default. See [installation and troubleshooting](./docs/en/install.md) for help.

## 2. Grant permissions once

Run this in the terminal you plan to use.

```bash
orr permissions request
```

Under System Settings → Privacy & Security, enable Accessibility and Input Monitoring for your terminal. Quit and reopen it if prompted, then check permissions.

```bash
orr permissions check
```

Look for `"recorderReady": true`. Recording actions does not require Screen Recording permission.

## 3. Record a demonstration

**Full recording saves typed text, selections and window details.** Use test data and stop recording before entering passwords or handling private information.

**Start and check the recording.** There is no menu bar indicator. Wait for the second command to report `"recording": true` before switching to your app and demonstrating the task.

```bash
orr record start --name demo &&
orr record status
```

**After the demonstration**, return to Terminal and stop recording. Look for `"recording": false`.

```bash
orr record stop &&
orr record status
```

## 4. Hand off to an agent

Package the latest session after stopping it.

```bash
orr skill prepare latest
```

Find `handoff.evidence_package_dir` in the output. It points to `skill-inputs/<session-id>/` inside the project. The package contains raw events, so [review it for sensitive information](./docs/en/privacy.md) before sharing. Give the path to an agent with local file access and ask it to create and verify a reusable skill from your demonstration.

## Continuous monitoring and login startup

**To see what you clicked or typed, choose full recording.** Use `--apps-only` to track which apps you used and when. Both modes save daily sessions without a menu bar indicator. Recording continues after you close Terminal.

| What gets recorded | App tracking | Full recording |
| --- | --- | --- |
| Start now | `orr record continuous --apps-only` | `orr record continuous` |
| At login | Starts automatically when configured | Type `YES` at the prompt |
| Foreground app name | ✅ | ✅ |
| App switch time | ✅ App change timestamp | ✅ Inferred from window events |
| Window title | ❌ | ✅ |
| Mouse clicks | ❌ | ✅ |
| Clicked control and label | ❌ | ✅ |
| Typed text | ❌ | ✅ |
| Keyboard shortcuts | ❌ | ✅ |
| File selections | ❌ | ✅ |
| Accessibility (AX) tree | ❌ | ✅ |
| Automatic daily rotation | ✅ | ✅ |

Brief switches may be missed. Window titles, controls, selections and AX details depend on what each app exposes. Neither mode captures screenshots or video automatically.

Run `orr record status` before switching modes. If `recording` is `true`, stop the current recording with `orr record stop` first. Changing login settings leaves the current session unchanged. Actions omitted from earlier sessions cannot be recovered later.

### Automatically track app changes at login

Use this to see which apps you used throughout the day. It logs only foreground app names, bundle IDs and switch times. It requires neither Accessibility nor Input Monitoring.

Copy both lines to **start now and automatically at every login**. Terminal opens at login without asking for `YES`.

```bash
orr autostart enable --apps-only &&
orr record continuous --apps-only
```

To start at the next login only, run just `orr autostart enable --apps-only`.

### Record full desktop actions continuously

Use this to teach an agent a workflow across apps. Grant permissions first. Full recording saves typed text, mouse actions, selections and window details. Stop before handling private information.

**Start now.** Recording continues after you close Terminal.

```bash
orr record continuous
```

**Optional login prompt for full recording.** At the next login, type `YES` in Terminal to start or press Return to skip. This replaces automatic app tracking at login.

```bash
orr autostart enable
```

### Check the current mode and recorded events

| Question | Command | What to look for |
| --- | --- | --- |
| Is recording active now? | `orr record status` | If `recording` is `true`, note the `id` in `sessions`. |
| Which mode did the latest session use? | `orr session inspect latest` | A `capture_mode` of `apps_only` means app tracking only. |
| What happens at next login? | `orr autostart status` | When `enabled` is `true`, `apps_only` starts app tracking automatically and `confirm_at_login` prompts for full recording. |

**Match the session IDs first.** The latest session may have ended. The results below describe the active recording only if the ID matches `orr record status`. Otherwise, replace `latest` with the active ID. For a custom directory, pass the same `--out` to both `record status` and `session inspect`.

<details>
<summary>Copy the command to see the session mode, start time and event counts</summary>

This command reads the event file line by line and prints a summary without typed text or window contents.

```bash
orr session inspect latest | node -e '
const fs = require("node:fs");
const readline = require("node:readline");
const { session: s } = JSON.parse(fs.readFileSync(0, "utf8"));
const counts = Object.create(null);
let captures = [], skipped = 0;
const lines = readline.createInterface({ input: fs.createReadStream(s.eventsPath) });
lines.on("line", line => {
  if (!line.trim()) return;
  let e;
  try { e = JSON.parse(line); } catch { skipped++; return; }
  if (typeof e?.kind !== "string") { skipped++; return; }
  counts[e.kind] = (counts[e.kind] || 0) + 1;
  if (e.kind === "recorder.started" && Array.isArray(e.recorder?.captures))
    captures = e.recorder.captures;
});
lines.on("close", () => {
  const mode = s.capture_mode || (captures.includes("foreground_app") ? "apps_only"
    : captures.includes("keyboard") && captures.includes("mouse") ? "full" : "unknown");
  console.log("Session ID", s.id);
  console.log("Started", new Date(s.startedAt).toLocaleString());
  console.log("Mode", mode);
  console.log("Captures", captures);
  console.table(counts);
  if (skipped) console.warn("Skipped malformed lines", skipped);
});
'
```

</details>

| Result | Interpretation |
| --- | --- |
| `apps_only` with `foreground_app` | Only foreground apps were tracked. For example, 60 `app.changed` events include the first observation. |
| `full` with `mouse` and `keyboard` | Full recording started. Check the counts for `mouse.click`, `keyboard.text_input` and `keyboard.shortcut` to see what was actually recorded. |
| `unknown` | Insufficient capture information. A missing `capture_mode` alone does not confirm full recording. |

Counts cover the selected segment only. Each new daily segment starts its own counts.

### Find today’s recordings

```bash
orr session list --date "$(date +%F)"
```

Daily folders show each segment’s local start time on your Mac. For example, sessions started at 9:30 AM and 1:20 PM appear in this order when sorted by name in Finder:

```text
runs/sessions/2026-12-21/
├── 09-30-15_A1B2C3D4-…/
└── 13-20-08_E5F6A7B8-…/
```

The example shortens UUIDs. Use the full UUID without the time prefix in commands. `orr session list` shows the most recent start first. Older folders keep their original names. Files stay on disk until you remove them.

### Stop recording and disable login startup

Stop the current recording and keep your login settings.

```bash
orr record stop
```

Disable future login starts and leave the current recording running.

```bash
orr autostart disable
```

To turn both off, run both commands above, then check that `recording` and `enabled` are both `false`.

## Find recordings and update

Single demonstrations live under `runs/sessions/<session-id>/` in the project.

| Action | Command |
| --- | --- |
| List sessions | `orr session list` |
| Find the latest session’s files | `orr session inspect latest` |
| Validate the latest full recording | `orr session validate-recording latest` |
| Check for and apply updates now | `orr update` |
| List all commands | `orr --help` |

Only `orr update` checks the configured Git upstream and fast-forwards the checkout when possible. Other commands skip update checks. During recording, updates are check-only. Run `orr update` again after recording ends.

## Further reading

[CLI reference](./docs/en/cli.md) · [Agent integration](./docs/en/agent-integration.md) · [Skill guide](./docs/en/skill-guide.md) · [Recording data contract](./docs/en/recording-data-contract.md) · [Architecture](./docs/en/architecture.md)

[Contributing](./docs/en/CONTRIBUTING.md) · [Release checklist](./docs/en/release-checklist.md) · [Security](./docs/en/SECURITY.md) · [Code of conduct](./docs/en/CODE_OF_CONDUCT.md)
