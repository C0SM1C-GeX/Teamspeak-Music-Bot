<template>
  <div v-if="currentSong" class="player-wrapper">
    <Queue id="desktop-queue" :open="showQueue" @close="showQueue = false" />

    <section class="player-bar" aria-label="播放控制">
      <PlaybackProgress />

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
import { computed, ref } from 'vue';
import PlaybackProgress from './PlaybackProgress.vue';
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

const currentElapsed = computed(() => store.elapsed);

function formatTime(seconds: number): string {
  if (!seconds || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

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
