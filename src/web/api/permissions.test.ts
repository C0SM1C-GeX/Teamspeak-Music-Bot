import express from "express";
import request from "supertest";
import pino from "pino";
import { describe, expect, it } from "vitest";
import type { BotManager } from "../../bot/manager.js";
import type { MusicProvider } from "../../music/provider.js";
import { createAuthRouter } from "./auth.js";
import { createBotRouter } from "./bot.js";
import { createMusicRouter } from "./music.js";
import { createPlayerRouter } from "./player.js";

function consoleApp(role: "admin" | "member") {
  const app = express();
  const logger = pino({ level: "silent" });
  const bot = { getStatus: () => ({ id: "one" }), executeCommand: async () => "paused" };
  const manager = {
    getAllBots: () => [bot], getBot: () => bot,
    getBotConfig: () => ({ serverPassword: "private" }),
  } as unknown as BotManager;
  const provider = {
    platform: "qq", getAuthStatus: async () => ({ loggedIn: true, nickname: "private" }),
  } as unknown as MusicProvider;
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = { id: "user", username: "test", role };
    next();
  });
  app.use("/bot", createBotRouter(manager, { idleTimeoutMinutes: 10 } as any, "", logger, {} as any, {} as any));
  app.use("/music", createMusicRouter(provider, provider, logger));
  app.use("/auth", createAuthRouter(provider, provider, logger));
  app.use("/player", createPlayerRouter(manager, logger));
  return request(app);
}

describe("console permissions", () => {
  const member = consoleApp("member");
  it.each([
    ["get", "/bot/one/config"], ["get", "/bot/settings"], ["post", "/bot/settings"],
    ["post", "/bot"], ["put", "/bot/one"], ["delete", "/bot/one"],
    ["post", "/bot/one/start"], ["post", "/bot/one/stop"],
    ["put", "/bot/one/avatar"], ["delete", "/bot/one/avatar"],
    ["get", "/player/one/profile"], ["put", "/player/one/profile"],
    ["get", "/music/quality"], ["post", "/music/quality"],
    ["post", "/auth/qrcode"], ["get", "/auth/qrcode/status"], ["post", "/auth/sms/send"],
    ["post", "/auth/sms/verify"], ["post", "/auth/cookie"], ["post", "/auth/logout"],
  ] as const)("denies member %s %s", async (method, path) => {
    await member[method](path).send({}).expect(403, { error: "forbidden" });
  });

  it("permits choosing a bot and playback, exposing only source availability", async () => {
    await member.get("/bot").expect(200, { bots: [{ id: "one" }] });
    await member.get("/bot/one").expect(200, { id: "one" });
    await member.post("/player/one/pause").expect(200, { message: "paused" });
    await member.get("/auth/status").expect(200, { platform: "qq", loggedIn: true });
  });

  it("keeps configuration and source details available to admins", async () => {
    const admin = consoleApp("admin");
    await admin.get("/bot/settings").expect(200, { idleTimeoutMinutes: 10 });
    await admin.get("/bot/one/config").expect(200, { serverPassword: "private" });
    expect((await admin.get("/auth/status")).body.nickname).toBe("private");
  });
});
