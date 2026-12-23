import { describe, it, expect, vi } from "vitest";
import {
  parseLyrics,
  mapNeteaseAlbums,
  mapNeteaseSongs,
  getPlaybackUserAgent,
  NeteaseProvider,
} from "./netease.js";

describe("NetEase adapter", () => {
  it("parses LRC format lyrics", () => {
    const lrc = `[00:00.00] 作词 : 周杰伦
[00:01.00] 作曲 : 周杰伦
[00:12.50]故事的小黄花
[00:15.80]从出生那年就飘着`;

    const lines = parseLyrics(lrc);
    expect(lines).toHaveLength(2);
    expect(lines[0].time).toBeCloseTo(12.5, 1);
    expect(lines[0].text).toBe("故事的小黄花");
    expect(lines[1].time).toBeCloseTo(15.8, 1);
    expect(lines[1].text).toBe("从出生那年就飘着");
  });

  it("handles empty lyrics", () => {
    const lines = parseLyrics("");
    expect(lines).toHaveLength(0);
  });

  it("merges translation lyrics", () => {
    const lrc = "[00:12.50]Hello world";
    const tlyric = "[00:12.50]你好世界";
    const lines = parseLyrics(lrc, tlyric);
    expect(lines[0].text).toBe("Hello world");
    expect(lines[0].translation).toBe("你好世界");
  });

  it("mapNeteaseAlbums maps raw cloudsearch albums to Album shape", () => {
    const raw = [
      {
        id: 42,
        name: "Album A",
        picUrl: "https://x/p.jpg",
        artists: [{ name: "Artist X" }, { name: "Featured Y" }],
        size: 12,
      },
      {
        id: 99,
        name: "Album B",
        picUrl: "",
        artists: [],
      },
    ];
    expect(mapNeteaseAlbums(raw)).toEqual([
      { id: "42", name: "Album A", artist: "Artist X / Featured Y", coverUrl: "https://x/p.jpg", songCount: 12, platform: "netease" },
      { id: "99", name: "Album B", artist: "", coverUrl: "", songCount: 0, platform: "netease" },
    ]);
  });

  it("mapNeteaseAlbums returns [] for empty/null input", () => {
    expect(mapNeteaseAlbums([])).toEqual([]);
    expect(mapNeteaseAlbums(null as any)).toEqual([]);
    expect(mapNeteaseAlbums(undefined as any)).toEqual([]);
  });
});

function mockNeteaseProvider() {
  const provider = new NeteaseProvider("http://127.0.0.1:1");
  const get = vi.fn();
  const post = vi.fn();
  (provider as any).api.get = get;
  (provider as any).api.post = post;
  return { provider, get, post };
}

describe("NetEase song mapping", () => {
  it("maps both current and legacy song field names", () => {
    const mapped = mapNeteaseSongs([
      {
        id: 1,
        name: "Current",
        ar: [{ name: "A" }, { name: "B" }],
        al: { name: "Album", picUrl: "https://pic/current.jpg" },
        dt: 12_600,
      },
      {
        id: 2,
        name: "Legacy",
        artists: [{ name: "C" }],
        album: { name: "Old album", picUrl: "https://pic/old.jpg" },
        duration: 2_100,
      },
    ]);

    expect(mapped).toEqual([
      {
        id: "1",
        name: "Current",
        artist: "A / B",
        album: "Album",
        duration: 13,
        coverUrl: "https://pic/current.jpg",
        platform: "netease",
      },
      {
        id: "2",
        name: "Legacy",
        artist: "C",
        album: "Old album",
        duration: 2,
        coverUrl: "https://pic/old.jpg",
        platform: "netease",
      },
    ]);
    expect(mapNeteaseSongs(null)).toEqual([]);
    expect(mapNeteaseSongs(undefined)).toEqual([]);
  });
});

describe("NetEase playback API", () => {
  it("sends a playback-only UA matching the cookie login profile", async () => {
    const { provider, get } = mockNeteaseProvider();
    provider.setCookie(" MUSIC_U=abc; os=android; __csrf=def ");
    get.mockResolvedValue({
      data: { data: [{ url: "https://cdn.example/android.mp3" }] },
    });

    await expect(provider.getSongUrl("123")).resolves.toBe(
      "https://cdn.example/android.mp3"
    );
    const config = get.mock.calls[0][1];
    expect(config.params).toMatchObject({
      id: "123",
      level: "exhigh",
      ua: getPlaybackUserAgent("os=android"),
      cookie: "MUSIC_U=abc; os=android; __csrf=def",
    });
    expect(config.params.ua).toContain("NeteaseMusic/9.1.65");
    expect(provider.getCookie()).toBe("MUSIC_U=abc; os=android; __csrf=def");
  });

  it("chooses UAs for iPhone, default desktop, and percent-encoded cookies", () => {
    expect(getPlaybackUserAgent("os=iphone; MUSIC_U=x")).toContain(
      "NeteaseMusic 9.0.90/5038 (iPhone"
    );
    expect(getPlaybackUserAgent("MUSIC_U=x")).toContain(
      "NeteaseMusicDesktop/3.0.18.203152"
    );
    expect(getPlaybackUserAgent("os=android; x=1; os=iphone")).toContain(
      "NeteaseMusic 9.0.90/5038 (iPhone"
    );
    expect(
      getPlaybackUserAgent("os%3Diphone%3B%20MUSIC_U%3Dx")
    ).toContain("NeteaseMusic 9.0.90/5038 (iPhone");
  });

  it("sweeps every lower NetEase quality, not just the cheapest", async () => {
    const { provider, get } = mockNeteaseProvider();
    provider.setQuality("exhigh");
    get
      .mockResolvedValueOnce({ data: { data: [{ url: null }] } })
      .mockResolvedValueOnce({ data: { data: [{ url: null }] } })
      .mockResolvedValueOnce({
        data: { data: [{ url: "https://cdn.example/standard.mp3" }] },
      });

    await expect(provider.getSongUrl("123")).resolves.toBe(
      "https://cdn.example/standard.mp3"
    );
    expect(get.mock.calls.map((call) => call[1].params.level)).toEqual([
      "exhigh",
      "higher",
      "standard",
    ]);
    expect(provider.getFallbackQualities()).toEqual(["higher", "standard"]);
  });

  it("throws when NetEase returns no playback URL at any lower quality", async () => {
    const { provider, get } = mockNeteaseProvider();
    provider.setQuality("higher");
    get.mockResolvedValue({ data: { data: [{ url: null }] } });

    await expect(provider.getSongUrl("123")).rejects.toThrow(
      /未返回播放地址/
    );
    expect(get.mock.calls.map((call) => call[1].params.level)).toEqual([
      "higher",
      "standard",
    ]);
  });
});

describe("NetEase playlist detail paging", () => {
  it("pages through all trackIds and restores playlist order", async () => {
    const { provider, get, post } = mockNeteaseProvider();
    provider.setCookie("MUSIC_U=abc; __csrf=def");
    get.mockResolvedValue({
      data: {
        playlist: {
          trackIds: [{ id: 1 }, { id: 2 }, { id: 3 }],
        },
      },
    });
    post.mockResolvedValue({
      data: {
        songs: [
          {
            id: 3,
            name: "Three",
            ar: [{ name: "Artist" }],
            al: { name: "Album" },
            dt: 3000,
          },
          {
            id: 1,
            name: "One",
            ar: [{ name: "Artist" }],
            al: { name: "Album" },
            dt: 1000,
          },
        ],
      },
    });

    const songs = await provider.getPlaylistSongs("987");
    expect(songs.map((song) => song.id)).toEqual(["1", "3"]);
    expect(get).toHaveBeenCalledWith("/playlist/detail", {
      params: {
        id: "987",
        cookie: "MUSIC_U=abc; __csrf=def",
      },
    });
    expect(post).toHaveBeenCalledWith(
      "/song/detail",
      {
        ids: "1,2,3",
        crypto: "eapi",
        cookie: "MUSIC_U=abc; __csrf=def",
      },
      { headers: { "x-apicache-bypass": "1" } }
    );
  });

  it("loads more than the 1000-song detail limit in batches", async () => {
    const { provider, get, post } = mockNeteaseProvider();
    get.mockResolvedValue({
      data: {
        playlist: {
          trackIds: Array.from({ length: 1001 }, (_, index) => ({
            id: index + 1,
          })),
        },
      },
    });
    post.mockImplementation(async (_path: string, body: any) => ({
      data: {
        songs: body.ids.split(",").map((id: string) => ({
          id: Number(id),
          name: `Song ${id}`,
          ar: [],
          al: {},
          dt: 1000,
        })),
      },
    }));

    const songs = await provider.getPlaylistSongs("987");
    expect(songs).toHaveLength(1001);
    expect(songs[0].id).toBe("1");
    expect(songs[1000].id).toBe("1001");
    expect(
      post.mock.calls.map((call) => call[1].ids.split(",").length)
    ).toEqual([1000, 1]);
  });

  it("rejects malformed playlist and song detail responses", async () => {
    const { provider, get, post } = mockNeteaseProvider();
    get.mockResolvedValueOnce({ data: { playlist: {} } });
    await expect(provider.getPlaylistSongs("987")).rejects.toThrow(
      /歌单曲目列表无效/
    );

    get.mockResolvedValueOnce({
      data: { playlist: { trackIds: [{ id: 1 }] } },
    });
    post.mockResolvedValueOnce({ data: {} });
    await expect(provider.getPlaylistSongs("987")).rejects.toThrow(
      /歌曲详情无效/
    );
  });
});
