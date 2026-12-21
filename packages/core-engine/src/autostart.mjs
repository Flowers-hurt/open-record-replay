import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const project = fileURLToPath(new URL("../../../", import.meta.url));
const label = "org.open-record-replay.login-prompt";
const quote = value => "'" + value.replaceAll("'", "'\\''") + "'";
const xml = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

async function install(file, content, mode) {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = file + "." + randomUUID();
  await writeFile(tmp, content, { mode, flag: "wx" });
  await rename(tmp, file);
}

export async function autostart(action, { home = homedir(), out = "runs", appsOnly = false } = {}) {
  const library = path.join(home, "Library");
  const plist = path.join(library, "LaunchAgents", label + ".plist");
  const prompt = path.join(library, "Application Support", "Open Record Replay", "Start recording.command");
  if (action === "enable") {
    const command = [
      "#!/bin/sh",
      ...(appsOnly ? ["# mode: apps_only"] : []),
      "set -eu",
      "test -t 0 || exit 0",
      appsOnly
        ? "echo 'Open Record/Replay · 自动按天记录前台应用切换时间，不采集输入和窗口内容。'"
        : "echo 'Open Record/Replay · 持续录制会按天保存键盘输入、鼠标操作和窗口内容。'",
      "echo " + quote("停止录制请在项目目录运行 node bin/orr.js record stop --out " + quote(path.resolve(out))),
      ...(appsOnly ? [] : [
        "printf '开始录制？输入 YES 确认，直接回车跳过。 '",
        "IFS= read -r answer || exit 0",
        '[ "$answer" = YES ] || exit 0',
      ]),
      "cd " + quote(project),
      "exec " + quote(process.execPath) + " bin/orr.js record continuous " + (appsOnly ? "--apps-only " : "") + "--out " + quote(path.resolve(out)),
      ""
    ].join("\n");
    await install(prompt, command, 0o700);
    await install(plist, `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>Label</key><string>${label}</string>
<key>ProgramArguments</key><array>
<string>/usr/bin/open</string><string>-a</string><string>Terminal</string>
<string>${xml(prompt)}</string></array>
<key>RunAtLoad</key><true/>
<key>LimitLoadToSessionType</key><string>Aqua</string>
</dict></plist>
`, 0o600);
  } else if (action === "disable") {
    await rm(plist, { force: true });
    await rm(prompt, { force: true });
  } else if (action !== "status") {
    throw new Error("Usage: orr autostart enable|disable|status");
  }
  const read = async file => readFile(file, "utf8").catch(error => {
    if (error.code === "ENOENT") return false;
    throw error;
  });
  const script = await read(prompt);
  const enabled = Boolean(script && await read(plist));
  const mode = script && script.startsWith("#!/bin/sh\n# mode: apps_only\n") ? "apps_only" : "confirm_at_login";
  return { enabled, mode, plist, prompt };
}
