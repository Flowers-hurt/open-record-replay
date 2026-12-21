import { spawnSync } from "node:child_process";
import { open } from "node:fs/promises";

// macOS lockf locks the open directory descriptor shared with the child.
// Closing it releases the lock even on process exit. No lock file is left behind.
export async function withCheckoutLock(root, action) {
  const dir = await open(root, "r");
  try {
    const lock = spawnSync("/usr/bin/lockf", ["-t", "0", "3"], {
      stdio: ["ignore", "ignore", "pipe", dir.fd]
    });
    if (lock.status === 75) throw new Error("录制器正在启动或更新正在进行，请稍后重试。");
    if (lock.status !== 0) throw new Error("无法锁定安装目录，请检查 macOS lockf 支持。");
    return await action();
  } finally {
    await dir.close();
  }
}
