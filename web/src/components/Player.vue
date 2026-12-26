<template>
  <div v-if="currentSong" class="player-wrapper">
    <Queue id="desktop-queue" :open="showQueue" @close="showQueue = false" />

    <section class="player-bar" aria-label="播放控制">
      <div
        ref="progressBarRef"
        class="progress-bar-container"
        role="slider"
        tabindex="0"
        aria-label="播放进度"
        :aria-valuemin="0"
        :aria-valuemax="Math.max(1, Math.round(currentSong.duration || 0))"
        :aria-valuenow="Math.round(currentElapsed)"
        :aria-valuetext="`${formatTime(currentElapsed)} / ${formatTime(currentSong.duration || 0)}`"
        @click="onProgressClick"
        @keydown="onProgressKey"
        @mousemove="onProgressHover"
        @mouseleave="progressTooltipVisible = false"
      >
        <div class="progress-bar-bg">
          <div class="progress-bar-fill" :style="{ width: progressPercent + '%' }" />
          <div class="progress-bar-thumb" :style="{ left: progressPercent + '%' }" />
        </div>
        <div
          v-if="progressTooltipVisible"
          class="progress-tooltip"
          :style="{ left: progressTooltipX + 'px' }"
        >
          {{ progressTooltipTime }}
        </div>
      </div>

      <button type="button" class="player-left" aria-label="打开歌词与播放详情" @click="toggleLyrics">
        <CoverArt :url="currentSong.coverUrl" :size="44" :radius="6" />
        <span class="song-info">
          <span class="song-name" :title="currentSong.name">{{ currentSong.name }}</span>
          <span class="song-artist">
            <span v-if="showBotBadge" class="bot-badge">{{ activeBot?.name }}</span>
            <span class="artist-name" :title="currentSong.artist">{{ currentSong.artist }}</span>
          </span>
        </span>
      </button>

      <div class="player-center">
        <span class="time-display time-current" aria-hidden="true">{{ formatTime(currentElapsed) }}</span>
        <button type="button" class="control-btn" aria-label="上一首" @click="store.prev()">
          <Icon :icon="mdiSkipPrevious" />
        </button>
        <button
          type="button"
          class="play-btn"
          :aria-label="store.isPlaying ? '暂停' : '播放'"
          @click="togglePlay"
        >
          <Icon :icon="store.isPlaying ? mdiPause : mdiPlay" />
        </button>
        <button type="button" class="control-btn" aria-label="下一首" @click="store.next()">
          <Icon :icon="mdiSkipNext" />
        </button>
        <button type="button" class="control-btn mode-btn" :title="modeLabel" :aria-label="`播放模式：${modeLabel}`" @click="cycleMode">
          <Icon :icon="modeIcon" />
          <span class="mode-label">{{ modeLabel }}</span>
        </button>
        <span class="time-display time-total" aria-hidden="true">{{ formatTime(currentSong?.duration ?? 0) }}</span>
      </div>

      <div class="player-right">
        <Icon :icon="mdiVolumeHigh" class="volume-icon" aria-hidden="true" />
        <input
          type="range"
          min="0"
          max="100"
          :value="activeBot?.volume ?? 75"
          aria-label="音量"
          @change="onVolumeChange"
          class="volume-slider"
        />
        <button
          type="button"
          class="control-btn"
          :class="{ active: showQueue }"
          :aria-expanded="showQueue"
          aria-controls="desktop-queue"
          aria-label="播放队列"
          title="播放队列"
          @click="showQueue = !showQueue"
        >
          <Icon :icon="mdiPlaylistMusic" />
        </button>
        <button
          type="button"
          class="control-btn lyrics-btn"
          :class="{ active: route.path === '/lyrics' }"
          aria-label="歌词"
          title="歌词"
          @click="toggleLyrics"
        >
          <Icon :icon="mdiMicrophoneOutline" />
        </button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue';
import Icon from './Icon.vue';
import {
  mdiArrowRight,
  mdiMicrophoneOutline,
  mdiPause,
  mdiPlay,
  mdiPlaylistMusic,
  mdiRepeat,
  mdiShuffle,
  mdiShuffleVariant,
  mdiSkipNext,
  mdiSkipPrevious,
  mdiVolumeHigh,
} from '@mdi/js';
import { useRoute, useRouter } from 'vue-router';
import { usePlayerStore } from '../stores/player.js';
import CoverArt from './CoverArt.vue';
import Queue from './Queue.vue';

const route = useRoute();
const router = useRouter();
const showQueue = ref(false);

const store = usePlayerStore();
const activeBot = computed(() => store.activeBot);
const currentSong = computed(() => store.currentSong);
const showBotBadge = computed(() => store.bots.length > 1);

function toggleLyrics() {
  if (route.path === '/lyrics') {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push('/');
    }
  } else {
    router.push('/lyrics');
  }
}

const currentElapsed = ref(0);
const progressPercent = ref(0);
const progressTooltipVisible = ref(false);
const progressTooltipX = ref(0);
const progressTooltipTime = ref('0:00');
const progressBarRef = ref<HTMLElement | null>(null);
let rafId: number | null = null;

function formatTime(seconds: number): string {
  if (!seconds || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function updateProgress() {
  currentElapsed.value = store.elapsed;
  const duration = currentSong.value?.duration ?? 0;
  progressPercent.value = duration > 0
    ? Math.min((currentElapsed.value / duration) * 100, 100)
    : 0;
  rafId = requestAnimationFrame(updateProgress);
}

async function onProgressClick(e: MouseEvent) {
  const bar = progressBarRef.value;
  if (!bar) return;
  const rect = bar.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const duration = currentSong.value?.duration ?? 0;
  await store.seek(ratio * duration);
}

async function onProgressKey(e: KeyboardEvent) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  const duration = currentSong.value?.duration ?? 0;
  if (duration <= 0) return;
  let target = currentElapsed.value;
  if (e.key === 'ArrowLeft') target -= 5;
  if (e.key === 'ArrowRight') target += 5;
  if (e.key === 'Home') target = 0;
  if (e.key === 'End') target = duration;
  await store.seek(Math.max(0, Math.min(duration, target)));
}

function onProgressHover(e: MouseEvent) {
  const bar = progressBarRef.value;
  if (!bar) return;
  const rect = bar.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const duration = currentSong.value?.duration ?? 0;
  progressTooltipVisible.value = true;
  progressTooltipX.value = Math.max(32, Math.min(rect.width - 32, e.clientX - rect.left));
  progressTooltipTime.value = formatTime(ratio * duration);
}

onMounted(() => {
  rafId = requestAnimationFrame(updateProgress);
});

onUnmounted(() => {
  if (rafId !== null) cancelAnimationFrame(rafId);
});

function togglePlay() {
  if (store.isPlaying) {
    store.pause();
  } else {
    store.resume();
  }
}

function onVolumeChange(e: Event) {
  const target = e.target as HTMLInputElement;
  store.setVolume(parseInt(target.value));
}

const modeOrder = ['seq', 'loop', 'random', 'rloop'] as const;
const modeIcons: Record<string, string> = {
  seq: mdiArrowRight,
  loop: mdiRepeat,
  random: mdiShuffle,
  rloop: mdiShuffleVariant,
};
const modeLabels: Record<string, string> = {
  seq: '顺序',
  loop: '循环',
  random: '随机',
  rloop: '随机循环',
};

const currentMode = computed(() => activeBot.value?.playMode ?? 'seq');
const modeIcon = computed(() => modeIcons[currentMode.value] ?? modeIcons.seq);
const modeLabel = computed(() => modeLabels[currentMode.value] ?? modeLabels.seq);

function cycleMode() {
  const idx = modeOrder.indexOf(currentMode.value as typeof modeOrder[number]);
  const next = modeOrder[(idx + 1) % modeOrder.length];
  store.setMode(next);
}
</script>

<style lang="scss" scoped>
.player-wrapper {
  position: fixed;
  left: var(--nav-width);
  right: 0;
  bottom: 0;
  z-index: 100;
}

.player-bar {
  position: relative;
  display: grid;
  grid-template-columns: minmax(180px, 1fr) auto minmax(170px, 1fr);
  align-items: center;
  gap: 20px;
  height: var(--player-height);
  padding: 0 24px;
  background: var(--bg-surface);
  border-top: 1px solid var(--border-subtle);
}

.progress-bar-container {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  height: 16px;
  cursor: pointer;
  outline-offset: -2px;
}

.progress-bar-bg {
  position: relative;
  width: 100%;
  height: 4px;
  border-radius: 2px;
  background: var(--border-subtle);
}

.progress-bar-fill {
  height: 100%;
  border-radius: inherit;
  background: var(--live);
}

.progress-bar-thumb {
  position: absolute;
  top: 50%;
  width: 10px;
  height: 10px;
  margin-left: -4px;
  border-radius: 50%;
  background: var(--live);
  opacity: 0;
  transform: translateY(-50%);
  transition: opacity var(--transition-fast);
}

.progress-bar-container:hover .progress-bar-thumb,
.progress-bar-container:focus-visible .progress-bar-thumb {
  opacity: 1;
}

.progress-tooltip {
  position: absolute;
  bottom: 16px;
  padding: 4px 8px;
  border: 1px solid var(--border-subtle);
  border-radius: 5px;
  background: var(--bg-base);
  color: var(--text-strong);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  transform: translateX(-50%);
  pointer-events: none;
}

.player-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  min-height: 44px;
  padding: 0;
  text-align: left;
  border-radius: var(--radius-sm);
}

.song-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
  line-height: 1.4;
}

.song-name,
.artist-name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.song-name {
  color: var(--text-strong);
  font-size: 14px;
  font-weight: 600;
}

.song-artist {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--text-body);
  font-size: 12px;
}

.bot-badge {
  flex-shrink: 0;
  max-width: 92px;
  overflow: hidden;
  padding: 1px 4px;
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  color: var(--text-body);
  font-size: 12px;
  text-overflow: ellipsis;
}

.player-center {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.time-display {
  min-width: 40px;
  font-family: var(--font-mono);
  color: var(--text-body);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.control-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 38px;
  height: 44px;
  border-radius: var(--radius-sm);
  color: var(--text-body);
  font-size: 20px;
  transition: background-color var(--transition-fast), color var(--transition-fast);
}

.control-btn:hover {
  background: var(--hover-bg);
  color: var(--text-strong);
}

.control-btn.active {
  background: var(--accent-tint);
  color: var(--accent-soft);
}

.play-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin: 0 3px;
  border-radius: 50%;
  background: var(--live);
  color: var(--live-ink);
  font-size: 24px;
}

.play-btn:hover {
  background: var(--live-hover);
}

.mode-btn {
  width: auto;
  padding: 0 8px;
  font-size: 18px;
}

.mode-label {
  color: var(--text-body);
  font-size: 12px;
  white-space: nowrap;
}

.player-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  min-width: 0;
}

.volume-icon {
  flex-shrink: 0;
  color: var(--text-body);
  font-size: 18px;
}

.volume-slider {
  width: 88px;
  height: 44px;
  accent-color: var(--text-body);
  cursor: pointer;
}

@media (max-width: 900px) {
  .player-wrapper {
    display: none;
  }
}

@media (max-width: 1180px) and (min-width: 901px) {
  .player-bar {
    gap: 12px;
    padding: 0 18px;
  }

  .mode-label,
  .time-display {
    display: none;
  }

  .volume-slider {
    width: 64px;
  }
}
</style>
