import { copyFileSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { basename, join, resolve } from "node:path";

const source = resolve(process.argv[2]);
const directory = resolve(import.meta.dirname, "../../SandBox");
const target = join(directory, basename(source));
if (source !== target) {
  mkdirSync(directory, { recursive: true });
  const staging = target + "." + process.pid + ".tmp";
  try {
    copyFileSync(source, staging);
    renameSync(staging, target);
  } finally {
    rmSync(staging, { force: true });
  }
  console.log("SandBox:", target);
}
