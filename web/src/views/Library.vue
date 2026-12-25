<template>
  <div class="library-page">
    <header class="page-head">
      <h1>音乐库</h1>
      <p>你的歌单和最近播放，都集中在这里。</p>
    </header>

    <section v-if="userAvailable.length > 0" class="library-section" aria-labelledby="library-playlists">
      <div class="section-head">
        <h2 id="library-playlists">
          我的歌单
          <span v-if="!playlistsLoading && currentUserPlaylists.length > 0" class="section-count">{{ currentUserPlaylists.length }}</span>
        </h2>
        <SourceTabs v-model="userSource" :sources="userAvailable" aria-label="我的歌单来源" />
      </div>
      <div v-if="playlistsLoading" class="playlist-grid" aria-busy="true" aria-label="正在加载歌单">
        <div v-for="n in 6" :key="n" class="skeleton-card">
          <div class="skeleton-cover" /><div class="skeleton-line" /><div class="skeleton-line short" />
        </div>
      </div>
      <div v-else-if="currentUserPlaylists.length > 0" class="playlist-grid">
        <RouterLink
          v-for="pl in currentUserPlaylists"
          :key="`${pl.platform}-${pl.id}`"
          :to="`/playlist/${pl.id}?platform=${pl.platform}`"
          class="playlist-card"
        >
          <CoverArt :url="pl.coverUrl" :size="160" :radius="10" class="playlist-cover" />
          <span class="playlist-name">{{ pl.name }}</span>
          <span class="playlist-count">{{ pl.songCount }} 首</span>
        </RouterLink>
      </div>
      <div v-else class="inline-empty" role="status">
        <Icon icon="mdi:playlist-music-outline" />
        <span>该来源暂无歌单，可以切换到另一个来源。</span>
      </div>
    </section>

    <section v-if="userAvailable.length > 0 || history.length > 0 || historyError" class="library-section" aria-labelledby="library-recent">
      <div class="section-head">
        <h2 id="library-recent">最近播放</h2>
        <RouterLink v-if="history.length > 0" to="/history" class="view-all">
          查看全部 <Icon icon="mdi:arrow-right" />
        </RouterLink>
      </div>
      <div v-if="historyLoading" class="song-panel" aria-busy="true" aria-label="正在加载最近播放">
        <div v-for="n in 5" :key="n" class="skeleton-row">
          <div class="skeleton-block cover" /><div class="skeleton-lines"><div class="skeleton-block line" /><div class="skeleton-block line short" /></div>
        </div>
      </div>
      <div v-else-if="historyError" class="notice-panel" role="alert">
        <Icon icon="mdi:cloud-alert-outline" />
        <div><strong>最近播放加载失败</strong><p>请检查连接后重试，已有歌单不受影响。</p></div>
        <button type="button" class="btn-secondary" @click="loadHistory">重试</button>
      </div>
      <div v-else-if="history.length > 0" class="song-panel">
        <SongCard
          v-for="(song, i) in history.slice(0, 10)"
          :key="`hist-${song.platform}-${song.id}-${i}`"
          :song="song"
          :index="i + 1"
          :active="store.currentSong?.id === song.id"
          @play="store.play(song.name, song.platform)"
          @playNext="store.playNextSong(song)"
          @add="store.addSong(song)"
        />
      </div>
      <div v-else class="inline-empty" role="status">
        <Icon icon="mdi:history" />
        <span>暂无播放记录。开始播放一首歌后，这里会留下足迹。</span>
      </div>
    </section>

    <div v-if="!historyLoading && userAvailable.length === 0 && history.length === 0 && !historyError" class="unified-empty">
      <span class="empty-icon"><Icon icon="mdi:music-box-outline" /></span>
      <h2>音乐库还是空的</h2>
      <template v-if="isAdmin">
        <p>登录网易云音乐或 QQ 音乐后，这里会显示你的歌单和播放记录。</p>
        <RouterLink to="/settings?section=music" class="btn-secondary">前往音乐账号设置</RouterLink>
      </template>
      <p v-else>管理员登录音乐服务后，这里会显示共享歌单。</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { Icon } from '@iconify/vue';
import axios from 'axios';
import { usePlayerStore, type Song, type Source } from '../stores/player.js';
import { loadTabSource, saveTabSource } from '../stores/sourceTabs.js';
import CoverArt from '../components/CoverArt.vue';
import SongCard from '../components/SongCard.vue';
import SourceTabs from '../components/SourceTabs.vue';
import { useSession } from '../composables/useSession.js';

const { isAdmin } = useSession();
const store = usePlayerStore();

const history = ref<Song[]>([]);
const historyLoading = ref(true);
const historyError = ref(false);
const playlistsLoading = ref(true);

const userAvailable = computed<Source[]>(() => store.availableSources);
const userSource = ref<Source>(loadTabSource('library.user'));
watch(userSource, (v) => saveTabSource('library.user', v));

const userSourceSafe = computed<Source>(() =>
  userAvailable.value.includes(userSource.value)
    ? userSource.value
    : userAvailable.value[0] ?? 'netease'
);
const currentUserPlaylists = computed(() => store.userPlaylists[userSourceSafe.value] ?? []);

async function loadHistory() {
  historyLoading.value = true;
  historyError.value = false;
  try {
    if (!store.activeBotId) await store.fetchBots();
    if (store.activeBotId) {
      const res = await axios.get(`/api/player/${store.activeBotId}/history`);
      history.value = Array.isArray(res.data.history) ? res.data.history : [];
    } else {
      history.value = [];
    }
  } catch {
    historyError.value = true;
  } finally {
    historyLoading.value = false;
  }
}

onMounted(async () => {
  await Promise.all([
    loadHistory(),
    store.fetchHomeData().catch(() => undefined).finally(() => { playlistsLoading.value = false; }),
  ]);
});
</script>

<style lang="scss" scoped>
.library-page { max-width: 1280px; margin: 0 auto; }
.page-head { margin-bottom: 30px; }
.page-head h1 { font-size: var(--fs-hero); letter-spacing: -0.025em; }
.page-head p { margin-top: 8px; color: var(--text-body); font-size: 14px; }

.library-section { margin-bottom: 40px; }
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}
.section-head h2 { font-size: 21px; }
.section-count { margin-left: 5px; color: var(--text-body); font-size: 12px; font-weight: 500; vertical-align: middle; }
.view-all {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  min-height: 44px;
  padding: 0 4px;
  color: var(--text-body);
  font-size: 13px;
  white-space: nowrap;
}
.view-all:hover { color: var(--text-strong); text-decoration: underline; }

.playlist-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(158px, 1fr));
  gap: 24px 18px;
}
.playlist-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border-radius: var(--radius-sm);
  color: inherit;
}
.playlist-cover {
  display: block;
  width: 100% !important;
  height: auto !important;
  aspect-ratio: 1 / 1;
  margin-bottom: 10px;
  transition: border-color var(--transition-fast);
}
.playlist-card:hover .playlist-cover { border-color: var(--text-muted); }
.playlist-name {
  display: -webkit-box;
  overflow: hidden;
  color: var(--text-strong);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.45;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.playlist-count { margin-top: 4px; color: var(--text-body); font-size: 12px; }

.song-panel {
  overflow: visible;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background: var(--bg-surface);
}
.song-panel > :deep(.song-card:first-child) { border-radius: var(--radius-md) var(--radius-md) 0 0; }
.song-panel > :deep(.song-card:last-child) { border-radius: 0 0 var(--radius-md) var(--radius-md); }
.song-panel > :deep(.song-card:only-child) { border-radius: var(--radius-md); }

.inline-empty {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 70px;
  padding: 18px 20px;
  border: 1px dashed var(--border-subtle);
  border-radius: var(--radius-md);
  color: var(--text-body);
  font-size: 13px;
}
.inline-empty :deep(svg) { flex-shrink: 0; font-size: 24px; color: var(--text-body); }

.notice-panel {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 20px;
  border: 1px solid var(--text-muted);
  border-radius: var(--radius-md);
  background: var(--bg-surface);
}
.notice-panel > :first-child { flex-shrink: 0; font-size: 26px; color: var(--text-strong); }
.notice-panel > div { flex: 1; min-width: 0; }
.notice-panel strong { color: var(--text-strong); font-weight: 600; }
.notice-panel p { margin-top: 3px; color: var(--text-body); font-size: 13px; }

.unified-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 680px;
  margin: 32px 0;
  padding: 52px 28px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
  text-align: center;
}
.empty-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  margin-bottom: 18px;
  border: 1px solid var(--border-subtle);
  border-radius: 50%;
  color: var(--text-muted);
  font-size: 34px;
}
.unified-empty h2 { color: var(--text-strong); font-size: 20px; }
.unified-empty p { max-width: 430px; margin-top: 8px; color: var(--text-body); font-size: 13px; line-height: 1.8; }
.unified-empty a { display: inline-flex; align-items: center; min-height: 44px; margin-top: 20px; padding: 0 18px; border: 1px solid var(--text-muted); border-radius: var(--radius-sm); color: var(--text-body); font-size: 13px; }
.unified-empty a:hover { border-color: var(--accent-soft); color: var(--text-strong); }

.skeleton-card { min-width: 0; }
.skeleton-cover { width: 100%; aspect-ratio: 1 / 1; border: 1px solid var(--border-subtle); border-radius: 10px; background: var(--bg-surface); animation: pulse 1.4s ease-in-out infinite alternate; }
.skeleton-line { width: 78%; height: 12px; margin-top: 12px; border-radius: 4px; background: var(--bg-surface); animation: pulse 1.4s ease-in-out infinite alternate; }
.skeleton-line.short { width: 46%; margin-top: 8px; }
.skeleton-row { display: flex; align-items: center; gap: 14px; min-height: 62px; padding: 8px 14px; border-bottom: 1px solid var(--border-subtle); }
.skeleton-row:last-child { border-bottom: 0; }
.skeleton-block { background: var(--bg-elevated); animation: pulse 1.4s ease-in-out infinite alternate; }
.skeleton-block.cover { width: 40px; height: 40px; flex-shrink: 0; border-radius: 8px; }
.skeleton-lines { flex: 1; }
.skeleton-block.line { width: 46%; max-width: 360px; height: 12px; border-radius: 4px; }
.skeleton-block.short { width: 24%; margin-top: 8px; }
@keyframes pulse { from { opacity: 0.45; } to { opacity: 1; } }

@media (max-width: 760px) {
  .page-head { margin-bottom: 24px; }
  .page-head h1 { font-size: 29px; }
  .library-section { margin-bottom: 32px; }
  .section-head h2 { font-size: 19px; }
  .playlist-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px 13px; }
  .notice-panel { align-items: flex-start; flex-wrap: wrap; }
  .notice-panel > div { flex-basis: calc(100% - 42px); }
  .notice-panel > button { margin-left: 38px; }
  .unified-empty { margin: 18px 0; padding: 36px 18px; }
}
</style>
