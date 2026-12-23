import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  existsSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const projectRoot = resolve(import.meta.dirname, "..");
const describeWindows = process.platform === "win32" ? describe : describe.skip;

describeWindows("Windows setup.bat Node bootstrap", () => {
  let sandbox: string | undefined;

  afterEach(() => {
    if (sandbox && process.env.TSMB_KEEP_TEST_SANDBOX) {
      console.log(`kept sandbox: ${sandbox}`);
    } else if (sandbox) {
      rmSync(sandbox, { recursive: true, force: true });
    }
    sandbox = undefined;
  });

  it("auto-installs Node and continues setup when node is not on PATH", () => {
    sandbox = mkdtempSync(join(tmpdir(), "tsmb-setup-test-"));
    const projectDir = join(sandbox, "project");
    const scriptsDir = join(projectDir, "scripts");
    const localAppData = join(sandbox, "localappdata");
    const installDir = join(localAppData, "Programs", "TSMusicBot", "nodejs");
    const marker = join(sandbox, "installer-called.txt");
    const npmLog = join(sandbox, "npm-calls.txt");

    mkdirSync(scriptsDir, { recursive: true });
    mkdirSync(join(projectDir, "web", "dist"), { recursive: true });
    mkdirSync(join(projectDir, "dist"), { recursive: true });
    mkdirSync(localAppData, { recursive: true });
    mkdirSync(installDir, { recursive: true });
    cpSync(join(projectRoot, "scripts", "setup.bat"), join(scriptsDir, "setup.bat"));
    cpSync(
      join(projectRoot, "scripts", "download-binaries.mjs"),
      join(scriptsDir, "download-binaries.mjs")
    );
    writeFileSync(join(projectDir, "package.json"), "{}");
    writeFileSync(join(projectDir, "web", "package.json"), "{}");
    try {
      linkSync(process.execPath, join(installDir, "node.exe"));
    } catch {
      copyFileSync(process.execPath, join(installDir, "node.exe"));
    }

    // Stub only the external installer and npm work. setup.bat itself runs for real.
    const stubInstaller = [
      "param(",
      "  [int]$MinMajor,",
      "  [string]$InstallDir,",
      "  [switch]$PersistPath,",
      "  [string]$LogPath",
      ")",
      "Set-Content -LiteralPath $env:TSMB_TEST_INSTALL_CALLED -Encoding ASCII -Value @(",
      '  "MinMajor=$MinMajor",',
      '  "InstallDir=$InstallDir",',
      '  "PersistPath=$PersistPath"',
      ")",
      "New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null",
      "$npmLines = @(",
      "  '@echo off',",
      "  'echo npm %*>> \"%TSMB_TEST_NPM_LOG%\"',",
      "  'exit /b 0'",
      ")",
      "Set-Content -LiteralPath (Join-Path $InstallDir 'npm.cmd') -Encoding ASCII -Value $npmLines",
      "if ($LogPath) { Add-Content -LiteralPath $LogPath -Encoding UTF8 -Value '[test] stub installer completed' }",
      "exit 0",
    ].join("\n");
    writeFileSync(join(scriptsDir, "install-node.ps1"), stubInstaller);

    const systemRoot = process.env.SystemRoot ?? "C:\\Windows";
    const env: NodeJS.ProcessEnv = { ...process.env };
    for (const key of Object.keys(env)) {
      if (key.toLowerCase() === "path") delete env[key];
    }
    env.PATH = [
      join(systemRoot, "System32"),
      systemRoot,
      join(systemRoot, "System32", "WindowsPowerShell", "v1.0"),
    ].join(";");
    env.LOCALAPPDATA = localAppData;
    env.TSMB_TEST_INSTALL_CALLED = marker;
    env.TSMB_TEST_NPM_LOG = npmLog;

    const result = spawnSync(
      process.env.ComSpec ?? "cmd.exe",
      ["/d", "/c", "scripts\\setup.bat < nul"],
      { cwd: projectDir, env, encoding: "utf8", timeout: 60_000, windowsHide: true }
    );
    const transcript = `exit=${result.status}\nSTDOUT:\n${result.stdout}\nSTDERR:\n${result.stderr}`;

    expect(result.error, transcript).toBeUndefined();
    expect(result.status, transcript).toBe(0);
    expect(existsSync(marker), transcript).toBe(true);
    const installerCall = readFileSync(marker, "utf8");
    expect(installerCall).toContain("MinMajor=20");
    expect(installerCall).toContain(`InstallDir=${installDir}`);
    expect(installerCall).toContain("PersistPath=True");
    expect(existsSync(join(installDir, "node.exe"))).toBe(true);
    expect(readFileSync(npmLog, "utf8")).toContain("npm install --registry=");
    expect(readFileSync(npmLog, "utf8")).toContain("npm run build");
    expect(readFileSync(join(projectDir, "setup.log"), "utf8")).toContain("Setup completed successfully");
  }, 90_000);
});
