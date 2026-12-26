import { afterEach, expect, it } from "vitest";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "tsmb-copy-"));
  roots.push(root);
  const box = join(root, "SandBox");
  const scripts = join(root, "project", "scripts");
  mkdirSync(scripts, { recursive: true });
  mkdirSync(join(box, "TSMusicBot", "app"), { recursive: true });
  const script = join(scripts, "copy-to-sandbox.mjs");
  copyFileSync(join(import.meta.dirname, "copy-to-sandbox.mjs"), script);
  const run = (name: string) => spawnSync(process.execPath, [script, join(root, name)], { encoding: "utf8" });
  return { root, box, run };
}

it("keeps one current build per platform and resets only the test instance", () => {
  const { root, box, run } = fixture();
  const win = "TSMusicBot-v0.2.0-windows-x64.exe";
  const linux = "TSMusicBot-linux-x64.run";
  writeFileSync(join(root, win), "windows");
  writeFileSync(join(root, linux), "linux");
  writeFileSync(join(box, "TSMusicBot", "app", ".tsmusicbot-build"), "test");
  writeFileSync(join(box, "TSMusicBot", "config.json"), "test");
  writeFileSync(join(box, "TSMusicBot-v0.1.0-windows-x64.exe"), "old");
  writeFileSync(join(box, "TSMusicBot-v0.1.0-linux-x64.run"), "old");
  writeFileSync(join(box, "notes.txt"), "keep");
  expect(run(win).status).toBe(0);
  expect(run(linux).status).toBe(0);
  expect(readdirSync(box).sort()).toEqual([linux, "TSMusicBot.exe", "notes.txt"]);
  expect(readFileSync(join(box, "TSMusicBot.exe"), "utf8")).toBe("windows");
  expect(readFileSync(join(box, linux), "utf8")).toBe("linux");
});

it("leaves an unmarked directory and previous build intact on failure", () => {
  const { root, box, run } = fixture();
  writeFileSync(join(box, "TSMusicBot.exe"), "previous");
  writeFileSync(join(root, "TSMusicBot.exe"), "new");
  expect(run("TSMusicBot.exe").status).not.toBe(0);
  expect(readFileSync(join(box, "TSMusicBot.exe"), "utf8")).toBe("previous");
  expect(readdirSync(join(box, "TSMusicBot"))).toEqual(["app"]);
});

it("keeps test data when the incoming build is missing", () => {
  const { box, run } = fixture();
  writeFileSync(join(box, "TSMusicBot", "app", ".tsmusicbot-build"), "test");
  writeFileSync(join(box, "TSMusicBot", "config.json"), "keep");
  expect(run("TSMusicBot.exe").status).not.toBe(0);
  expect(readFileSync(join(box, "TSMusicBot", "config.json"), "utf8")).toBe("keep");
  expect(readdirSync(box)).toEqual(["TSMusicBot"]);
});
