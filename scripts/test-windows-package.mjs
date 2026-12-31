import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const build = process.argv[2] ? resolve(process.argv[2]) : resolve(import.meta.dirname, "../bin/TSMusicBot.exe");
assert.ok(existsSync(build), "Run npm run package:win first.");
const sandbox = mkdtempSync(resolve(import.meta.dirname, "../bin/部署 测试-"));
const exe = join(sandbox, "TSMusicBot.exe");
const home = join(sandbox, "TSMusicBot");
const app = join(home, "app");
const config = join(home, "config.json");
const system = join(process.env.SystemRoot, "System32");
const env = { ...process.env, LOCALAPPDATA: sandbox };
for (const key in env) {
  if (key.toLowerCase() === "path") delete env[key];
}
env.PATH = system;
const options = { cwd: resolve(import.meta.dirname, ".."), env, windowsHide: true, encoding: "utf8" };

function install(expectedStatus = 0) {
  const result = spawnSync(exe, ["--install-only"], { ...options, timeout: 90000 });
  if (result.status !== expectedStatus) console.error(result.stdout, result.stderr);
  assert.equal(result.status, expectedStatus, result.error?.message ?? result.stdout + result.stderr);
}

async function freePort() {
  const server = createServer().listen(0);
  await once(server, "listening");
  const { port } = server.address();
  server.close();
  return port;
}

try {
  copyFileSync(build, exe);
  install();
  for (const item of ["data", "config.json", "app/data", "app/config.json", "app/.env"]) {
    assert.ok(!existsSync(join(home, item)), "Unexpected private files: " + item);
  }
  const marker = join(app, ".tsmusicbot-build");
  const stamp = statSync(marker).mtimeMs;
  const webPort = await freePort();
  const ports = { webPort, neteaseApiPort: await freePort(), qqMusicApiPort: await freePort() };
  writeFileSync(config, JSON.stringify(ports));
  // An unusable system temp directory must not block the embedded music APIs.
  const bot = spawn(exe, ["--no-browser"], { ...options, env: { ...env, TEMP: config, TMP: config } });
  const closed = once(bot, "close");
  let logs = "";
  bot.stdout.on("data", chunk => { logs += chunk; });
  bot.stderr.on("data", chunk => { logs += chunk; });
  try {
    const base = "http://127.0.0.1:" + webPort;
    for (let i = 0; i < 120 && !logs.includes("TSMusicBot started") && bot.exitCode === null; i++) {
      await delay(250);
    }
    assert.match(logs, /TSMusicBot started/, logs);
    assert.match(logs, /NetEase Cloud Music API started/);
    assert.ok(existsSync(join(home, "tmp", "anonymous_token")));
    assert.match(logs, /QQ Music API started/);
    const health = await (await fetch(base + "/api/health")).json();
    assert.equal(health.status, "ok");
    assert.equal(health.version, JSON.parse(readFileSync(join(app, "package.json"), "utf8")).version);
    assert.equal((await (await fetch(base + "/api/session/needs-setup")).json()).needsSetup, true);
    assert.match(await (await fetch(base + "/first-run")).text(), /<title>TSMusicBot<\/title>/);
    const setup = await fetch(base + "/api/session/setup", {
      method: "POST", headers: { "Content-Type": "application/json", Origin: base },
      body: JSON.stringify({ username: "owner", password: crypto.randomUUID().slice(0, 16) }),
    });
    assert.equal(setup.status, 200);
    assert.equal((await setup.json()).role, "admin");
    const cookie = setup.headers.get("set-cookie").split(";")[0];
    const bots = await fetch(base + "/api/bot", { headers: { Cookie: cookie } });
    assert.deepEqual(await bots.json(), { bots: [] });
    const register = await fetch(base + "/api/session/register", {
      method: "POST", headers: { "Content-Type": "application/json", Origin: base },
      body: JSON.stringify({ username: "listener", password: crypto.randomUUID().slice(0, 6), role: "admin" }),
    });
    assert.equal(register.status, 201);
    assert.equal((await register.json()).role, "member");
    const member = register.headers.get("set-cookie").split(";")[0];
    assert.equal((await fetch(base + "/api/bot/settings", { headers: { Cookie: member } })).status, 403);
    assert.equal(statSync(marker).mtimeMs, stamp);
    install(1); // An active instance must block re-deployment.
  } finally {
    if (bot.pid && bot.exitCode === null) {
      spawnSync(join(system, "taskkill.exe"), ["/PID", String(bot.pid), "/T", "/F"], { windowsHide: true });
    }
    await closed;
  }

  const db = join(home, "data", "tsmusicbot.db");
  const original = readFileSync(db);
  // A folder without the launcher's marker must never be replaced.
  renameSync(marker, marker + ".saved");
  install(1);
  assert.equal(statSync(marker + ".saved").mtimeMs, stamp);
  renameSync(marker + ".saved", marker);
  writeFileSync(marker, "prior-build");
  install();
  assert.notEqual(readFileSync(marker, "utf8"), "prior-build");
  assert.deepEqual(readFileSync(db), original);
  assert.equal(JSON.parse(readFileSync(config, "utf8")).webPort, webPort);
  console.log("Windows deployment, startup, web console, instance lock and update passed.");
} finally {
  rmSync(sandbox, { recursive: true, force: true, maxRetries: 5 });
}
