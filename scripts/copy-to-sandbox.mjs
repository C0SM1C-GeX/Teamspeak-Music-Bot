import { execFileSync } from "node:child_process";
import {
  closeSync, copyFileSync, lstatSync, mkdirSync, openSync, readdirSync, realpathSync, renameSync, rmSync,
} from "node:fs";
import { extname, join, resolve } from "node:path";

const directory = resolve(import.meta.dirname, "../../SandBox");
const home = join(directory, "TSMusicBot");
const builds = new Map([[".exe", "TSMusicBot.exe"], [".run", "TSMusicBot-linux-x64.run"]]);
const sources = process.argv[2]
  ? [resolve(process.argv[2])]
  : [...builds.values()].map(name => resolve(import.meta.dirname, "../bin", name));

function checkInstance() {
  const stat = lstatSync(home, { throwIfNoEntry: false });
  if (!stat) return false;
  const marker = join(home, "app", ".tsmusicbot-build");
  if (!stat.isDirectory() || realpathSync(home) !== join(realpathSync(directory), "TSMusicBot") ||
      !lstatSync(marker, { throwIfNoEntry: false })?.isFile() || lstatSync(join(home, "app")).isSymbolicLink()) {
    throw new Error("无法确认沙盒测试目录，已停止更新：" + home);
  }
  const lock = join(home, ".lock");
  if (lstatSync(lock, { throwIfNoEntry: false })) {
    try {
      // The Windows launcher uses FileShare.None; the Linux launcher uses flock.
      if (process.platform === "win32") closeSync(openSync(lock, "r+"));
      else execFileSync("flock", ["-n", lock, "true"]);
    } catch {
      throw new Error("沙盒被占用，请关闭测试程序后重新同步。");
    }
  }
  return true;
}

mkdirSync(directory, { recursive: true });
if (lstatSync(directory).isSymbolicLink()) throw new Error("拒绝清理链接目录：" + directory);
const updates = sources.map(source => {
  const extension = extname(source).toLowerCase();
  const name = builds.get(extension);
  if (!name) throw new Error("不支持的安装包：" + source);
  const target = join(directory, name);
  return { source, target, extension, staging: target + "." + process.pid + ".tmp" };
});
try {
  for (const { source, staging } of updates) copyFileSync(source, staging);
  const reset = checkInstance();
  for (const { staging, target } of updates) renameSync(staging, target);
  if (reset) rmSync(home, { recursive: true, maxRetries: 5 });
  for (const file of readdirSync(directory, { withFileTypes: true })) {
    if (!file.isFile()) continue;
    const oldBuild = /^TSMusicBot-v\d+\.\d+\.\d+(?:-[\w.-]+)?-(?:windows-x64\.exe|linux-x64\.run)$/i;
    if (oldBuild.test(file.name) && updates.some(update => update.extension === extname(file.name).toLowerCase())) {
      rmSync(join(directory, file.name));
    }
  }
  console.log("SandBox:", directory);
} finally {
  for (const { staging } of updates) rmSync(staging, { force: true });
}
