import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { takeScreenshot } from "../packages/core-engine/src/screenshot.mjs";
import { main } from "../packages/cli/src/index.mjs";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
async function temporary(t) {
  const out = await mkdtemp(path.join(tmpdir(), "orr screenshot-"));
  t.after(() => rm(out, { recursive: true, force: true }));
  return out;
}

test("screenshots follow local midnight and never overwrite concurrent captures", async t => {
  const out = await temporary(t);
  const capture = (file, display) => {
    assert.equal(display, 2);
    return writeFile(file, png);
  };
  const take = date => takeScreenshot({ out, display: "2" }, { capture, now: () => date });
  const same = () => take(new Date(2026, 0, 2, 23, 59, 59));
  const results = await Promise.all([same(), same(), same()]);
  const dir = path.join(out, "screenshots", "2026-01-02");
  assert.deepEqual(results.map(r => r.path).sort(), ["", "_001", "_002"].map(suffix =>
    path.join(dir, "screenshot_2026-01-02_23-59-59" + suffix + ".png")));
  assert.equal((await readdir(dir)).length, 3);
  for (const result of results) assert.deepEqual(await readFile(result.path), png);
  const next = await take(new Date(2026, 0, 3, 0, 0, 1));
  assert.equal(next.path, path.join(out, "screenshots", "2026-01-03", "screenshot_2026-01-03_00-00-01.png"));
});

test("bad displays and failed captures leave no screenshot", async t => {
  const out = await temporary(t);
  for (const value of ["0", "-1", "1.2", "abc"]) {
    await assert.rejects(main(["screenshot","take","--out",out,"--display",value]), /--display/);
  }
  const now = () => new Date(2026, 5, 1);
  await assert.rejects(takeScreenshot({ out }, { now, capture: async () => { throw new Error("denied"); } }), /denied/);
  await assert.rejects(takeScreenshot({ out }, { now, capture: file => writeFile(file, "bad") }), /PNG/);
  assert.deepEqual(await readdir(path.join(out, "screenshots", "2026-06-01")), []);
});
