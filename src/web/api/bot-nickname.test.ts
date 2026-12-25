import { afterEach, beforeEach, describe, expect, it } from "vitest";
import express from "express";
import pino from "pino";
import request from "supertest";
import { BotManager } from "../../bot/manager.js";
import {
  createDatabase,
  type BotDatabase,
} from "../../data/database.js";
import { createBotRouter } from "./bot.js";

describe("bot router TeamSpeak nickname validation", () => {
  let botDb: BotDatabase;
  let manager: BotManager;
  let app: express.Express;

  beforeEach(() => {
    botDb = createDatabase(":memory:");
    const logger = pino({ level: "silent" });
    const config = { idleTimeoutMinutes: 0 } as any;
    const provider = {} as any;
    const avatarStore = {} as any;
    manager = new BotManager(
      provider,
      provider,
      botDb,
      config,
      logger,
      avatarStore,
    );
    app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      req.user = { id: "admin", username: "owner", role: "admin" };
      next();
    });
    app.use(
      "/api/bot",
      createBotRouter(manager, config, "", logger, botDb, avatarStore),
    );
  });

  afterEach(() => {
    manager.shutdown();
    botDb.close();
  });

  it("rejects creating a bot with a 2-character nickname", async () => {
    const res = await request(app).post("/api/bot").send({
      name: "测试",
      serverAddress: "127.0.0.1",
      serverPort: 9987,
      nickname: "测试",
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain("3–30 个字符");
    expect(res.body.error).toContain("当前 2 个字符");
    expect(botDb.getBotInstances()).toHaveLength(0);
  });

  it("creates and updates a bot with a valid Chinese nickname", async () => {
    const createRes = await request(app).post("/api/bot").send({
      name: "测试",
      serverAddress: "127.0.0.1",
      serverPort: 9987,
      nickname: "测试机",
    });
    expect(createRes.status).toBe(201);

    const created = botDb.getBotInstances()[0]!;
    const updateRes = await request(app)
      .put(`/api/bot/${created.id}`)
      .send({ ...created, nickname: "测试机器人" });
    expect(updateRes.status).toBe(200);
    expect(botDb.getBotInstances()[0]!.nickname).toBe("测试机器人");
  });

  it("rejects updating a nickname to an invalid value", async () => {
    const created = await manager.createBot({
      name: "测试",
      serverAddress: "127.0.0.1",
      serverPort: 9987,
      nickname: "测试机",
    });

    const res = await request(app)
      .put(`/api/bot/${created.id}`)
      .send({ ...botDb.getBotInstances()[0], nickname: "测试" });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain("当前 2 个字符");
    expect(botDb.getBotInstances()[0]!.nickname).toBe("测试机");
  });

  it("refuses to start an already-saved invalid nickname and explains the fix", async () => {
    const created = await manager.createBot({
      name: "测试",
      serverAddress: "127.0.0.1",
      serverPort: 9987,
      nickname: "测试机",
    });
    // Simulate a bot saved by an older version before validation existed.
    botDb.saveBotInstance({
      ...botDb.getBotInstances()[0]!,
      nickname: "测试",
    });

    const res = await request(app).post(`/api/bot/${created.id}/start`).send();
    expect(res.status).toBe(400);
    expect(res.body.error).toContain("3–30 个字符");
    expect(res.body.error).toContain("请先在“编辑机器人”中修改昵称后再启动");
  });
});
