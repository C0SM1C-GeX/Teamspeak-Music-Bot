import { spawn, spawnSync, type SpawnSyncReturns } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const projectRoot = resolve(import.meta.dirname, "..");
const describeWindows = process.platform === "win32" ? describe : describe.skip;
const powershell = join(
  process.env.SystemRoot ?? "C:\\Windows",
  "System32",
  "WindowsPowerShell",
  "v1.0",
  "powershell.exe"
);
const helper = join(projectRoot, "scripts", "install-node.ps1");

function escapePowerShellSingleQuoted(value: string): string {
  return value.replace(/'/g, "''");
}

function runPowerShell(args: string[], timeout = 120_000): SpawnSyncReturns<string> {
  return spawnSync(powershell, ["-NoLogo", "-NoProfile", "-NonInteractive", ...args], {
    encoding: "utf8",
    timeout,
    windowsHide: true,
  });
}

interface AsyncResult {
  status: number | null;
  stdout: string;
  stderr: string;
  error?: Error;
}

function runPowerShellAsync(args: string[], timeout = 120_000): Promise<AsyncResult> {
  return new Promise((resolveRun) => {
    const child = spawn(powershell, ["-NoLogo", "-NoProfile", "-NonInteractive", ...args], {
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (result: AsyncResult): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolveRun(result);
    };
    const timer = setTimeout(() => {
      child.kill();
      finish({ status: null, stdout, stderr, error: new Error(`PowerShell timed out after ${timeout}ms`) });
    }, timeout);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", (error) => finish({ status: null, stdout, stderr, error }));
    child.on("close", (code) => finish({ status: code, stdout, stderr }));
  });
}

describeWindows("Windows install-node.ps1", () => {
  let root = "";
  let zipBytes: Buffer;
  let zipSha256 = "";
  let server: Server;
  let baseUrl = "";
  const version = process.versions.node;

  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), "tsmb-node-installer-test-"));
    const archiveParent = join(root, "archive");
    const archiveRoot = join(archiveParent, `node-v${version}-win-x64`);
    const zipPath = join(root, "node-fixture.zip");
    mkdirSync(archiveRoot, { recursive: true });
    // The official archive contains deep npm paths that exceed MAX_PATH once
    // extracted; Expand-Archive in Windows PowerShell 5.1 fails on these.
    const deepDir = join(
      archiveRoot,
      "node_modules",
      "npm",
      "node_modules",
      "@npmcli",
      "metavuln-calculator",
      "node_modules",
      "pacote",
      "lib",
      "util",
      "long-path-segment-one",
      "long-path-segment-two"
    );
    mkdirSync(deepDir, { recursive: true });
    writeFileSync(join(deepDir, "tar-create-options.js"), "// long-path extraction fixture\n");

    // Reuse the running Node binary as a small, genuinely executable fixture.
    const linkResult = spawnSync(
      "powershell.exe",
      [
        "-NoLogo",
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `New-Item -ItemType HardLink -Path '${escapePowerShellSingleQuoted(join(archiveRoot, "node.exe"))}' -Target '${escapePowerShellSingleQuoted(process.execPath)}' | Out-Null`,
      ],
      { encoding: "utf8", timeout: 30_000 }
    );
    if (linkResult.status !== 0) {
      throw new Error(`Could not link Node fixture: ${linkResult.stdout}\n${linkResult.stderr}`);
    }

    const zipResult = runPowerShell([
      "-Command",
      [
        "Add-Type -AssemblyName System.IO.Compression.FileSystem",
        `[System.IO.Compression.ZipFile]::CreateFromDirectory('${escapePowerShellSingleQuoted(archiveRoot)}', '${escapePowerShellSingleQuoted(zipPath)}', [System.IO.Compression.CompressionLevel]::Fastest, $true)`,
      ].join("; "),
    ]);
    if (zipResult.status !== 0) {
      throw new Error(`Could not create zip fixture: ${zipResult.stdout}\n${zipResult.stderr}`);
    }

    zipBytes = readFileSync(zipPath);
    zipSha256 = createHash("sha256").update(zipBytes).digest("hex");
    server = createServer((request, response) => {
      if (request.url === "/node.zip" || request.url === "/corrupt.zip") {
        response.writeHead(200, {
          "Content-Type": "application/zip",
          "Content-Length": zipBytes.length,
        });
        response.end(zipBytes);
      } else {
        response.writeHead(404);
        response.end("not found");
      }
    });
    await new Promise<void>((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }, 120_000);

  afterAll(async () => {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    if (root) rmSync(root, { recursive: true, force: true });
  });

  it("downloads, verifies and installs Node from the fallback when the primary download fails", async () => {
    const installDir = join(root, "fallback-install");
    const result = await runPowerShellAsync([
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      helper,
      "-MinMajor",
      "20",
      "-Version",
      version,
      "-Sha256",
      zipSha256,
      "-DownloadUrl",
      `${baseUrl}/missing.zip`,
      "-FallbackUrl",
      `${baseUrl}/node.zip`,
      "-InstallDir",
      installDir,
    ]);
    const transcript = `exit=${result.status}\nSTDOUT:\n${result.stdout}\nSTDERR:\n${result.stderr}`;

    expect(result.error, transcript).toBeUndefined();
    expect(result.status, transcript).toBe(0);
    expect(existsSync(join(installDir, "node.exe")), transcript).toBe(true);
    const installedVersion = spawnSync(join(installDir, "node.exe"), ["--version"], {
      encoding: "utf8",
      timeout: 30_000,
      windowsHide: true,
    });
    expect(installedVersion.stdout.trim()).toBe(`v${version}`);
  }, 150_000);

  it("rejects an archive whose SHA-256 does not match and leaves no node.exe behind", async () => {
    const installDir = join(root, "corrupt-install");
    const result = await runPowerShellAsync([
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      helper,
      "-MinMajor",
      "20",
      "-Version",
      version,
      "-Sha256",
      "0".repeat(64),
      "-DownloadUrl",
      `${baseUrl}/corrupt.zip`,
      "-FallbackUrl",
      `${baseUrl}/missing.zip`,
      "-InstallDir",
      installDir,
    ]);
    const transcript = `exit=${result.status}\nSTDOUT:\n${result.stdout}\nSTDERR:\n${result.stderr}`;

    expect(result.error, transcript).toBeUndefined();
    expect(result.status, transcript).not.toBe(0);
    expect(existsSync(join(installDir, "node.exe")), transcript).toBe(false);
    expect(transcript).toMatch(/SHA-?256|checksum/i);
  }, 120_000);
});
