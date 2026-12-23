<template>
  <div class="lyrics-page">
    <button type="button" class="back-btn" @click="goBack">
      <Icon icon="mdi:arrow-left" aria-hidden="true" />
      返回
    </button>

    <div v-if="currentSong" class="lyrics-content">
      <div class="lyrics-left">
        <CoverArt :url="currentSong.coverUrl" :size="300" :radius="14" :show-shadow="false" class="album-cover" />
        <div class="song-meta">
          <h1 class="song-name" :title="currentSong.name">{{ currentSong.name }}</h1>
          <p class="song-artist">{{ currentSong.artist }}</p>
        </div>
      </div>

      <div class="lyrics-right">
        <div v-if="loading" class="lyrics-state" aria-busy="true" aria-label="正在加载歌词">
          <div class="loading-lines" aria-hidden="true">
            <span v-for="n in 5" :key="n" :style="{ width: `${[78, 56, 88, 64, 72][n - 1]}%` }" />
          </div>
          <p>正在加载歌词…</p>
        </div>
        <div v-else-if="error" class="lyrics-state" role="alert">
          <Icon icon="mdi:cloud-alert-outline" />
          <h2>歌词加载失败</h2>
          <p>暂时无法获取这首歌的歌词，音乐不会受到影响。</p>
          <button type="button" class="btn-secondary" @click="fetchLyrics">重试</button>
        </div>
        <div v-else-if="lines.length === 0" class="lyrics-state" role="status">
          <Icon icon="mdi:music-note-off-outline" />
          <h2>这首歌暂时没有歌词</h2>
          <p>可以返回继续浏览，或者换一首歌再回来看看。</p>
          <RouterLink to="/" class="btn-secondary">继续浏览</RouterLink>
        </div>
        <div v-else ref="scrollContainer" class="lyrics-scroll">
          <div class="lyrics-inner" :style="{ transform: `translateY(${scrollOffset}px)` }">
            <div class="lyrics-spacer" />
            <button
              v-for="(line, i) in lines"
              :key="i"
              :ref="(el) => { if (el) lineRefs[i] = el as HTMLElement }"
              type="button"
              class="lyrics-line"
              :class="{ active: i === activeLine }"
              :aria-current="i === activeLine ? 'true' : undefined"
              :aria-label="`从这一句继续播放：${line.text}`"
              @click="seekToLine(i)"
            >
              <span class="lyrics-text">{{ line.text }}</span>
              <span v-if="line.translation" class="lyrics-translation">{{ line.translation }}</span>
            </button>
            <div class="lyrics-spacer" />
          </div>
        </div>
      </div>
    </div>

    <div v-else class="no-song" role="status">
      <span class="no-song-icon"><Icon icon="mdi:music-rest-off" /></span>
      <h1>现在没有正在播放的歌曲</h1>
      <p>从发现或搜索中选一首歌，歌词会在这里跟随播放进度。</p>
      <RouterLink to="/search" class="btn-secondary">去搜索音乐</RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import { Icon } from '@iconify/vue';
import axios from 'axios';
import { usePlayerStore } from '../stores/player.js';
import CoverArt from '../components/CoverArt.vue';

interface LyricLine {
  time: number;
  text: string;
  translation?: string;
}

const router = useRouter();
const store = usePlayerStore();
const currentSong = computed(() => store.currentSong);

const lines = ref<LyricLine[]>([]);
const activeLine = ref(-1);
const loading = ref(false);
const error = ref(false);
const scrollContainer = ref<HTMLElement | null>(null);
const lineRefs = ref<Record<number, HTMLElement>>({});
const scrollOffset = ref(0);
let syncTimer: ReturnType<typeof setInterval> | null = null;

function goBack() {
  if (window.history.length > 1) router.back();
  else router.push('/');
}

async function fetchLyrics() {
  const song = currentSong.value;
  if (!song) return;
  loading.value = true;
  error.value = false;
  lines.value = [];
  activeLine.value = -1;
  lineRefs.value = {};
  scrollOffset.value = 0;
  try {
    const res = await axios.get(`/api/music/lyrics/${song.id}`, { params: { platform: song.platform } });
    if (currentSong.value?.id !== song.id) return;
    lines.value = Array.isArray(res.data.lyrics) ? res.data.lyrics : [];
    await nextTick();
    syncLyrics();
  } catch {
    if (currentSong.value?.id === song.id) {
      error.value = true;
      lines.value = [];
    }
  } finally {
    if (currentSong.value?.id === song.id) loading.value = false;
  }
}

function findActiveLine(elapsed: number): number {
  if (lines.value.length === 0) return -1;
  let idx = -1;
  for (let i = 0; i < lines.value.length; i++) {
    if (lines.value[i].time <= elapsed) idx = i;
    else break;
  }
  return idx;
}

function scrollToActiveLine(idx: number) {
  const el = lineRefs.value[idx];
  const container = scrollContainer.value;
  if (!el || !container) return;
  const containerHeight = container.clientHeight;
  const lineTop = el.offsetTop;
  const lineHeight = el.offsetHeight;
  scrollOffset.value = -(lineTop - containerHeight / 2 + lineHeight / 2);
}

function syncLyrics() {
  if (lines.value.length === 0) return;
  const idx = findActiveLine(store.elapsed);
  if (idx !== activeLine.value && idx >= 0) {
    activeLine.value = idx;
    scrollToActiveLine(idx);
  }
}

async function seekToLine(index: number) {
  const line = lines.value[index];
  if (!line) return;
  activeLine.value = index;
  scrollToActiveLine(index);
  try {
    await store.seek(line.time);
  } catch {
    store.notify('跳转到这一句失败，请稍后重试', 'error');
  }
}

function startSync() {
  stopSync();
  syncTimer = setInterval(syncLyrics, 500);
}
function stopSync() {
  if (syncTimer) {
    clearInterval(syncTimer);
    syncTimer = null;
  }
}

watch(currentSong, () => {
  void fetchLyrics();
});

onMounted(() => {
  if (currentSong.value) void fetchLyrics();
  startSync();
});
onUnmounted(stopSync);
</script>

<style lang="scss" scoped>
.lyrics-page {
  display: flex;
  flex-direction: column;
  height: calc(100vh - var(--player-height));
  height: calc(100dvh - var(--player-height));
  min-height: 480px;
  padding: 24px 32px 22px;
  background: var(--bg-base);
}

.back-btn {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 6px;
  min-height: 44px;
  margin: -6px 0 10px -6px;
  padding: 0 6px;
  color: var(--text-body);
  font-size: 13px;
}
.back-btn:hover { color: var(--text-strong); }
.back-btn :deep(svg) { font-size: 18px; }

.lyrics-content {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: clamp(24px, 4vw, 56px);
  flex: 1;
  width: 100%;
  max-width: 1240px;
  min-height: 0;
  margin: 0 auto;
}

.lyrics-left {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
  min-width: 0;
  padding-bottom: 28px;
}
.album-cover {
  display: block;
  width: clamp(200px, 22vw, 300px) !important;
  height: auto !important;
  aspect-ratio: 1 / 1;
  flex-shrink: 0;
}
.song-meta { max-width: 100%; text-align: center; }
.song-name {
  overflow: hidden;
  color: var(--text-strong);
  font-size: 22px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.song-artist { margin-top: 5px; color: var(--text-body); font-size: 14px; }

.lyrics-right {
  position: relative;
  min-width: 0;
  min-height: 0;
  max-width: 640px;
  overflow: hidden;
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 13%, #000 86%, transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0%, #000 13%, #000 86%, transparent 100%);
}
.lyrics-scroll { position: relative; height: 100%; overflow: hidden; }
.lyrics-inner {
  will-change: transform;
  transition: transform 0.32s cubic-bezier(0.25, 0.1, 0.25, 1);
}
.lyrics-spacer { height: 38%; }

.lyrics-line {
  position: relative;
  display: block;
  width: 100%;
  padding: 12px 0 12px 20px;
  border-radius: 4px;
  text-align: left;
  font: inherit;
  transition: background var(--transition-fast);
}
.lyrics-line::before {
  content: '';
  position: absolute;
  top: 18px;
  bottom: 18px;
  left: 0;
  width: 2px;
  background: var(--live);
  opacity: 0;
  transition: opacity var(--transition-fast);
}
.lyrics-line:hover { background: var(--hover-bg); }
.lyrics-line.active::before { opacity: 1; }
.lyrics-text {
  display: block;
  color: var(--text-body);
  font-size: 23px;
  font-weight: 400;
  line-height: 1.5;
  transition: color 0.2s ease, font-size 0.2s ease;
}
.lyrics-line:hover .lyrics-text { color: var(--text-strong); }
.lyrics-translation {
  display: block;
  margin-top: 5px;
  color: var(--text-body);
  font-size: 16px;
  line-height: 1.55;
}
.lyrics-line.active .lyrics-text { color: var(--text-strong); font-size: 34px; font-weight: 600; line-height: 1.42; }

.lyrics-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 260px;
  padding: 24px;
  text-align: center;
}
.lyrics-state > :deep(svg) { margin-bottom: 14px; color: var(--text-muted); font-size: 42px; }
.lyrics-state h2 { color: var(--text-strong); font-size: 21px; }
.lyrics-state p { max-width: 420px; margin-top: 8px; color: var(--text-body); font-size: 13px; line-height: 1.8; }
.lyrics-state > button, .lyrics-state > a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  margin-top: 18px;
  padding: 0 18px;
  border: 1px solid var(--text-muted);
  border-radius: var(--radius-sm);
  color: var(--text-body);
  font-size: 13px;
}
.lyrics-state > button:hover, .lyrics-state > a:hover { border-color: var(--accent-soft); color: var(--text-strong); }
.loading-lines { display: flex; flex-direction: column; gap: 16px; width: min(420px, 80%); margin-bottom: 18px; }
.loading-lines span { display: block; height: 20px; border-radius: 5px; background: var(--bg-surface); animation: pulse 1.4s ease-in-out infinite alternate; }
@keyframes pulse { from { opacity: 0.45; } to { opacity: 1; } }

.no-song {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px;
  text-align: center;
}
.no-song-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 76px;
  height: 76px;
  margin-bottom: 20px;
  border: 1px solid var(--border-subtle);
  border-radius: 50%;
  color: var(--text-muted);
  font-size: 38px;
}
.no-song h1 { color: var(--text-strong); font-size: 23px; }
.no-song p { max-width: 420px; margin-top: 9px; color: var(--text-body); font-size: 13px; line-height: 1.8; }
.no-song a { display: inline-flex; align-items: center; min-height: 44px; margin-top: 20px; padding: 0 18px; border: 1px solid var(--text-muted); border-radius: var(--radius-sm); color: var(--text-body); font-size: 13px; }
.no-song a:hover { border-color: var(--accent-soft); color: var(--text-strong); }

@media (max-width: 900px) {
  .lyrics-page {
    height: calc(100dvh - var(--topbar-height) - var(--tabbar-height) - env(safe-area-inset-bottom, 0px));
    min-height: 0;
    padding: 0 16px 4px;
  }
  :global(.app.has-song) .lyrics-page {
    height: calc(100dvh - var(--topbar-height) - var(--tabbar-height) - var(--mini-player-height) - env(safe-area-inset-bottom, 0px));
  }
  .back-btn { margin: 0 0 0 -4px; font-size: 13px; }
  .lyrics-content { display: flex; flex-direction: column; gap: 4px; }
  .lyrics-left {
    flex-direction: row;
    flex-shrink: 0;
    justify-content: flex-start;
    gap: 12px;
    padding: 2px 0 8px;
  }
  .album-cover { width: 56px !important; height: 56px !important; border-radius: 6px; }
  .song-meta { flex: 1; min-width: 0; text-align: left; }
  .song-name { font-size: 15px; }
  .song-artist { margin-top: 2px; font-size: 12px; }
  .lyrics-right { flex: 1; width: 100%; max-width: none; min-height: 0; }
  .lyrics-line { padding: 10px 0 10px 14px; }
  .lyrics-line::before { top: 16px; bottom: 16px; }
  .lyrics-text { font-size: 19px; line-height: 1.55; }
  .lyrics-translation { font-size: 14px; margin-top: 3px; }
  .lyrics-line.active .lyrics-text { font-size: 26px; line-height: 1.45; }
  .no-song h1 { font-size: 21px; }
  .lyrics-state { min-height: 180px; }
}
</style>
