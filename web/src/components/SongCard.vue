<template>
  <div ref="rootEl" class="song-card" :class="{ active, 'more-open': moreOpen }" @dblclick="$emit('play')">
    <button
      type="button"
      class="song-index"
      :aria-label="`播放 ${song.name}`"
      title="播放"
      @click.stop="$emit('play')"
      @dblclick.stop
    >
      <span class="index-label" aria-hidden="true">
        <Icon v-if="active" :icon="mdiVolumeHigh" />
        <template v-else>{{ index }}</template>
      </span>
      <Icon class="index-play" :icon="mdiPlay" />
    </button>
    <CoverArt :url="song.coverUrl" :size="44" :radius="8" class="song-cover" />
    <div class="song-info">
      <div class="song-name-row">
        <span class="song-name" :title="song.name">{{ song.name }}</span>
        <span class="platform-badge">{{ song.platform === 'qq' ? 'QQ' : '网易云' }}</span>
      </div>
      <div class="song-sub">
        <span class="song-artist">{{ song.artist }}</span>
        <span class="song-duration-inline">{{ formatDuration(song.duration) }}</span>
      </div>
    </div>
    <div class="song-album" :title="song.album">{{ song.album }}</div>
    <div class="song-duration">{{ formatDuration(song.duration) }}</div>
    <div class="song-actions">
      <button type="button" class="action-btn action-more-desktop" :aria-label="`下一首播放 ${song.name}`" title="下一首播放" @click.stop="$emit('playNext')">
        <Icon :icon="mdiPlaylistPlay" />
      </button>
      <button type="button" class="action-btn action-more-desktop" :aria-label="`将 ${song.name} 添加到队列`" title="添加到队列" @click.stop="$emit('add')">
        <Icon :icon="mdiPlaylistPlus" />
      </button>
      <button
        type="button"
        class="action-btn more-trigger"
        :aria-label="`${song.name} 的更多操作`"
        aria-haspopup="menu"
        :aria-expanded="moreOpen"
        title="更多操作"
        @click.stop="moreOpen = !moreOpen"
      >
        <Icon :icon="mdiDotsHorizontal" />
      </button>
    </div>
    <div v-if="moreOpen" class="more-menu" role="menu" :aria-label="`${song.name} 的更多操作`" @click.stop>
      <button type="button" role="menuitem" class="more-item" @click="emitAndClose('playNext')">
        <Icon :icon="mdiPlaylistPlay" /> 下一首播放
      </button>
      <button type="button" role="menuitem" class="more-item" @click="emitAndClose('add')">
        <Icon :icon="mdiPlaylistPlus" /> 添加到队列
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onBeforeUnmount, onMounted } from 'vue';
import Icon from './Icon.vue';
import {
  mdiDotsHorizontal,
  mdiPlay,
  mdiPlaylistPlay,
  mdiPlaylistPlus,
  mdiVolumeHigh,
} from '@mdi/js';
import CoverArt from './CoverArt.vue';
import { Song } from '../stores/player.js';

const props = defineProps<{
  song: Song;
  index: number;
  active?: boolean;
}>();

const emit = defineEmits<{
  play: [];
  playNext: [];
  add: [];
}>();

const moreOpen = ref(false);
const rootEl = ref<HTMLElement | null>(null);

function emitAndClose(event: 'playNext' | 'add') {
  moreOpen.value = false;
  if (event === 'add') emit('add');
  else emit('playNext');
}

function closeOnOutside(event: PointerEvent) {
  if (!moreOpen.value) return;
  if (rootEl.value && !rootEl.value.contains(event.target as Node)) moreOpen.value = false;
}

onMounted(() => {
  if (typeof document !== 'undefined') document.addEventListener('pointerdown', closeOnOutside);
});
onBeforeUnmount(() => {
  if (typeof document !== 'undefined') document.removeEventListener('pointerdown', closeOnOutside);
});

function formatDuration(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
</script>

<style lang="scss" scoped>
.song-card {
  position: relative;
  display: grid;
  grid-template-columns: 26px 44px minmax(120px, 1.5fr) minmax(100px, 1fr) 48px auto;
  align-items: center;
  gap: 12px;
  min-height: 64px;
  padding: 8px 12px;
  background: var(--bg-surface);
  transition: background-color var(--transition-fast);
  border-bottom: 1px solid var(--border-subtle);
}
.song-card:first-child { border-top-left-radius: inherit; border-top-right-radius: inherit; }
.song-card:last-child { border-bottom: 0; border-bottom-left-radius: inherit; border-bottom-right-radius: inherit; }

.song-card:hover,
.song-card:focus-within,
.song-card.more-open {
  background: var(--bg-elevated);
  .song-name { color: var(--text-strong); }
  .song-actions { color: var(--text-strong); }
}

.song-card.active {
  background: var(--live-tint);
  box-shadow: inset 2px 0 0 var(--live);
}
.song-card.active .song-name { color: var(--text-strong); font-weight: 600; }

.song-index {
  display: flex;
  align-items: center;
  justify-content: center;
  justify-self: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-sm);
  color: var(--text-body);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.index-label { display: none; }
.index-label :deep(svg) { color: var(--live); font-size: 18px; }
.index-play { color: var(--live); font-size: 22px; }
.song-index:hover { background: var(--hover-bg); }

@media (hover: hover) {
  .song-card:not(:hover) .song-index:not(:focus-visible) {
    .index-label { display: flex; }
    .index-play { display: none; }
  }
}
.song-cover { display: block; }

.song-info { min-width: 0; }
.song-name-row { display: flex; align-items: center; gap: 8px; min-width: 0; }
.song-name {
  min-width: 0;
  overflow: hidden;
  color: var(--text-strong);
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.platform-badge {
  flex-shrink: 0;
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.5;
}
.song-sub { display: flex; align-items: center; min-width: 0; margin-top: 4px; }
.song-artist { overflow: hidden; color: var(--text-body); font-size: 12px; white-space: nowrap; text-overflow: ellipsis; }
.song-duration-inline { display: none; }
.song-album, .song-duration { overflow: hidden; color: var(--text-body); font-size: 12px; white-space: nowrap; text-overflow: ellipsis; }
.song-duration { text-align: right; font-variant-numeric: tabular-nums; }

.song-actions {
  display: flex;
  justify-content: flex-end;
  gap: 2px;
  color: var(--text-body);
}
.action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 38px;
  height: 44px;
  border-radius: var(--radius-sm);
  color: inherit;
  font-size: 18px;
  transition: background-color var(--transition-fast), color var(--transition-fast);
}
.action-btn:hover { background: var(--hover-bg); color: var(--text-strong); }
.more-trigger, .more-menu { display: none; }

@media (max-width: 900px) {
  .song-card { grid-template-columns: 26px 44px minmax(120px, 1.5fr) 48px auto; }
  .song-card .song-album { display: none; }
}

@media (max-width: 640px) {
  .song-card {
    grid-template-columns: 44px 40px minmax(0, 1fr) 44px;
    gap: 8px;
    min-height: 64px;
    padding: 8px;
  }
  .song-album, .song-duration { display: none; }
  .song-cover { width: 40px !important; height: 40px !important; }
  .song-duration-inline {
    display: inline;
    flex-shrink: 0;
    margin-left: 8px;
    color: var(--text-body);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  .song-duration-inline::before { content: '·'; margin-right: 8px; }
  .song-artist { min-width: 0; }
  .platform-badge, .action-more-desktop { display: none; }
  .song-actions { display: contents; }
  .more-trigger {
    display: inline-flex;
    grid-column: 4;
    grid-row: 1;
  }
  .song-card:last-child .more-menu { top: auto; bottom: calc(100% - 2px); }
  .more-menu {
    position: absolute;
    top: calc(100% - 2px);
    right: 8px;
    z-index: 20;
    display: flex;
    flex-direction: column;
    min-width: 190px;
    padding: 4px;
    border: 1px solid var(--border-input);
    border-radius: var(--radius-sm);
    background: var(--bg-elevated);
    box-shadow: var(--shadow-floating);
  }
  .more-item {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 12px;
    border-radius: 5px;
    color: var(--text-strong);
    font-size: 13px;
    text-align: left;
    white-space: nowrap;
  }
  .more-item:hover { background: var(--accent-tint); }
  .more-item :deep(svg) { font-size: 18px; }
}
</style>
