<template>
  <aside class="navbar" aria-label="应用侧栏">
    <RouterLink to="/" class="logo" aria-label="TSMusicBot · 发现">
      <span class="logo-mark" aria-hidden="true">TS</span>
      <span class="logo-text">MusicBot</span>
    </RouterLink>

    <div v-if="store.bots.length > 0" ref="selectorRef" class="bot-selector">
      <button
        class="bot-selector-btn"
        type="button"
        aria-haspopup="listbox"
        :aria-expanded="dropdownOpen"
        :aria-label="`切换机器人，当前 ${activeBot?.name ?? '未选择'}`"
        @click="dropdownOpen = !dropdownOpen"
      >
        <span class="bot-dot" :class="{ online: activeBot?.connected }" aria-hidden="true" />
        <span class="bot-selector-name">{{ activeBot?.name ?? '选择机器人' }}</span>
        <Icon icon="mdi:chevron-down" class="bot-chevron" :class="{ rotated: dropdownOpen }" />
      </button>

      <div v-if="dropdownOpen" class="bot-dropdown">
        <div class="bot-dropdown-header">机器人</div>
        <div
          v-for="bot in store.bots"
          :key="bot.id"
          class="bot-card"
          :class="{ active: bot.id === store.activeBotId }"
        >
          <button
            type="button"
            class="bot-card-head"
            :disabled="!bot.connected"
            :aria-label="`${bot.connected ? '切换到' : '离线机器人'} ${bot.name}`"
            @click="bot.connected ? selectBot(bot.id) : undefined"
          >
            <span class="bot-dot" :class="{ online: bot.connected }" aria-hidden="true" />
            <span class="bot-card-name">{{ bot.name }}</span>
            <span v-if="bot.id === store.activeBotId" class="bot-current-badge">当前</span>
            <span v-if="bot.playing && !bot.paused" class="bot-playing-badge">播放中</span>
            <span v-else-if="bot.paused" class="bot-paused-badge">已暂停</span>
            <span v-else-if="bot.connected" class="bot-idle-badge">空闲</span>
            <span v-else class="bot-offline-badge">离线</span>
          </button>
          <div class="bot-card-controls">
            <button
              v-if="session.isAdmin.value && bot.connected"
              type="button"
              class="bot-ctrl-btn"
              :disabled="togglingBots[bot.id]"
              @click.stop="togglePower(bot)"
            >
              <Icon icon="mdi:link-off" /> 断开
            </button>
            <button
              v-else-if="session.isAdmin.value"
              type="button"
              class="bot-ctrl-btn is-emphasis"
              :disabled="togglingBots[bot.id]"
              @click.stop="togglePower(bot)"
            >
              <Icon icon="mdi:link-variant" /> 连接
            </button>
            <button
              v-if="bot.playing || bot.paused"
              type="button"
              class="bot-ctrl-btn"
              :disabled="!bot.connected"
              @click.stop="store.pause()"
            >
              <Icon icon="mdi:stop" /> 停止
            </button>
            <button
              v-else
              type="button"
              class="bot-ctrl-btn"
              :disabled="!bot.connected"
              @click.stop="store.resume()"
            >
              <Icon icon="mdi:play" /> 播放
            </button>
            <button
              type="button"
              class="bot-ctrl-btn icon-only"
              :disabled="!bot.connected || (!bot.playing && !bot.paused)"
              title="下一首"
              aria-label="下一首"
              @click.stop="store.next()"
            >
              <Icon icon="mdi:skip-next" />
            </button>
            <button
              type="button"
              class="bot-ctrl-btn icon-only"
              title="复制专属链接"
              aria-label="复制专属链接"
              @click.stop="copyBotLink(bot.id)"
            >
              <Icon icon="mdi:link-variant" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="nav-scroll">
      <div class="nav-caption">浏览</div>
      <nav class="nav-links" aria-label="浏览内容">
        <RouterLink to="/" class="nav-link" active-class="active">
          <Icon icon="mdi:compass-outline" class="nav-icon" />
          <span class="nav-label">发现</span>
        </RouterLink>
        <RouterLink to="/search" class="nav-link" active-class="active">
          <Icon icon="mdi:magnify" class="nav-icon" />
          <span class="nav-label">搜索</span>
        </RouterLink>
        <RouterLink to="/library" class="nav-link" active-class="active">
          <Icon icon="mdi:music-box-multiple-outline" class="nav-icon" />
          <span class="nav-label">音乐库</span>
        </RouterLink>
        <RouterLink to="/history" class="nav-link" active-class="active">
          <Icon icon="mdi:history" class="nav-icon" />
          <span class="nav-label">播放历史</span>
        </RouterLink>
      </nav>
    </div>

    <div class="sidebar-footer">
      <RouterLink to="/settings" class="sidebar-settings" active-class="active">
        <Icon icon="mdi:cog-outline" />
        <span>设置</span>
      </RouterLink>
      <div v-if="session.currentUser.value" class="nav-user">
        <span class="nav-user-avatar" aria-hidden="true">{{ session.currentUser.value.username.slice(0, 1).toUpperCase() }}</span>
        <span class="nav-user-meta">
          <span class="nav-user-name">{{ session.currentUser.value.username }}</span>
          <span class="nav-user-role">
            {{ session.currentUser.value.role === 'admin' ? '管理员' : '成员' }}
          </span>
        </span>
        <button class="nav-user-logout" type="button" title="退出登录" aria-label="退出登录" @click="onLogout">
          <Icon icon="mdi:logout" />
        </button>
      </div>
    </div>
  </aside>

  <div v-if="linkDialog.open" class="link-dialog-backdrop" @click="closeLinkDialog">
    <div class="link-dialog" role="dialog" aria-modal="true" aria-labelledby="link-dialog-title" @click.stop>
      <div id="link-dialog-title" class="link-dialog-title">{{ linkDialog.name }} 的专属链接</div>
      <div class="link-dialog-hint">选中文本并按 Ctrl/Cmd+C 复制，或点击下方按钮</div>
      <input
        ref="linkInputRef"
        class="link-dialog-input"
        :value="linkDialog.url"
        readonly
        aria-label="专属链接"
        @focus="($event.target as HTMLInputElement).select()"
      />
      <div class="link-dialog-actions">
        <button class="link-dialog-btn primary" type="button" @click="copyLinkFromDialog">
          {{ linkDialog.copied ? '已复制' : '复制链接' }}
        </button>
        <button class="link-dialog-btn" type="button" @click="closeLinkDialog">关闭</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, nextTick, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { Icon } from '@iconify/vue';
import { usePlayerStore } from '../stores/player.js';
import { useSession } from '../composables/useSession.js';

const store = usePlayerStore();
const session = useSession();
const navRouter = useRouter();

async function onLogout() {
  await session.logout();
  navRouter.replace({ name: 'login' });
}
const activeBot = computed(() => store.activeBot);
const dropdownOpen = ref(false);
const selectorRef = ref<HTMLElement | null>(null);
const togglingBots = ref<Record<string, boolean>>({});
const linkInputRef = ref<HTMLInputElement | null>(null);
const publicBaseUrl = ref<string | null>(null);

const linkDialog = reactive({
  open: false,
  url: '',
  name: '',
  copied: false,
});

function selectBot(id: string) {
  store.setActiveBotId(id);
  dropdownOpen.value = false;
}

function resolveBaseUrl(): string {
  const base = publicBaseUrl.value;
  if (base && /^https?:\/\//i.test(base)) return base.replace(/\/+$/, '');
  return window.location.origin;
}

async function tryClipboardWrite(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy copy path.
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

async function copyBotLink(id: string) {
  const bot = store.bots.find((b) => b.id === id);
  const url = `${resolveBaseUrl()}/bot/${id}`;
  linkDialog.url = url;
  linkDialog.name = bot?.name ?? '机器人';
  linkDialog.copied = false;
  linkDialog.open = true;
  dropdownOpen.value = false;
  const ok = await tryClipboardWrite(url);
  if (ok) linkDialog.copied = true;
  await nextTick();
  linkInputRef.value?.focus();
  linkInputRef.value?.select();
}

async function copyLinkFromDialog() {
  const ok = await tryClipboardWrite(linkDialog.url);
  if (ok) {
    linkDialog.copied = true;
  } else {
    linkInputRef.value?.focus();
    linkInputRef.value?.select();
  }
}

function closeLinkDialog() {
  linkDialog.open = false;
}

async function loadPublicBaseUrl() {
  try {
    const res = await fetch('/api/config/public-url');
    if (!res.ok) return;
    const data = (await res.json()) as { publicUrl?: string | null };
    if (data.publicUrl) publicBaseUrl.value = data.publicUrl;
  } catch {
    // Keep the current origin as the fallback base URL.
  }
}

async function togglePower(bot: { id: string; connected: boolean; name: string }) {
  if (togglingBots.value[bot.id]) return;
  togglingBots.value[bot.id] = true;
  try {
    if (bot.connected) {
      await store.stopBotInstance(bot.id);
    } else {
      await store.startBotInstance(bot.id);
    }
  } catch (err) {
    console.error(`Failed to toggle bot ${bot.name}`, err);
  } finally {
    togglingBots.value[bot.id] = false;
  }
}

function onClickOutside(e: MouseEvent) {
  if (selectorRef.value && !selectorRef.value.contains(e.target as Node)) {
    dropdownOpen.value = false;
  }
}

onMounted(() => {
  document.addEventListener('click', onClickOutside);
  loadPublicBaseUrl();
});

onUnmounted(() => {
  document.removeEventListener('click', onClickOutside);
});
</script>

<style lang="scss" scoped>
.navbar {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 110;
  width: var(--nav-width);
  display: flex;
  flex-direction: column;
  padding: 0 16px 18px;
  overflow: visible;
  background: var(--bg-base);
  border-right: 1px solid var(--border-subtle);
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
  height: var(--topbar-height);
  flex-shrink: 0;
  color: var(--text-strong);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.logo-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 7px;
  background: var(--accent);
  color: #ffffff;
  box-shadow: 0 6px 20px rgba(107, 78, 244, 0.28);
  font-size: 13px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.bot-selector {
  position: relative;
  margin: 20px 0 22px;
}

.bot-selector-btn {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-height: 44px;
  padding: 0 11px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  color: var(--text-strong);
  text-align: left;
}

.bot-selector-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 13px;
  font-weight: 600;
}

.bot-chevron {
  flex-shrink: 0;
  color: var(--text-body);
  transition: transform var(--transition-fast);
}

.bot-chevron.rotated {
  transform: rotate(180deg);
}

.bot-dot {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  border: 1px solid var(--text-body);
  border-radius: 50%;
}

.bot-dot.online {
  border-color: var(--live);
  background: var(--live);
}

.bot-dropdown {
  position: absolute;
  top: calc(100% + 10px);
  left: 0;
  right: auto;
  width: 328px;
  max-width: calc(100vw - var(--nav-width) - 32px);
  z-index: 120;
  padding: 12px;
  border: 1px solid var(--border-subtle);
  border-radius: 14px;
  background: var(--bg-surface);
  box-shadow: var(--shadow-floating);
  max-height: min(72vh, 520px);
  overflow-y: auto;
}

.bot-dropdown-header {
  padding: 2px 4px 10px;
  color: var(--text-body);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.bot-card {
  padding: 12px;
  border-radius: 10px;
}

.bot-card + .bot-card {
  margin-top: 8px;
  border-top: 1px solid var(--border-subtle);
}

.bot-card.active {
  background: var(--accent-tint);
}

.bot-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  color: var(--text-strong);
  text-align: left;
  font-size: 14px;
}

.bot-card-head:disabled {
  opacity: 1;
  color: var(--text-body);
}

.bot-card-name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-weight: 600;
}

.bot-current-badge,
.bot-playing-badge,
.bot-paused-badge,
.bot-idle-badge,
.bot-offline-badge {
  flex-shrink: 0;
  padding: 3px 7px;
  border: 1px solid var(--border-subtle);
  border-radius: 5px;
  color: var(--text-body);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.35;
}

.bot-current-badge {
  border-color: var(--accent-border);
  color: var(--accent-soft);
}

.bot-playing-badge {
  border-color: var(--live);
  background: var(--live);
  color: var(--live-ink);
}

.bot-card-controls {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  margin-top: 10px;
}

.bot-ctrl-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 1 1 0;
  gap: 5px;
  min-width: 0;
  min-height: 40px;
  padding: 0 10px;
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  color: var(--text-body);
  font-size: 13px;
  white-space: nowrap;
}

.bot-ctrl-btn:hover:not(:disabled) {
  border-color: var(--text-muted);
  color: var(--text-strong);
}

.bot-ctrl-btn.is-emphasis {
  background: var(--accent);
  border-color: var(--accent);
  color: #ffffff;
}

.bot-ctrl-btn.is-emphasis:hover:not(:disabled) {
  background: var(--accent-hover);
  border-color: var(--accent-hover);
  color: #ffffff;
}

.bot-ctrl-btn.icon-only {
  flex: 0 0 40px;
  width: 40px;
  padding: 0;
  font-size: 18px;
}

.nav-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.nav-caption {
  padding: 0 11px 8px;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
}

.nav-links {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nav-link,
.sidebar-settings {
  position: relative;
  display: flex;
  align-items: center;
  gap: 11px;
  min-height: 44px;
  padding: 0 11px;
  border-radius: var(--radius-sm);
  color: var(--text-body);
  font-size: 14px;
  transition: background var(--transition-fast), color var(--transition-fast);
}

.nav-link:hover,
.sidebar-settings:hover {
  background: var(--hover-bg);
  color: var(--text-strong);
}

.nav-link.active,
.sidebar-settings.active {
  background: var(--accent-tint);
  color: var(--text-strong);
  font-weight: 600;
}

.nav-link.active::before,
.sidebar-settings.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 12px;
  bottom: 12px;
  width: 2px;
  border-radius: 2px;
  background: var(--accent-soft);
}

.nav-icon,
.sidebar-settings > :first-child {
  flex-shrink: 0;
  font-size: 20px;
}

.nav-link.active .nav-icon,
.sidebar-settings.active > :first-child {
  color: var(--accent-soft);
}

.sidebar-footer {
  flex-shrink: 0;
  padding-top: 14px;
  border-top: 1px solid var(--border-subtle);
}

.sidebar-settings {
  margin-bottom: 12px;
}

.nav-user {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  padding: 0 4px;
}

.nav-user-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border: 1px solid var(--border-subtle);
  border-radius: 50%;
  background: var(--bg-surface);
  color: var(--text-strong);
  font-size: 12px;
  font-weight: 700;
}

.nav-user-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
  line-height: 1.35;
}

.nav-user-name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--text-strong);
  font-size: 13px;
  font-weight: 600;
}

.nav-user-role {
  color: var(--text-body);
  font-size: 11px;
}

.nav-user-logout {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 44px;
  flex-shrink: 0;
  border-radius: var(--radius-sm);
  color: var(--text-body);
  font-size: 18px;
}

.nav-user-logout:hover {
  background: var(--hover-bg);
  color: var(--text-strong);
}

.link-dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 300;
  display: grid;
  place-items: center;
  padding: 20px;
  background: var(--bg-modal-scrim);
}

.link-dialog {
  width: min(440px, 100%);
  padding: 24px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
  box-shadow: var(--shadow-floating);
}

.link-dialog-title {
  color: var(--text-strong);
  font-size: 18px;
  font-weight: 600;
}

.link-dialog-hint {
  margin-top: 8px;
  color: var(--text-body);
  font-size: 13px;
}

.link-dialog-input {
  width: 100%;
  min-height: 44px;
  margin-top: 16px;
  padding: 0 12px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-base);
  color: var(--text-strong);
}

.link-dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 18px;
}

.link-dialog-btn {
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-strong);
}

.link-dialog-btn.primary {
  border-color: var(--accent);
  background: var(--accent);
  color: #ffffff;
  font-weight: 600;
}

@media (max-width: 1100px) and (min-width: 901px) {
  .navbar {
    padding: 0 10px 14px;
    align-items: center;
  }

  .logo-text,
  .nav-caption,
  .nav-label,
  .bot-selector-name,
  .bot-chevron,
  .sidebar-settings span,
  .nav-user-meta {
    display: none;
  }

  .logo {
    justify-content: center;
  }

  .bot-selector {
    width: 100%;
    margin: 16px 0;
  }

  .bot-selector-btn {
    justify-content: center;
    padding: 0;
  }

  .bot-dropdown {
    position: fixed;
    top: 80px;
    left: calc(var(--nav-width) + 8px);
    width: 328px;
    max-width: calc(100vw - var(--nav-width) - 24px);
    right: auto;
  }

  .nav-scroll {
    width: 100%;
  }

  .nav-link,
  .sidebar-settings {
    justify-content: center;
    padding: 0;
  }

  .sidebar-footer {
    width: 100%;
  }

  .nav-user {
    flex-direction: column;
    padding: 0;
  }

  .sidebar-settings {
    margin-bottom: 10px;
  }

  .nav-user-logout {
    width: 100%;
  }
}

@media (max-width: 900px) {
  .navbar {
    inset: 0 0 auto 0;
    width: 100%;
    height: var(--topbar-height);
    flex-direction: row;
    align-items: center;
    gap: 10px;
    padding: 0 12px;
    border-right: 0;
    border-bottom: 1px solid var(--border-subtle);
  }

  .logo {
    height: 44px;
    gap: 7px;
    margin-right: 0;
    font-size: 16px;
  }

  .logo-mark {
    width: 30px;
    height: 30px;
    font-size: 12px;
  }

  .bot-selector {
    flex: 1;
    min-width: 0;
    width: auto;
    margin: 0 0 0 auto;
  }

  .bot-selector-btn {
    padding: 0 10px;
  }

  .bot-dropdown {
    position: fixed;
    top: calc(var(--topbar-height) + 8px);
    left: 12px;
    right: 12px;
    width: auto;
  }

  .nav-scroll {
    display: none;
  }

  .sidebar-footer {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    padding: 0;
    border: 0;
  }

  .sidebar-settings,
  .nav-user-meta,
  .nav-user-avatar {
    display: none;
  }

  .nav-user {
    padding: 0;
  }

  .nav-user-logout {
    width: 40px;
  }
}

@media (max-width: 360px) {
  .logo-text {
    display: none;
  }
}
</style>
