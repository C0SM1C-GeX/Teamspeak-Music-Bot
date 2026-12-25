import express from "express";
import pino from "pino";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import type { MusicProvider } from "../../music/provider.js";
import type { CookieStore } from "../../music/auth.js";
import { createAuthRouter } from "./auth.js";

function createHarness() {
  const makeProvider = () =>
    ({
      platform: "netease",
      setCookie: vi.fn(),
      getCookie: vi.fn(() => ""),
    }) as unknown as MusicProvider & { setCookie: ReturnType<typeof vi.fn> };
  const netease = makeProvider();
  const qq = makeProvider();
  const cookieStore: CookieStore = {
    save: vi.fn(),
    load: vi.fn(() => ""),
  };
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = { id: "admin", username: "owner", role: "admin" };
    next();
  });
  app.use(
    "/api/auth",
    createAuthRouter(
      netease,
      qq,
      pino({ level: "silent" }),
      cookieStore,
    ),
  );
  return { app, netease, qq, cookieStore };
}

describe("auth logout route", () => {
  it.each(["netease", "qq"] as const)(
    "clears the in-memory cookie and persisted cookie for %s",
    async (platform) => {
      const { app, netease, qq, cookieStore } = createHarness();
      const res = await request(app).post("/api/auth/logout").send({ platform });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ success: true });
      expect((platform === "qq" ? qq : netease).setCookie).toHaveBeenCalledWith("");
      expect(cookieStore.save).toHaveBeenCalledWith(platform, "");
    },
  );

  it.each([undefined, "other"])(
    "rejects unsupported platform %s without clearing any cookie",
    async (platform) => {
      const { app, netease, qq, cookieStore } = createHarness();
      const res = await request(app).post("/api/auth/logout").send({ platform });

      expect(res.status).toBe(400);
      expect(netease.setCookie).not.toHaveBeenCalled();
      expect(qq.setCookie).not.toHaveBeenCalled();
      expect(cookieStore.save).not.toHaveBeenCalled();
    },
  );
});
