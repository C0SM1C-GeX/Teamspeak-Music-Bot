import { describe, expect, it } from "vitest";
import { hasUnsupportedCharacter, isValidPassword } from "./consolePassword.js";

describe("new console passwords", () => {
  it("only flags unsupported characters while typing, and clears on correction", () => {
    expect(["", "a", "a!", "a!|", "a!b"].map(hasUnsupportedCharacter))
      .toEqual([false, false, false, true, false]);
  });

  it("accepts either single categories or a mixture, from 6 to 16 characters", () => {
    for (const password of ["123456", "ABCxyz", "!@#$%^", "abc123!@#XYZ_456"]) {
      expect(isValidPassword(password)).toBe(true);
    }
    for (const symbol of "!@#$%^&*()_+-=.,:;?~[]{}") {
      expect(isValidPassword("Ab123" + symbol)).toBe(true);
    }
  });

  it("rejects other characters, non-strings and out-of-range lengths", () => {
    for (const value of ["", "12345", "12345678901234567", null, 123456, ["123456"]]) {
      expect(isValidPassword(value)).toBe(false);
    }
    for (const char of " \t\r\n\0'\"\u0060/\\<>|中！１🙂") {
      expect(isValidPassword("abc123" + char)).toBe(false);
    }
  });
});
