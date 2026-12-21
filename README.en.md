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

**First install** — Paste the entire block into Terminal. When you see `Open Record/Replay CLI`, the installation is complete.

```bash
git clone https://github.com/Flowers-hurt/open-record-replay.git &&
cd open-record-replay &&
npm ci &&
npm run build:native &&
npm run global:enable &&
orr --help
```

<details>
<summary>Already downloaded the latest code? Run just these four lines in the project folder</summary>

```bash
npm ci &&
npm run build:native &&
npm run global:enable &&
orr --help
```

</details>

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

**Start recording.** When the red REC indicator appears in the menu bar, switch to your app and demonstrate the task once.

```bash
orr record start --name demo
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

After installation, **choose one mode** below. You can skip the demo. If REC is already visible, run `orr record stop` before switching modes.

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

### Check whether recording is active

```bash
orr autostart status
orr record status
```

- `"enabled": true` means login startup is configured. The `apps_only` mode starts app tracking automatically. The `confirm_at_login` mode prompts you.
- `"recording": true` and REC in the menu bar indicate active recording. Logging out, restarting or a process exit ends the current recording.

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
