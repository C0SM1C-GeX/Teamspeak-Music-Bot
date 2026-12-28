import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import pino from "pino";
import request from "supertest";
import type { BotInstance } from "../../bot/instance.js";
import { BotManager } from "../../bot/manager.js";
import { parseCommand } from "../../bot/commands.js";
import { createDatabase, type BotDatabase } from "../../data/database.js";
import { getDefaultConfig } from "../../data/config.js";
import type { MusicProvider } from "../../music/provider.js";
import type { AvatarStore } from "../../data/avatars.js";
import { createPlayerRouter } from "./player.js";

const song = (id: string) => ({
  id, name: id, artist: "Artist", album: "Album", platform: "netease" as const,
  duration: 120, coverUrl: "",
});

describe("shared request queue", () => {
  let db: BotDatabase;
  let manager: BotManager;
  let app: express.Express;
  let bot: BotInstance;
  let path: string;
  const resolve = vi.fn(async (id: string) => "test:" + id);

  beforeEach(async () => {
    const logger = pino({ level: "silent" });
    const provider = {
      platform: "netease",
      search: async (query: string) => ({ songs: [song(query)] }),
      getSongDetail: async (id: string) => song(id),
      getPlaylistSongs: async () => [song("A1"), song("A2"), song("A3")],
      getSongUrl: resolve,
    } as unknown as MusicProvider;
    db = createDatabase(":memory:");
    manager = new BotManager(provider, { ...provider, platform: "qq" }, db,
      getDefaultConfig(), logger, {} as AvatarStore);
    bot = await manager.createBot({
      name: "Test", nickname: "Test", serverAddress: "localhost", serverPort: 9987,
    });
    // Exercise real command dispatch, playback selection and HTTP handlers offline.
    Object.assign(bot, { connected: true });
    let playing = false;
    vi.spyOn(bot.getPlayer(), "getState").mockImplementation(() => playing ? "playing" : "idle");
    vi.spyOn(bot.getPlayer(), "play").mockImplementation(() => { playing = true; });
    vi.spyOn(bot.getPlayer(), "stop").mockImplementation(() => { playing = false; });
    vi.spyOn(bot.getProfileManager(), "onSongChange").mockResolvedValue(undefined);
    app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      const username = req.get("test-user") ?? "甲";
      req.user = { id: "private-" + username, username, role: username === "甲" ? "admin" : "member" };
      next();
    });
    app.use(createPlayerRouter(manager, logger, db));
    path = "/" + bot.id;
  });

  afterEach(() => {
    manager.shutdown();
    db.close();
    vi.restoreAllMocks();
    resolve.mockClear();
  });

  it("broadcasts member seeks and rejects stale queue entries and invalid times", async () => {
    await request(app).post(path + "/seek").send({ position: 5 }).expect(409);
    await request(app).post(path + "/play-playlist").send({ playlistId: "1" }).expect(200);
    const entryId = bot.getQueue()[0].entryId;
    expect(bot.getStatus()).toMatchObject({ currentEntryId: entryId });
    const changed = vi.fn();
    bot.on("stateChange", changed);
    const seek = vi.spyOn(bot.getPlayer(), "seek").mockReturnValue(true);
    await request(app).post(path + "/seek").send({ position: 121, entryId }).expect(400);
    await request(app).post(path + "/seek").send({ position: 5, entryId: "old" }).expect(409);
    expect(seek).not.toHaveBeenCalled();
    const result = await request(app).post(path + "/seek").set("test-user", "B")
      .send({ position: 42.5, entryId }).expect(200);
    expect(result.body.seekOffset).toBe(42.5);
    expect(seek).toHaveBeenCalledWith(42.5);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("queues chat and Web requests after earlier playlist tracks using server metadata", async () => {
    const changed = vi.fn();
    bot.on("stateChange", changed);
    await request(app).post(path + "/play-playlist").send({ playlistId: "1" }).expect(200);
    changed.mockClear();
    const added = await request(app).post(path + "/add-song").set("test-user", "B")
      .send({ song: { ...song("B1"), requestedBy: "fake", priority: true, requestedAt: 1 } }).expect(200);
    expect(changed).toHaveBeenCalled();
    expect(added.body.position).toBe(4);
    await request(app).post(path + "/add-by-id").set("test-user", "B").send({ songId: "B2" }).expect(200);
    await bot.executeCommand(parseCommand("!add -q C1", "!")!, {
      invokerUid: "private-B", invokerName: "B", invokerId: "8", message: "!add -q C1", targetMode: 2,
    });
    const { body } = await request(app).get(path + "/queue").expect(200);
    expect(body.status.currentIndex).toBe(0);
    expect(body.queue.map((item: { id: string }) => item.id)).toEqual(["A1", "A2", "A3", "B1", "B2", "C1"]);
    expect(body.queue[3].requestedAt).toBeGreaterThan(1);
    expect(body.queue[3]).toMatchObject({ requestedBy: "B", priority: false, pending: true });
    expect(body.queue[5]).toMatchObject({ platform: "qq", requestedBy: "B" });
    expect(JSON.stringify(body)).not.toMatch(/fake|private-/);
    const pending = await bot.executeCommand(parseCommand("!pending", "!")!);
    expect(pending).toContain("4. B1 - Artist · B");
    expect(pending).not.toContain("A1");
    await request(app).post(path + "/play-next-song").send({ song: song("X") }).expect(200);
    await request(app).post(path + "/add").set("test-user", "B").send({ query: "B3" }).expect(200);
    await bot.playNext();
    expect(bot.getStatus().currentSong?.id).toBe("X");
    await bot.playNext();
    expect(bot.getStatus().currentSong?.id).toBe("A2");
  });

  it("rejects stale play and delete actions when an explicit next request shifts positions", async () => {
    await request(app).post(path + "/play-song").send({ song: song("A1") }).expect(200);
    await request(app).post(path + "/add-song").send({ song: song("A2") }).expect(200);
    const entryId = bot.getQueue()[1].entryId;
    await request(app).post(path + "/play-next-song").set("test-user", "B").send({ song: song("B1") }).expect(200);
    await request(app).post(path + "/play-at").send({ index: 1, entryId }).expect(409);
    await request(app).delete(path + "/queue/2").query({ entryId }).expect(409);
    expect(bot.getStatus().currentSong?.id).toBe("A1");
    await request(app).delete(path + "/queue/3").query({ entryId }).expect(200);
    expect(bot.getQueue().map(s => s.id)).toEqual(["A1", "B1"]);
  });

  it("starts only the first idle request while its stream is resolving", async () => {
    let finish!: (url: string) => void;
    resolve.mockImplementationOnce(() => new Promise<string>(done => { finish = done; }));
    const first = bot.enqueue(song("A"), "A");
    const second = await bot.enqueue(song("B"), "B");
    expect(second.position).toBe(2);
    finish("test:A");
    await first;
    expect(resolve).toHaveBeenCalledTimes(1);
    expect(bot.getStatus().currentSong?.id).toBe("A");
    expect(bot.getQueue()[1].pending).toBe(true);
  });

  it("keeps the advertised next song when removing a track mid-transition", async () => {
    await request(app).post(path + "/play-playlist").send({ playlistId: "1" }).expect(200);
    await request(app).post(path + "/add-song").set("test-user", "B").send({ song: song("B1") }).expect(200);
    let finish!: (url: string) => void;
    resolve.mockImplementationOnce(() => new Promise<string>(done => { finish = done; }));
    const advancing = bot.playNext();
    expect(bot.getStatus().currentSong?.id).toBe("A2");
    await request(app).post(path + "/add-song").set("test-user", "C").send({ song: song("C1") }).expect(200);
    expect(bot.getQueue().map(item => item.id)).toEqual(["A1", "A2", "A3", "B1", "C1"]);
    await request(app).delete(path + "/queue/2").expect(200);
    finish("test:A2");
    await advancing;
    expect(bot.getStatus().currentSong?.id).toBe("A3");
    expect(bot.getQueue().filter(item => item.pending).map(item => item.id)).toEqual(["B1", "C1"]);
    expect(bot.getPlayer().play).toHaveBeenCalledTimes(2);
  });

  it("keeps a slow chat lookup ahead of later Web requests even at the same timestamp", async () => {
    let finish!: () => void;
    vi.spyOn(bot.getProviderFor("netease"), "search").mockImplementationOnce(() =>
      new Promise(done => { finish = () => done({ songs: [song("slow")], playlists: [], albums: [] }); })
    );
    vi.spyOn(Date, "now").mockReturnValue(123456);
    const first = bot.executeCommand(parseCommand("!add slow", "!")!, {
      invokerUid: "1", invokerName: "甲", invokerId: "8", message: "!add slow", targetMode: 2,
    });
    const second = bot.enqueue(song("fast"), "乙");
    const third = bot.enqueue(Promise.resolve(song("also-fast")), "丙");
    await Promise.resolve();
    finish();
    await Promise.all([first, second, third]);
    expect(bot.getStatus().currentSong?.id).toBe("slow");
    expect(bot.getQueue().map(item => item.id)).toEqual(["slow", "fast", "also-fast"]);
    expect(bot.getQueue().map(item => item.requestedAt)).toEqual([123456, 123456, 123456]);
  });

  it("releases the next request after a failed lookup", async () => {
    const failed = bot.enqueue(Promise.reject(new Error("lookup failed")));
    const next = bot.enqueue(song("B"));
    await expect(failed).rejects.toThrow("lookup failed");
    await next;
    expect(bot.getStatus().currentSong?.id).toBe("B");
  });

  it("discards unresolved requests on clear without blocking the new playlist", async () => {
    let finish!: (value: ReturnType<typeof song>) => void;
    const old = bot.enqueue(new Promise(done => { finish = done; }));
    await bot.executeCommand(parseCommand("!clear", "!")!);
    await bot.enqueue(song("new"));
    finish(song("old"));
    expect((await old).ok).toBe(false);
    expect(bot.getQueue().map(item => item.id)).toEqual(["new"]);
  });

  it("paginates pending requests with queue positions usable by remove", async () => {
    await bot.enqueue(song("current"));
    for (let i = 1; i <= 9; i++) await bot.enqueue(song("song" + i));
    const run = (input: string) => bot.executeCommand(parseCommand(input, "!")!);
    expect(await run("!pending")).toContain("!pending 2");
    expect(await run("!pending 2")).toContain("10. song9");
    expect(await run("!remove 10")).toContain("song9");
    expect(await run("!pending")).not.toContain("!pending 2");
  });
});
