import { describe, it, expect, vi } from "vitest";
import { mapQqAlbums, QQMusicProvider } from "./qq.js";

describe("QQ adapter", () => {
  it("mapQqAlbums maps albumMID-style raw entries", () => {
    const raw = [
      {
        albumMID: "abc",
        albumName: "Aero",
        singerName: "Singer A",
      },
      {
        albumMID: "xyz",
        albumName: "Beta",
        singer: [{ name: "Singer B" }, { name: "Singer C" }],
      },
    ];
    const out = mapQqAlbums(raw);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({
      id: "abc",
      name: "Aero",
      artist: "Singer A",
      platform: "qq",
    });
    expect(out[0].coverUrl).toContain("T002R300x300M000abc.jpg");
    expect(out[1].artist).toBe("Singer B / Singer C");
    expect(out[1].coverUrl).toContain("xyz");
  });

  it("mapQqAlbums returns [] for empty/null input", () => {
    expect(mapQqAlbums([])).toEqual([]);
    expect(mapQqAlbums(null as any)).toEqual([]);
    expect(mapQqAlbums(undefined as any)).toEqual([]);
  });

  it("mapQqAlbums falls back to albumPic when no albumMID", () => {
    const raw = [{ albumName: "C", albumPic: "https://x/p.jpg", singerName: "S" }];
    const out = mapQqAlbums(raw);
    expect(out[0].coverUrl).toBe("https://x/p.jpg");
    expect(out[0].id).toBe("");
  });
});

function qqPlaybackReply(
  playUrl: Record<string, { url?: string }>,
  code = 0,
  midurlinfo: Array<{ songmid: string; purl?: string; vkey?: string }> = []
) {
  return {
    data: {
      data: {
        req_0: { code, data: { midurlinfo } },
        playUrl,
      },
    },
  };
}

function mockQQProvider() {
  const provider = new QQMusicProvider("http://127.0.0.1:1");
  const get = vi.fn();
  (provider as any).api.get = get;
  return { provider, get };
}

describe("QQ playback API", () => {
  it("requests the full upstream reply with numeric 320 quality for exhigh", async () => {
    const { provider, get } = mockQQProvider();
    provider.setCookie("uin=123; qqmusic_key=abc");
    get.mockResolvedValue(
      qqPlaybackReply({ mid1: { url: "https://cdn.example/mid1.mp3" } })
    );

    await expect(provider.getSongUrl("mid1")).resolves.toBe(
      "https://cdn.example/mid1.mp3"
    );
    expect(get).toHaveBeenCalledWith("/getMusicPlay", {
      params: {
        songmid: "mid1",
        quality: "320",
        resType: "full",
        cookie: "uin=123; qqmusic_key=abc",
      },
    });
  });

  it("falls back from lossless flac to 320 and then 128", async () => {
    const { provider, get } = mockQQProvider();
    provider.setQuality("lossless");
    const miss = (mid: string) =>
      qqPlaybackReply(
        { [mid]: { url: "" } },
        0,
        [{ songmid: mid, purl: "", vkey: "" }]
      );
    get
      .mockResolvedValueOnce(miss("mid1"))
      .mockResolvedValueOnce(miss("mid1"))
      .mockResolvedValueOnce(
        qqPlaybackReply({ mid1: { url: "https://cdn.example/low.mp3" } })
      );

    await expect(provider.getSongUrl("mid1")).resolves.toBe(
      "https://cdn.example/low.mp3"
    );
    expect(get.mock.calls.map((call) => call[1].params.quality)).toEqual([
      "flac",
      "320",
      "128",
    ]);
    expect(provider.getFallbackQualities()).toEqual(["320", "128"]);
  });

  it("throws a meaningful error when every quality has no URL", async () => {
    const { provider, get } = mockQQProvider();
    const blank = qqPlaybackReply(
      { mid1: { url: "" } },
      0,
      [{ songmid: "mid1", purl: "", vkey: "" }]
    );
    get.mockResolvedValue(blank);

    await expect(provider.getSongUrl("mid1")).rejects.toThrow(
      /未返回播放地址/
    );
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("reports an upstream QQ error instead of retrying with songid", async () => {
    const { provider, get } = mockQQProvider();
    get.mockResolvedValue(
      qqPlaybackReply({ mid1: { url: "" } }, 104003, [])
    );

    await expect(provider.getSongUrl("mid1")).rejects.toThrow(/104003/);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get.mock.calls[0][1].params).not.toHaveProperty("songid");
  });

  it("resolves a numeric QQ song id to its MID before playback", async () => {
    const { provider, get } = mockQQProvider();
    get.mockImplementation(async (path: string, config: any) => {
      if (path === "/getSongInfo") {
        expect(config.params.songid).toBe("123456");
        expect(config.params.songmid).toBeUndefined();
        return {
          data: {
            response: {
              songinfo: {
                data: {
                  track_info: {
                    mid: "resolvedMid",
                    id: 123456,
                    name: "Resolved",
                    singer: [],
                    album: { mid: "album1" },
                    interval: 10,
                  },
                },
              },
            },
          },
        };
      }
      expect(path).toBe("/getMusicPlay");
      expect(config.params.songmid).toBe("resolvedMid");
      return qqPlaybackReply(
        { resolvedMid: { url: "https://cdn.example/resolved.mp3" } }
      );
    });

    await expect(provider.getSongUrl("123456")).resolves.toBe(
      "https://cdn.example/resolved.mp3"
    );
  });

  it("batch-confirms misses at lower qualities without dropping unverified songs", async () => {
    const { provider, get } = mockQQProvider();
    provider.setQuality("lossless");
    get
      .mockResolvedValueOnce(
        qqPlaybackReply(
          { midA: { url: "https://cdn.example/a.flac" }, midB: { url: "" } },
          0,
          [
            { songmid: "midA", purl: "p", vkey: "" },
            { songmid: "midB", purl: "", vkey: "" },
          ]
        )
      )
      .mockResolvedValueOnce(
        qqPlaybackReply({ midB: { url: "https://cdn.example/b.mp3" } })
      );

    await expect(
      provider.getPlayableSongIds(["midA", "midB"])
    ).resolves.toEqual(new Set(["midA", "midB"]));
    expect(
      get.mock.calls.map((call) => [
        call[1].params.songmid,
        call[1].params.quality,
        call[1].params.resType,
      ])
    ).toEqual([
      ["midA,midB", "flac", "full"],
      ["midB", "320", "full"],
    ]);
  });

  it("returns null when a QQ batch response omitted a requested song", async () => {
    const { provider, get } = mockQQProvider();
    get.mockResolvedValue(
      qqPlaybackReply({ midA: { url: "https://cdn.example/a.mp3" } })
    );

    await expect(
      provider.getPlayableSongIds(["midA", "midB"])
    ).resolves.toBeNull();
  });

  it("returns null when a missing URL was not confirmed by midurlinfo", async () => {
    const { provider, get } = mockQQProvider();
    get.mockResolvedValue(
      qqPlaybackReply({ midA: { url: "" }, midB: { url: "" } })
    );

    await expect(
      provider.getPlayableSongIds(["midA", "midB"])
    ).resolves.toBeNull();
  });

  it("does not send numeric ids to the QQ batch playback endpoint", async () => {
    const { provider, get } = mockQQProvider();
    await expect(
      provider.getPlayableSongIds(["123456"])
    ).resolves.toBeNull();
    expect(get).not.toHaveBeenCalled();
  });
});
