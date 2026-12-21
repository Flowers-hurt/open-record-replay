# Security Policy

[English home](../../README.en.md) · [简体中文](../../SECURITY.md)

Open Record/Replay captures local desktop activity. Treat recordings as sensitive by default.

## Sensitive Data

Run `node bin/orr.js autostart enable --apps-only` to open Terminal and automatically log foreground app changes at each graphical login. This mode logs app names, bundle IDs and timestamps without a prompt. Check its status with `node bin/orr.js record status`. Full recording at login still requires `YES`.

`events.jsonl` can contain:

- Window titles.
- URLs.
- Typed text.
- Selected text.
- File names and local paths.
- Accessibility tree text from apps and web pages.
- UI labels that may reveal account, document, project, or customer data.

Do not publish raw recordings unless you have reviewed and sanitized them.

## Supported Versions

This project is currently alpha. Security fixes target the current `main` branch.

## Reporting Issues

If you find a vulnerability or privacy issue, do not open a public issue with sensitive details. Contact the project maintainers privately, or open a minimal public issue that states the affected area without including raw recordings, secrets, screenshots, or private event streams.

## Safe Defaults

The project should preserve these defaults:

- Recordings are stored locally.
- `events.jsonl` remains the source of truth.
- Screenshots are auxiliary and optional, not required for the core recorder.
- Final skill creation is delegated to the host agent's native skill creator.
- Sensitive values should not be copied into generated skills.

Live capture requires permission checks. Remove personal directory names from diagnostic paths before sharing reports.

Manual screenshots may require additional Screen Recording permission. Treat the PNG files as sensitive and keep them out of version control.

The CLI invokes a Swift executable for recording and screenshots. For screenshots check `screenCaptureTrusted` and request access separately with `permissions request --screen`. Full recording checks `recorderReady`. App-only tracking requires neither Accessibility nor Input Monitoring.
