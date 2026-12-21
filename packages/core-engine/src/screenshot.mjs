import { nativeRequest } from "./nativeRecorder.mjs";
import { chmod, copyFile, constants, mkdtemp, open, rm } from "node:fs/promises";
import path from "node:path";
import { ensureDir, localDay, resolveRunRoot } from "./store.mjs";

async function captureDisplay(file, display) {
  const result = await nativeRequest(["screenshot", "--display", String(display), "--output", file]);
  if (result.error === "permissionRequired") {
    throw new Error("请运行 node bin/orr.js permissions request --screen，为当前终端或启动应用授予屏幕录制权限。");
  }
  if (result.error === "displayUnavailable") throw new Error("显示器编号不存在");
  if (result.status !== "saved") throw new Error("截图失败 " + (result.error ?? "未知原因"));
}

export async function takeScreenshot({ out = "runs", display = "1" } = {},
  { capture = captureDisplay, now = () => new Date() } = {}) {
  if (!/^[1-9]\d*$/.test(display) || !Number.isSafeInteger(Number(display))) {
    throw new Error("--display 需要从 1 开始的显示器编号");
  }
  const date = now();
  const day = localDay(date);
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map(n => String(n).padStart(2, "0")).join("-");
  const dir = path.join(resolveRunRoot(out), "screenshots", day);
  await ensureDir(dir);
  const temp = await mkdtemp(path.join(dir, ".capture-"));
  const file = path.join(temp, "screen.png");
  try {
    await capture(file, Number(display));
    const handle = await open(file, "r");
    try {
      const header = Buffer.alloc(24);
      await handle.read(header, 0, header.length, 0);
      if (header.toString("hex", 0, 8) !== "89504e470d0a1a0a" ||
          header.toString("ascii", 12, 16) !== "IHDR" ||
          !header.readUInt32BE(16) || !header.readUInt32BE(20)) {
        throw new Error("截图未生成有效的 PNG 图像");
      }
    } finally {
      await handle.close();
    }
    await chmod(file, 0o600);
    // Exclusive creation also protects simultaneous calls from different terminals.
    for (let index = 0; ; index++) {
      const suffix = index ? "_" + String(index).padStart(3, "0") : "";
      const target = path.join(dir, `screenshot_${day}_${time}${suffix}.png`);
      try {
        await copyFile(file, target, constants.COPYFILE_EXCL);
        return { path: target, day, display: Number(display), captured_at: date.toISOString() };
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
      }
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
