# CLI reference

[简体中文](../cli.md) · [Home](../../README.en.md)

Run from the repository root. Prefix each row with `node bin/orr.js`.

After running `npm run global:enable` once in the repository root, use `orr` from any directory in place of `node bin/orr.js`. The linked command defaults to the repository’s `runs/` and `skill-inputs/`. Explicit relative paths such as `--out runs` resolve from the current directory. Omit these flags to share defaults across directories.

After each successful global command, `orr` checks the checkout’s Git upstream and fast-forwards when possible. Update messages go to stderr. Run `orr update` to check explicitly or `ORR_NO_UPDATE=1 orr record status` to skip the automatic check. Direct `node bin/orr.js` calls only check when given `update`.

Use a trusted upstream. Updates apply on the next invocation. Tracked edits and diverged branches block fast-forwarding. Automatic failures leave the command result intact. Explicit checks exit nonzero on failure. If prompted, run `npm ci` or `npm run build:native` in the checkout.

```bash
node bin/orr.js --help
node bin/orr.js record status
node bin/orr.js session list --date 2026-12-21
```

- Brackets indicate optional arguments. Replace angle brackets and their contents with a value. Omit both kinds of brackets when typing.
- An omitted session ID selects `latest`. Use the same session directory throughout. The default is `runs/`.
- This is an annotated summary. Commands with `--no-recorder` test session handling without native input capture. Permission requests during startup are omitted.

## Permissions and screenshots

| Subcommand | Purpose |
| --- | --- |
| `permissions check` | Check permissions without requesting access. |
| `permissions request [--screen]` | Request access. With --screen, request only screen recording. |
| `screenshot take [--display 1] [--out runs/]` | Save one PNG by date. Display 1 is the main screen. |

## Recording and status

| Subcommand | Purpose |
| --- | --- |
| `record start --no-recorder [--name demo] [--out runs/] [--daily]` | Create a test session. --daily selects local-day segmentation. |
| `record continuous --apps-only [--out runs/]` | Log foreground app changes by day without keyboard, mouse or window contents. |
| `record continuous --no-recorder [--name demo] [--out runs/]` | Test daily session management until manually stopped. |
| `record status [--out runs/]` | Check recording status. |
| `record stop [session-id] [--out runs/]` | Stop a session. |

## Login prompt

| Subcommand | Purpose |
| --- | --- |
| `autostart enable [--out runs/]` | Show a Terminal prompt at login. Starting requires confirmation. |
| `autostart enable --apps-only [--out runs/]` | Automatically log app changes at login without confirmation. |
| `autostart status` | Check login configuration and mode. |
| `autostart disable` | Remove login configuration. Stop any active session separately. |

## Sessions and validation

| Subcommand | Purpose |
| --- | --- |
| `session list [--date YYYY-MM-DD] [--out runs/]` | List sessions, optionally filtered by date. |
| `session inspect [session-id] [--out runs/]` | Show session metadata and artifact paths. |
| `session events [session-id] [--out runs/]` | Print events. Review sensitive data before sharing. |
| `session validate-recording [session-id] [--out runs/]` | Check the recording against the data contract. |

## Redaction, quality and packaging

| Subcommand | Purpose |
| --- | --- |
| `redaction preview <text>` | Preview redaction with synthetic text. |
| `quality sources` | List comparison sources. |
| `quality compare [session-id] --source <source> [--events events.jsonl] [--out runs/]` | Compare with a source. --events takes precedence over the session. |
| `skill prepare [session-id] [--runs runs/] [--out skill-inputs/]` | Package a completed session. --runs selects the input directory and --out the destination. |

Choose one `<source>` value, either `feishu-file-send` or `youtube-play-video`.
