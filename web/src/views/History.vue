<template>
  <div class="history-page">
    <button type="button" class="back-link" @click="$router.back()">
      <Icon :icon="mdiArrowLeft" aria-hidden="true" />
      返回
    </button>
    <header class="page-head">
      <div>
        <h1>播放历史</h1>
        <p>当前机器人的播放记录，最近播放的排在前面。</p>
      </div>
      <span v-if="!loading && !error && history.length > 0" class="history-count">{{ history.length }} 首</span>
    </header>

    <div v-if="loading" class="song-panel" aria-busy="true" aria-label="正在加载播放历史">
      <div v-for="n in 6" :key="n" class="skeleton-row">
        <div class="skeleton-block cover" /><div class="skeleton-lines"><div class="skeleton-block line" /><div class="skeleton-block line short" /></div>
      </div>
    </div>

    <div v-else-if="error" class="state-panel" role="alert">
      <Icon :icon="mdiCloudAlertOutline" />
      <h2>播放历史加载失败</h2>
      <p>请检查服务器连接后重试。</p>
      <button type="button" class="btn-secondary" @click="loadHistory">重试</button>
    </div>

    <div v-else-if="history.length === 0" class="state-panel" role="status">
      <Icon :icon="mdiHistory" />
      <h2>暂无播放记录</h2>
      <p>当前机器人开始播放歌曲后，历史会出现在这里。</p>
      <RouterLink to="/" class="btn-secondary">去发现音乐</RouterLink>
    </div>

    <div v-else class="song-panel">
      <SongCard
        v-for="(song, i) in history"
        :key="`${song.platform}-${song.id}-${i}`"
        :song="song"
        :index="i + 1"
        :active="store.currentSong?.id === song.id"
        @play="store.playSong(song)"
        @playNext="store.playNextSong(song)"
        @add="store.addSong(song)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import Icon from '../components/Icon.vue';
import { mdiArrowLeft, mdiCloudAlertOutline, mdiHistory } from '@mdi/js';
import axios from 'axios';
import { usePlayerStore, type Song } from '../stores/player.js';
import SongCard from '../components/SongCard.vue';

const store = usePlayerStore();
const history = ref<Song[]>([]);
const loading = ref(true);
const error = ref(false);

async function loadHistory() {
  loading.value = true;
  error.value = false;
  try {
    if (!store.activeBotId) await store.fetchBots();
    if (store.activeBotId) {
      const res = await axios.get(`/api/player/${store.activeBotId}/history`);
      history.value = Array.isArray(res.data.history) ? res.data.history : [];
    } else {
      history.value = [];
    }
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(loadHistory);
</script>

<style lang="scss" scoped>
.history-page { max-width: 1280px; margin: 0 auto; }
.back-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  margin: -8px 0 10px -4px;
  padding: 0 4px;
  color: var(--text-body);
  font-size: 13px;
}
.back-link:hover { color: var(--text-strong); }
.back-link :deep(svg) { font-size: 18px; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 24px; }
.page-head h1 { font-size: var(--fs-hero); }
.page-head p { margin-top: 8px; color: var(--text-body); font-size: 14px; }
.history-count { padding-bottom: 4px; color: var(--text-body); font-size: 13px; white-space: nowrap; }

.song-panel {
  overflow: visible;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  background: var(--bg-surface);
}

.state-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 760px;
  margin: 26px 0;
  padding: 56px 24px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  text-align: center;
}
.state-panel > :first-child { margin-bottom: 16px; color: var(--text-muted); font-size: 46px; }
.state-panel h2 { font-size: 18px; }
.state-panel p { margin-top: 8px; color: var(--text-body); font-size: 13px; line-height: 1.8; }
.state-panel button, .state-panel a { display: inline-flex; align-items: center; min-height: 44px; margin-top: 20px; padding: 0 18px; border: 1px solid var(--text-muted); border-radius: var(--radius-sm); color: var(--text-body); font-size: 13px; }
.state-panel button:hover, .state-panel a:hover { border-color: var(--accent-soft); color: var(--text-strong); }

.skeleton-row { display: flex; align-items: center; gap: 16px; min-height: 64px; padding: 8px 16px; border-bottom: 1px solid var(--border-subtle); }
.skeleton-row:last-child { border-bottom: 0; }
.skeleton-block { background: var(--bg-elevated); }
.skeleton-block.cover { width: 40px; height: 40px; flex-shrink: 0; border-radius: 8px; }
.skeleton-lines { flex: 1; }
.skeleton-block.line { width: 46%; max-width: 360px; height: 12px; border-radius: 4px; }
.skeleton-block.short { width: 24%; margin-top: 8px; }

@media (max-width: 760px) {
  .page-head { margin-bottom: 20px; }
  .page-head h1 { font-size: 24px; }
  .state-panel { margin: 16px 0; padding: 40px 16px; }
}
</style>
