# Public Release Checklist

[English home](../../README.en.md) · [简体中文](../release-checklist.md)

Use this before making the repository public or cutting an alpha release.

## Repository Hygiene

- Confirm `node_modules/` is not committed.
- Confirm local recordings are not committed:
  - `runs/`
  - `skill-inputs/`
  - `.tmp*/`
- Confirm `.DS_Store` files are not committed.
- Confirm all committed fixtures are sanitized and intentionally public.
- Confirm `package-lock.json` is committed.

## Verification

Run `sh install.sh` twice with a temporary npm prefix. Check that `orr --help` works outside the checkout.

Run:

```bash
npm ci
npm run check
npm run test:native  # Swift 6 with Swift Testing
```

On a real macOS desktop, also run:

```bash
node bin/orr.js permissions check
node bin/orr.js record start --name release-smoke --out runs
# perform a short workflow
node bin/orr.js record stop latest --out runs
node bin/orr.js session validate-recording latest --out runs
node bin/orr.js skill prepare latest --runs runs --out skill-inputs
```

The recording contract should pass for a normal UI demonstration with real user actions.

## Documentation

- README explains the CLI-first path.
- Installation docs mention macOS, Node.js, Swift, Accessibility, and Input Monitoring.
- Privacy docs explain what `events.jsonl` can contain.
- Recording data contract documents the expected event stream.
- Public README presents the CLI-first path only.

## Release Positioning

The alpha release should be described as:

```text
macOS native recorder + CLI-first evidence package toolchain
```

It should not be described as:

- A Codex plugin.
- A deterministic UI macro replayer.
- A workflow interpreter.
- A final skill generator.

## Known Limitations

- macOS only.
- Requires user-granted Accessibility and Input Monitoring permissions.
- Event target precision can still be low for some Electron/WebView/deep browser UI surfaces.
- Raw recordings may contain sensitive local UI data.
- Final skill quality depends on the host agent's native skill creator.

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

After native edits, run `npm run build:native`, `npm run test:native` and `node bin/orr.js --help`.

- [ ] Test `autostart enable --apps-only` in a test account. Verify that `record status` reports `recording: true` after starting and `recording: false` after stopping. Check app changes only, daily rotation, stop, mode switching and removal.
