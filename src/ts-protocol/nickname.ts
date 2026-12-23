export const TS_NICKNAME_MIN_LENGTH = 3;
export const TS_NICKNAME_MAX_LENGTH = 30;

export class TeamSpeakNicknameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TeamSpeakNicknameError";
  }
}

/**
 * TeamSpeak rejects nicknames shorter than 3 or longer than 30 characters
 * with error 1541 (invalid parameter size). The protocol library does not
 * reject waitConnected() for that error, so the handshake would otherwise
 * hang until the outer 15 second timeout.
 *
 * Count Unicode code points instead of UTF-16 code units so a Chinese
 * nickname such as "测试机" is correctly counted as 3 characters.
 */
export function getTeamSpeakNicknameError(nickname: unknown): string | null {
  if (typeof nickname !== "string" || nickname.trim().length === 0) {
    return "TeamSpeak 昵称不能为空";
  }
  const length = Array.from(nickname).length;
  if (length < TS_NICKNAME_MIN_LENGTH || length > TS_NICKNAME_MAX_LENGTH) {
    return `TeamSpeak 昵称长度必须为 ${TS_NICKNAME_MIN_LENGTH}–${TS_NICKNAME_MAX_LENGTH} 个字符（当前 ${length} 个字符）`;
  }
  return null;
}

export function assertValidTeamSpeakNickname(
  nickname: unknown,
): asserts nickname is string {
  const message = getTeamSpeakNicknameError(nickname);
  if (message) throw new TeamSpeakNicknameError(message);
}
