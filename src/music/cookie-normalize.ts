/**
 * Normalize cookies copied from HTTP clients or returned by a login response.
 *
 * Browsers and `Set-Cookie` headers can include attributes such as Path,
 * Domain, HttpOnly and Max-Age. Keeping those as if they were cookie values
 * makes the music services reject the request. Duplicate names are also
 * common in copied headers, so keep the last value (matching the API
 * sidecars' cookie parser).
 */
const SET_COOKIE_ATTRIBUTES = new Set([
  "max-age",
  "expires",
  "path",
  "domain",
  "secure",
  "httponly",
  "samesite",
  "priority",
  "partitioned",
  "version",
  "comment",
  "size",
  "sameparty",
]);

const COOKIE_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

export function normalizeCookie(raw: string): string {
  if (!raw) return "";
  const values = new Map<string, string>();
  const segments = raw
    .trim()
    .replace(/^[ \t]*(?:set-)?cookie[ \t]*:[ \t]*/gim, ";")
    .split(";");

  for (const segment of segments) {
    const equals = segment.indexOf("=");
    if (equals <= 0) continue;
    const name = segment.slice(0, equals).trim();
    if (!name || !COOKIE_NAME.test(name)) continue;
    if (SET_COOKIE_ATTRIBUTES.has(name.toLowerCase())) continue;
    const value = segment.slice(equals + 1).replace(/[\r\n]+/g, "").trim();
    if (!value) continue;
    values.set(name, value);
  }

  return [...values.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
}

export function isNormalizedCookie(raw: string): boolean {
  return normalizeCookie(raw) === raw;
}
