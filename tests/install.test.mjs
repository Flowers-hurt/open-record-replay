import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

test("install.sh runs from another directory and stops before linking on failure", async t => {
  const home = await mkdtemp(path.join(tmpdir(), "orr setup-"));
  t.after(() => rm(home, { recursive: true, force: true }));
  const repo = path.join(home, "local checkout");
  const bin = path.join(home, "bin");
  await mkdir(bin);
  await mkdir(path.join(repo, "bin"), { recursive: true });
  for (const file of ["install.sh", "package-lock.json", "bin/orr.js"]) {
    await copyFile(file, path.join(repo, file));
  }
  const stub = (name, script) => writeFile(path.join(bin, name), "#!/bin/sh\nset -eu\n" + script, { mode: 0o755 });
  await stub("swift", 'echo "Apple Swift version 5.10.1"');
  await stub("npm", `
    test -f ./install.sh
    echo "$*" >> "$HOME/steps"
    case "$1 $2" in
      "ci --no-audit") exit 0 ;;
      "run build:native") exit 42 ;;
      *) exit 99 ;;
    esac
  `);
  const result = spawnSync("/bin/sh", [path.join(repo, "install.sh")], {
    cwd: home, env: { ...process.env, HOME: home, PATH: bin + ":" + process.env.PATH }, encoding: "utf8"
  });
  assert.equal(result.status, 42, result.stderr);
  assert.equal(await readFile(path.join(home, "steps"), "utf8"), "ci --no-audit --no-fund\nrun build:native\n");
});
