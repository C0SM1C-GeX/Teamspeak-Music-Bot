import { describe, expect, it } from "vitest";
import {
  assertValidTeamSpeakNickname,
  getTeamSpeakNicknameError,
  TeamSpeakNicknameError,
} from "./nickname.js";

describe("TeamSpeak nickname validation", () => {
  it("rejects nicknames shorter than 3 characters", () => {
    expect(getTeamSpeakNicknameError("")).toContain("不能为空");
    expect(getTeamSpeakNicknameError("   ")).toContain("不能为空");
    expect(getTeamSpeakNicknameError("ab")).toContain("当前 2 个字符");
    // This is the nickname that caused the local connection to hang.
    expect(getTeamSpeakNicknameError("测试")).toBe(
      "TeamSpeak 昵称长度必须为 3–30 个字符（当前 2 个字符）",
    );
  });

  it("accepts valid ASCII and Chinese nicknames", () => {
    expect(getTeamSpeakNicknameError("Bot")).toBeNull();
    expect(getTeamSpeakNicknameError("测试机")).toBeNull();
    expect(getTeamSpeakNicknameError("TS-测试")).toBeNull();
    expect(getTeamSpeakNicknameError("MusicBot")).toBeNull();
  });

  it("rejects nicknames longer than 30 characters", () => {
    expect(getTeamSpeakNicknameError("x".repeat(30))).toBeNull();
    expect(getTeamSpeakNicknameError("x".repeat(31))).toContain(
      "当前 31 个字符",
    );
    expect(getTeamSpeakNicknameError("测".repeat(31))).toContain(
      "当前 31 个字符",
    );
  });

  it("throws a typed error for callers that need to validate", () => {
    expect(() => assertValidTeamSpeakNickname("测试")).toThrow(
      TeamSpeakNicknameError,
    );
    expect(() => assertValidTeamSpeakNickname("测试机")).not.toThrow();
  });
});
