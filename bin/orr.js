#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { updateCheckout } from "../packages/cli/src/update.mjs";
import { main } from "../packages/cli/src/index.mjs";

// npm links the executable as "orr". Direct node invocations keep cwd defaults.
const root = fileURLToPath(new URL("../", import.meta.url));
const linked = path.basename(process.argv[1]) === "orr";

async function run() {
  const args = process.argv.slice(2);
  if (args[0] === "update") {
    try {
      if (args.length !== 1) throw new Error("Usage: orr update");
      console.log((await updateCheckout(root)).message);
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
    return;
  }
  await main(args, linked ? root : undefined);
  if (linked && process.env.ORR_NO_UPDATE !== "1") {
    try {
      console.error((await updateCheckout(root)).message);
    } catch (error) {
      console.error("orr 更新提示：" + error.message);
    }
  }
}

run().catch((error) => {
  if (error?.name === "RecorderPermissionError") {
    console.error(JSON.stringify({
      error: error.name,
      message: error.message,
      permissions: error.permissions
    }, null, 2));
    process.exitCode = 1;
    return;
  }
  console.error(error?.stack || error?.message || String(error));
  process.exitCode = 1;
});
