// Only for newly set console passwords. Existing credentials must still work.
export const PASSWORD_MIN = 6;
export const PASSWORD_MAX = 16;
export const PASSWORD_SYMBOLS = "!@#$%^&*()_+-=.,:;?~[]{}";
export const PASSWORD_HINT = `${PASSWORD_MIN}–${PASSWORD_MAX} 位，可使用英文字母、数字或特殊符号。`;

export function hasUnsupportedCharacter(value: string): boolean {
  return [...value].some(char => !/[a-zA-Z0-9]/.test(char) && !PASSWORD_SYMBOLS.includes(char));
}

export function isValidPassword(value: unknown): value is string {
  return typeof value === "string"
    && value.length >= PASSWORD_MIN && value.length <= PASSWORD_MAX
    && !hasUnsupportedCharacter(value);
}
