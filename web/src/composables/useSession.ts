import { ref, computed, readonly } from "vue";

interface User {
  id: string;
  username: string;
  role: 'admin' | 'member';
}

const currentUser = ref<User | null>(null);
const needsSetup = ref<boolean | null>(null); // null = unknown / not fetched yet
const ready = ref(false);
const startupFailed = ref(false);
let checkedGuideFor: string | null = null;

// A new login resets the marker. Refreshing or opening another tab keeps it.
function claimBotGuide() {
  const user = currentUser.value;
  if (user?.role !== "admin" || checkedGuideFor === user.id) return false;
  checkedGuideFor = user.id;
  try {
    const key = "bot-guide:" + user.id;
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, "seen");
  } catch { /* The in-memory marker still covers this page. */ }
  return true;
}

let pollTimer: ReturnType<typeof setInterval> | null = null;
const POLL_INTERVAL_MS = 60_000;

function ensurePollStarted() {
  if (pollTimer !== null) return;
  pollTimer = setInterval(() => {
    if (currentUser.value !== null) {
      // Best-effort refresh; ignore errors (network blips etc.)
      refreshMe().catch(() => {});
    }
  }, POLL_INTERVAL_MS);
}

function stopPoll() {
  if (pollTimer !== null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

async function refreshNeedsSetup(): Promise<void> {
  const res = await fetch("/api/session/needs-setup", { credentials: "same-origin" });
  if (!res.ok) throw new Error("无法读取初始化状态");
  const body = await res.json();
  if (typeof body?.needsSetup !== "boolean") throw new Error("初始化状态无效");
  needsSetup.value = body.needsSetup;
}

async function refreshMe(): Promise<void> {
  const previous = currentUser.value;
  const res = await fetch("/api/session/me", { credentials: "same-origin" });
  if (!res.ok && res.status !== 401) throw new Error("无法读取登录状态");
  const user = res.status === 401 ? null : (await res.json()) as User;
  if (currentUser.value === previous) currentUser.value = user;
}

async function refresh(): Promise<void> {
  try {
    await refreshNeedsSetup();
    if (needsSetup.value) {
      currentUser.value = null;
    } else {
      await refreshMe();
    }
    startupFailed.value = false;
    ready.value = true;
    ensurePollStarted();
  } catch (error) {
    if (!ready.value) startupFailed.value = true;
    throw error;
  }
}

async function authenticate(action: "login" | "setup" | "register", username: string, password: string) {
  const res = await fetch("/api/session/" + action, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (body.error === "already initialized" || body.error === "setup required") {
      await refresh();
      return false;
    }
    if (res.status === 429) throw new Error("操作过于频繁，请稍后再试。");
    if (body.error === "username taken") throw new Error("用户名已被使用，请换一个。");
    if (body.error === "invalid credentials") throw new Error("用户名或密码不正确。");
    if (body.error === "invalid username or password") throw new Error("请检查用户名和密码格式。");
    throw new Error("暂时无法完成请求，请稍后重试。");
  }
  const user = (await res.json()) as User;
  checkedGuideFor = null;
  try { localStorage.removeItem("bot-guide:" + user.id); } catch { /* Storage unavailable. */ }
  needsSetup.value = false;
  currentUser.value = user;
  ensurePollStarted();
  return true;
}

async function logout(): Promise<void> {
  stopPoll();
  await fetch("/api/session/logout", { method: "POST", credentials: "same-origin" });
  currentUser.value = null;
}

export function useSession() {
  return {
    currentUser: readonly(currentUser),
    needsSetup: readonly(needsSetup),
    isAuthenticated: computed(() => currentUser.value !== null),
    isAdmin: computed(() => currentUser.value?.role === 'admin'),
    ready: readonly(ready),
    startupFailed: readonly(startupFailed),
    refresh,
    claimBotGuide,
    authenticate,
    logout,
  };
}
