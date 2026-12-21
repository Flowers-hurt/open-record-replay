import { execFile, spawn } from "node:child_process";
import { realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execute = promisify(execFile);
const packageDir = fileURLToPath(new URL("../../platform-macos/", import.meta.url));

export async function resolveBinary() {
  const file = path.join(packageDir, ".build/debug/orr-platform-macos");
  try {
    return await realpath(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await execute("swift", ["build", "--package-path", packageDir], { timeout: 120000 });
    return realpath(file);
  }
}

export async function nativeRequest(args, binary) {
  binary ??= await resolveBinary();
  try {
    const { stdout } = await execute(binary, args, { timeout: 120000 });
    return JSON.parse(stdout);
  } catch (error) {
    // Swift returns structured screenshot errors together with a nonzero exit code.
    if (error.code === 1 && error.stdout?.trim()) {
      const response = JSON.parse(error.stdout);
      if (response.error) return response;
    }
    throw error;
  }
}

export async function nativePermissions({ request = false, screen = false } = {}) {
  const binary = await resolveBinary();
  const action = request ? (screen ? "screen-request" : "permissions-request") : "permissions-check";
  const result = await nativeRequest([action], binary);
  if (screen) {
    result.instructions = result.screenCaptureTrusted ? [] :
      ["请在系统设置中为实际启动命令的终端或宿主开启屏幕录制权限，然后重新检查。"];
  }
  return { ...result, executable: binary, launcher: process.execPath, requested: request };
}

export function waitForReady(child, timeout = 15000) {
  return new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish(new Error("Recorder startup timed out"));
    }, timeout);
    function finish(error) {
      clearTimeout(timer);
      child.off("error", finish);
      child.off("close", onClose);
      child.stdout.off("data", onData);
      if (error) reject(error);
      else resolve();
    }
    function onClose(code) {
      finish(new Error("Recorder exited before startup: " + code));
    }
    function onData(chunk) {
      output += chunk;
      if (output.startsWith("ready\n")) finish();
    }
    child.once("error", finish);
    child.once("close", onClose);
    child.stdout.on("data", onData);
  });
}

export async function launchRecorder(binary, state, events, manifest, appsOnly = false) {
  const child = spawn(binary, [appsOnly ? "record-apps" : "record", "--session", state, "--events", events, "--manifest", manifest],
    { detached: true, stdio: ["ignore", "pipe", "ignore"] });
  try {
    await waitForReady(child);
  } finally {
    child.stdout.destroy();
    child.unref();
  }
}
