import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const admin = { id: "owner-id", role: "admin", username: "owner" };
const member = { id: "member-id", role: "member", username: "listener" };

describe("console session and first visit", () => {
  const store = new Map<string, string>();
  let me: typeof admin | null;
  let setupStatus: number;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    store.clear();
    me = null;
    setupStatus = 200;
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key),
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
    vi.stubGlobal("fetch", async (path: string) => {
      switch (path) {
        case "/api/session/needs-setup":
          return Response.json({ needsSetup: false }, { status: setupStatus });
        case "/api/session/me":
          return Response.json(me, { status: me ? 200 : 401 });
        case "/api/session/register":
          me = member;
          return Response.json(me, { status: 201 });
        case "/api/session/login":
          me = admin;
          return Response.json(me);
        case "/api/session/logout":
          me = null;
          return new Response(null, { status: 204 });
        default:
          throw new Error("Unexpected request " + path);
      }
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("keeps the entry undecided when initialization status is unavailable", async () => {
    const session = (await import("../web/src/composables/useSession.js")).useSession();
    setupStatus = 503;
    await expect(session.refresh()).rejects.toThrow();
    expect(session.startupFailed.value).toBe(true);
    expect(session.ready.value).toBe(false);
    setupStatus = 200;
    await session.refresh();
    expect(session.startupFailed.value).toBe(false);
    expect(session.ready.value).toBe(true);
    expect(session.needsSetup.value).toBe(false);
  });

  it("skips members and only offers setup once per admin login across reloads", async () => {
    const session = (await import("../web/src/composables/useSession.js")).useSession();
    await session.authenticate("register", "listener", "password");
    expect(session.currentUser.value).toEqual(member);
    expect(session.claimBotGuide()).toBe(false);
    await session.logout();
    await session.authenticate("login", "owner", "password");
    expect(session.claimBotGuide()).toBe(true);
    expect(session.claimBotGuide()).toBe(false);

    vi.resetModules();
    const refreshed = (await import("../web/src/composables/useSession.js")).useSession();
    await refreshed.refresh();
    expect(refreshed.claimBotGuide()).toBe(false);
    await refreshed.logout();
    await refreshed.authenticate("login", "owner", "password");
    expect(refreshed.claimBotGuide()).toBe(true);
  });
});
