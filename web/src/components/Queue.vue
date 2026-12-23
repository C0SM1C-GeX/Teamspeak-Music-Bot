<template>
  <aside class="queue-panel" :class="{ open }" aria-label="播放队列" :aria-hidden="!open">
    <div class="queue-header">
      <div class="queue-heading">
        <h3 class="queue-title">播放队列</h3>
        <span class="queue-count">{{ botQueue.length }} 首</span>
      </div>
      <button
        v-if="botQueue.length > 0"
        type="button"
        class="clear-btn"
        title="清空队列并停止播放"
        aria-label="清空队列并停止播放"
        @click="clearAndStop"
      >
        <Icon icon="mdi:stop-circle-outline" />
      </button>
      <button type="button" class="close-btn" aria-label="关闭播放队列" @click="$emit('close')">
        <Icon icon="mdi:close" />
      </button>
    </div>

    <div v-if="botQueue.length === 0" class="queue-empty">
      <Icon icon="mdi:playlist-music-outline" />
      <span>队列为空</span>
      <small>从发现、搜索或音乐库添加歌曲</small>
    </div>

    <div v-else class="queue-list">
      <div
        v-for="(song, i) in botQueue"
        :key="`${song.id}-${i}`"
        class="queue-item"
        :class="{ active: store.currentSong?.id === song.id }"
        @dblclick="playAtIndex(i)"
      >
        <CoverArt :url="song.coverUrl" :size="38" :radius="4" />
        <div class="queue-song-info">
          <div class="queue-song-name">{{ song.name }}</div>
          <div class="queue-song-artist">{{ song.artist }}</div>
        </div>
        <button type="button" class="queue-play-btn" :aria-label="`播放 ${song.name}`" @click="playAtIndex(i)">
          <Icon icon="mdi:play" />
        </button>
        <button type="button" class="remove-btn" :aria-label="`移除 ${song.name}`" @click="removeSong(i)">
          <Icon icon="mdi:close" />
        </button>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { watch, computed } from 'vue';
import { Icon } from '@iconify/vue';
import axios from 'axios';
import { usePlayerStore } from '../stores/player.js';
import CoverArt from './CoverArt.vue';

const props = defineProps<{
  open: boolean;
}>();

defineEmits<{
  close: [];
}>();

const store = usePlayerStore();
const botQueue = computed(() => store.queue);

watch(() => props.open, (isOpen) => {
  if (isOpen) store.fetchQueue();
});

async function playAtIndex(index: number) {
  await store.playAtIndex(index);
  await store.fetchQueue();
}

async function removeSong(index: number) {
  if (!store.activeBotId) return;
  try {
    await axios.delete(`/api/player/${store.activeBotId}/queue/${index + 1}`);
    await store.fetchQueue();
  } catch {
    // A failed removal leaves the queue unchanged.
  }
}

async function clearAndStop() {
  try {
    await store.stop();
    await store.fetchQueue();
  } catch {
    // Keep the current queue visible if the request fails.
  }
}
</script>

<style lang="scss" scoped>
.queue-panel {
  position: fixed;
  top: 0;
  right: -390px;
  bottom: var(--player-height);
  z-index: 90;
  display: flex;
  flex-direction: column;
  width: 360px;
  background: var(--bg-surface);
  border-left: 1px solid var(--border-subtle);
  transition: right var(--transition-normal), visibility var(--transition-normal);
  visibility: hidden;

  &.open {
    right: 0;
    visibility: visible;
  }
}

.queue-header {
  display: flex;
  align-items: center;
  min-height: 66px;
  padding: 10px 12px 10px 20px;
  border-bottom: 1px solid var(--border-subtle);
}

.queue-heading {
  display: flex;
  align-items: baseline;
  gap: 9px;
  min-width: 0;
  flex: 1;
}

.queue-title {
  color: var(--text-strong);
  font-size: 17px;
  font-weight: 600;
}

.queue-count {
  color: var(--text-body);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.clear-btn,
.close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: var(--radius-sm);
  color: var(--text-body);
  font-size: 21px;
}

.clear-btn:hover,
.close-btn:hover {
  background: var(--hover-bg);
  color: var(--text-strong);
}

.queue-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 56px 20px;
  color: var(--text-body);
  font-size: 14px;
  text-align: center;
}

.queue-empty > :first-child {
  color: var(--text-body);
  font-size: 34px;
}

.queue-empty small {
  color: var(--text-body);
  font-size: 12px;
}

.queue-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}

.queue-item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 58px;
  padding: 7px 6px 7px 10px;
  border-radius: var(--radius-sm);
}

.queue-item:hover {
  background: var(--hover-bg);
}

.queue-item.active {
  background: var(--live-tint);
  box-shadow: inset 2px 0 0 var(--live);
}

.queue-song-info {
  min-width: 0;
  flex: 1;
  line-height: 1.4;
}

.queue-song-name,
.queue-song-artist {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.queue-song-name {
  color: var(--text-strong);
  font-size: 13px;
  font-weight: 500;
}

.queue-song-artist {
  color: var(--text-body);
  font-size: 12px;
}

.queue-play-btn,
.remove-btn {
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

.queue-play-btn:hover,
.remove-btn:hover {
  background: var(--hover-bg);
  color: var(--text-strong);
}

@media (max-width: 900px) {
  .queue-panel {
    top: var(--topbar-height);
    bottom: 0;
    width: min(360px, 100vw);
    z-index: 96;
    box-shadow: var(--shadow-floating);
  }
}
</style>
