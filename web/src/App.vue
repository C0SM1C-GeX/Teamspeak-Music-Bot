<template>
  <div v-if="!route.name || isPublic || !session.isAuthenticated.value" class="public-app">
    <main v-if="session.startupFailed.value" class="startup-error" role="alert">
      <p>暂时无法读取控制台状态，请检查服务是否已启动。</p>
      <button type="button" class="btn-primary" @click="reload">重新加载</button>
    </main>
    <RouterView v-else-if="isPublic" :key="String(route.name)" />
    <Toast />
  </div>

  <div v-else class="app" :class="{ 'has-song': currentSong, 'is-lyrics': route.name === 'lyrics' }">
    <a class="skip-link" href="#main-content">跳到主要内容</a>
    <Navbar />
    <main id="main-content" class="main-content">
      <RouterView :key="session.currentUser.value?.role" />
    </main>
    <Player />
    <ConfirmDialog
      :open="showBotGuide"
      title="创建第一个机器人"
      message="连接 TeamSpeak 需要一个音乐机器人。先填写服务器地址和机器人名称，再登录网易云音乐或 QQ 音乐。"
      confirm-label="创建机器人"
      cancel-label="稍后再说"
      tone="primary"
      @cancel="showBotGuide = false"
      @confirm="startBotSetup"
    />
    <Toast />
    <Queue id="mobile-queue" class="mobile-queue" :open="mobileQueueOpen" @close="mobileQueueOpen = false" />

    <!-- Compact transport above the persistent mobile tab bar. -->
    <section v-if="currentSong" class="m-player" aria-label="正在播放">
      <div class="m-player-progress" aria-hidden="true">
        <div class="m-player-progress-fill" :style="{ width: mobileProgressPct + '%' }" />
      </div>
      <RouterLink to="/lyrics" class="m-player-info" aria-label="打开歌词与播放详情">
        <CoverArt :url="currentSong.coverUrl" :size="40" :radius="6" />
        <span class="m-player-text">
          <span class="m-player-name">{{ currentSong.name }}</span>
          <span class="m-player-artist">{{ currentSong.artist }}</span>
        </span>
      </RouterLink>
      <div class="m-player-controls">
        <button class="m-player-btn" aria-label="上一首" @click="playerStore.prev()">
          <Icon :icon="mdiSkipPrevious" />
        </button>
        <button
          class="m-player-btn is-primary"
          :aria-label="playerStore.isPlaying ? '暂停' : '播放'"
          @click="playerStore.isPlaying ? playerStore.pause() : playerStore.resume()"
        >
          <Icon :icon="playerStore.isPlaying ? mdiPause : mdiPlay" />
        </button>
        <button class="m-player-btn" aria-label="下一首" @click="playerStore.next()">
          <Icon :icon="mdiSkipNext" />
        </button>
        <button
          class="m-player-btn"
          aria-label="播放队列"
          aria-controls="mobile-queue"
          :aria-expanded="mobileQueueOpen"
          @click="toggleMobileQueue"
        >
          <Icon :icon="mdiPlaylistMusic" />
        </button>
      </div>
    </section>

    <!-- Persistent on every authenticated screen, including the lyric stage. -->
    <nav class="m-tabbar" aria-label="主要导航">
      <RouterLink to="/" class="m-tab" :class="{ active: route.path === '/' }">
        <Icon :icon="mdiCompassOutline" class="tab-icon" />
        <span class="tab-label">发现</span>
      </RouterLink>
      <RouterLink to="/search" class="m-tab" :class="{ active: route.path === '/search' }">
        <Icon :icon="mdiMagnify" class="tab-icon" />
        <span class="tab-label">搜索</span>
      </RouterLink>
      <RouterLink to="/library" class="m-tab" :class="{ active: route.path === '/library' || route.name === 'history' || route.name === 'playlist' || route.name === 'album' }">
        <Icon :icon="mdiMusicBoxMultipleOutline" class="tab-icon" />
        <span class="tab-label">音乐库</span>
      </RouterLink>
      <RouterLink to="/settings" class="m-tab" :class="{ active: route.path.startsWith('/settings') }">
        <Icon :icon="mdiCogOutline" class="tab-icon" />
        <span class="tab-label">设置</span>
      </RouterLink>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Icon from './components/Icon.vue';
import {
  mdiCogOutline,
  mdiCompassOutline,
  mdiMagnify,
  mdiMusicBoxMultipleOutline,
  mdiPause,
  mdiPlay,
  mdiPlaylistMusic,
  mdiSkipNext,
  mdiSkipPrevious,
} from '@mdi/js';
import { usePlayerStore } from './stores/player.js';
import { useWebSocket } from './composables/useWebSocket.js';
import { useSession } from './composables/useSession.js';
import ConfirmDialog from './components/ConfirmDialog.vue';
import Navbar from './components/Navbar.vue';
import Player from './components/Player.vue';
import CoverArt from './components/CoverArt.vue';
import Toast from './components/Toast.vue';
import Queue from './components/Queue.vue';

const playerStore = usePlayerStore();
const route = useRoute();
const router = useRouter();
const session = useSession();
const reload = () => window.location.reload();
const { connect, disconnect } = useWebSocket();
const showBotGuide = ref(false);
const isPublic = computed(() => route.meta.public === true);
const currentSong = computed(() => playerStore.currentSong);
const mobileQueueOpen = ref(false);
const mobileProgressPct = ref(0);
let syncTimer: ReturnType<typeof setInterval> | null = null;
let mobileRaf: number | null = null;

function updateMobileProgress() {
  const duration = currentSong.value?.duration ?? 0;
  mobileProgressPct.value = duration > 0
    ? Math.min((playerStore.elapsed / duration) * 100, 100)
    : 0;
  mobileRaf = requestAnimationFrame(updateMobileProgress);
}

function toggleMobileQueue() {
  mobileQueueOpen.value = !mobileQueueOpen.value;
}

watch(() => route.fullPath, () => {
  mobileQueueOpen.value = false;
});

watch(() => session.currentUser.value?.id, async (id, previous, onCleanup) => {
  if (previous) playerStore.$reset();
  if (!id) {
    if (previous && !isPublic.value) void router.replace({ name: 'login' });
    return;
  }
  const controller = new AbortController();
  connect();
  onCleanup(() => {
    controller.abort();
    disconnect();
  });
  try {
    await playerStore.fetchBots(controller.signal);
  } catch {
    if (!controller.signal.aborted) playerStore.notify('无法读取机器人列表，请刷新重试。', 'error');
  }
}, { immediate: true });

watch(
  () => route.name === 'home' && session.isAdmin.value && playerStore.botsLoaded && playerStore.bots.length === 0,
  eligible => { showBotGuide.value = eligible && session.claimBotGuide(); },
);

function startBotSetup() {
  showBotGuide.value = false;
  void router.push({ name: 'settings', query: { section: 'bots', create: '1' } });
}

onMounted(() => {
  syncTimer = setInterval(() => playerStore.syncElapsed(), 3000);
  mobileRaf = requestAnimationFrame(updateMobileProgress);
});

onUnmounted(() => {
  if (syncTimer) clearInterval(syncTimer);
  if (mobileRaf !== null) cancelAnimationFrame(mobileRaf);
});
</script>

<style lang="scss">
.public-app,
.app {
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--bg-base);
  color: var(--text-body);
}

.startup-error {
  display: grid;
  min-height: 100dvh;
  padding: 24px;
  gap: 20px;
  place-content: center;
  justify-items: center;
}

.skip-link {
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 1000;
  padding: 8px 16px;
  border-radius: var(--radius-sm);
  background: var(--accent);
  color: var(--ink-inverse);
  font-weight: 600;
  transform: translateY(-150%);

  &:focus {
    transform: translateY(0);
  }
}

.main-content {
  min-height: 100vh;
  margin-left: var(--nav-width);
  padding: 32px var(--page-gutter) 40px;
}

.app.has-song .main-content {
  padding-bottom: calc(var(--player-height) + 32px);
}

.app.is-lyrics .main-content {
  padding: 0 0 var(--player-height);
}

.m-player,
.m-tabbar {
  display: none;
}

@media (max-width: 900px) {
  .main-content {
    margin-left: 0;
    padding: calc(var(--topbar-height) + 20px) 16px calc(var(--tabbar-height) + 28px + env(safe-area-inset-bottom, 0px));
  }

  .app.has-song .main-content {
    padding-bottom: calc(var(--tabbar-height) + var(--mini-player-height) + 28px + env(safe-area-inset-bottom, 0px));
  }

  .app.is-lyrics .main-content {
    padding: var(--topbar-height) 0 calc(var(--tabbar-height) + env(safe-area-inset-bottom, 0px));
  }

  .app.is-lyrics.has-song .main-content {
    padding-bottom: calc(var(--tabbar-height) + var(--mini-player-height) + env(safe-area-inset-bottom, 0px));
  }

  .m-player {
    position: fixed;
    display: flex;
    align-items: center;
    gap: 8px;
    left: 0;
    right: 0;
    bottom: calc(var(--tabbar-height) + env(safe-area-inset-bottom, 0px));
    height: var(--mini-player-height);
    padding: 0 12px;
    border-top: 1px solid var(--border-subtle);
    background: var(--bg-surface);
    z-index: 94;
  }

  .m-player-progress {
    position: absolute;
    top: -1px;
    left: 0;
    right: 0;
    height: 2px;
    background: var(--border-subtle);
  }

  .m-player-progress-fill {
    height: 100%;
    background: var(--live);
  }

  .m-player-info {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex: 1;
    min-height: 44px;
  }

  .m-player-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.35;
  }

  .m-player-name,
  .m-player-artist {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .m-player-name {
    color: var(--text-strong);
    font-size: 13px;
    font-weight: 600;
  }

  .m-player-artist {
    color: var(--text-body);
    font-size: 11px;
  }

  .m-player-controls {
    display: flex;
    align-items: center;
    gap: 0;
    flex-shrink: 0;
  }

  .m-player-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 44px;
    color: var(--text-strong);
    font-size: 22px;
  }

  .m-player-btn.is-primary {
    width: 36px;
    height: 36px;
    margin: 0 2px;
    border-radius: 50%;
    background: var(--live);
    color: var(--live-ink);
    font-size: 25px;
  }

  .m-tabbar {
    position: fixed;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    left: 0;
    right: 0;
    bottom: 0;
    height: calc(var(--tabbar-height) + env(safe-area-inset-bottom, 0px));
    padding-bottom: env(safe-area-inset-bottom, 0px);
    border-top: 1px solid var(--border-subtle);
    background: var(--bg-surface);
    z-index: 98;
  }

  .app .mobile-queue {
    bottom: calc(var(--tabbar-height) + env(safe-area-inset-bottom, 0px));
  }

  .app.has-song .mobile-queue {
    bottom: calc(var(--tabbar-height) + var(--mini-player-height) + env(safe-area-inset-bottom, 0px));
  }

  .m-tab {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-width: 44px;
    min-height: 44px;
    color: var(--text-body);
    font-size: 11px;
    position: relative;
  }

  .m-tab .tab-icon {
    font-size: 20px;
  }

  .m-tab.active {
    color: var(--text-strong);
    font-weight: 600;
  }

  .m-tab.active::before {
    content: '';
    position: absolute;
    top: 0;
    width: 24px;
    height: 2px;
    background: var(--accent-soft);
  }
}

@media (max-width: 360px) {
  .m-player-btn {
    width: 36px;
  }
}
</style>
