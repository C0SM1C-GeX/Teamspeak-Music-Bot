import { describe, expect, it } from "vitest";
import { isNormalizedCookie, normalizeCookie } from "./cookie-normalize.js";
import { QQMusicProvider } from "./qq.js";
import { NeteaseProvider } from "./netease.js";

describe("normalizeCookie", () => {
  it("removes Set-Cookie prefixes and HTTP-only attributes", () => {
    expect(
      normalizeCookie(
        "Set-Cookie: MUSIC_U=abc; Path=/; HttpOnly; Max-Age=3600; __csrf=def"
      )
    ).toBe("MUSIC_U=abc; __csrf=def");
    expect(normalizeCookie("cookie: uin=123\r\n; qqmusic_key=xyz; Domain=.qq.com"))
      .toBe("uin=123; qqmusic_key=xyz");
  });

  it("keeps the last value of duplicate names and trims values", () => {
    expect(normalizeCookie(" MUSIC_U = first ; os = android ; MUSIC_U= second\t; ")).toBe(
      "MUSIC_U=second; os=android"
    );
    expect(normalizeCookie("a=1; b=two=parts; broken; =empty; bad name=x; a=2")).toBe(
      "a=2; b=two=parts"
    );
  });

  it("returns an empty string for empty input and recognizes normalized values", () => {
    expect(normalizeCookie("  ")).toBe("");
    expect(isNormalizedCookie("")).toBe(true);
    expect(isNormalizedCookie("a=1; b=2")).toBe(true);
    expect(isNormalizedCookie(" a=1;  b=2; ")).toBe(false);
    expect(isNormalizedCookie("a=1; a=2")).toBe(false);
  });

  it("is applied whenever providers accept a cookie from settings or login", () => {
    const qq = new QQMusicProvider("http://127.0.0.1:1");
    qq.setCookie("Cookie: uin=123; Path=/; qqmusic_key=abc; HttpOnly");
    expect(qq.getCookie()).toBe("uin=123; qqmusic_key=abc");

    const netease = new NeteaseProvider("http://127.0.0.1:1");
    netease.setCookie("Set-Cookie: MUSIC_U=abc; Path=/; os=android");
    expect(netease.getCookie()).toBe("MUSIC_U=abc; os=android");
  });
});
