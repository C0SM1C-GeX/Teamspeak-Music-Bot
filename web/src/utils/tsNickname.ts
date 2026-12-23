export const TS_NICKNAME_MIN_LENGTH = 3;
export const TS_NICKNAME_MAX_LENGTH = 30;

/**
 * Mirrors the backend TeamSpeak nickname rule so the UI can explain the
 * problem before making a request. Count code points so Chinese characters
 * count as one character each ("测试机" = 3).
 */
export function getTsNicknameError(nickname: string): string | null {
  if (!nickname.trim()) return 'TeamSpeak 昵称不能为空';
  const length = Array.from(nickname).length;
  if (length < TS_NICKNAME_MIN_LENGTH || length > TS_NICKNAME_MAX_LENGTH) {
    return `TeamSpeak 昵称长度必须为 ${TS_NICKNAME_MIN_LENGTH}–${TS_NICKNAME_MAX_LENGTH} 个字符（当前 ${length} 个字符）`;
  }
  return null;
}
