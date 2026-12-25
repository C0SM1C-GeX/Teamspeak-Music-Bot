<template>
  <aside class="queue-panel" :class="{ open }" aria-label="播放队列" :aria-hidden="!open">
    <div class="queue-header">
      <div class="queue-heading">
        <h3 class="queue-title">播放队列</h3>
        <span class="queue-count">{{ random ? '随机播放' : '按点歌时间' }}</span>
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

    <template v-else>
      <div class="queue-tabs" role="group" aria-label="队列范围">
        <button type="button" :aria-pressed="!showAll" @click="showAll = false">
          待播放 <span>{{ pending.length }}</span>
        </button>
        <button type="button" :aria-pressed="showAll" @click="showAll = true">
          全部 <span>{{ botQueue.length }}</span>
        </button>
      </div>
      <div v-if="!showAll && current" class="queue-current">
        <CoverArt :url="current.coverUrl" :size="42" :radius="6" />
        <div class="queue-song-info">
          <div class="queue-song-name"><strong>{{ currentLabel }}</strong> {{ current.name }}</div>
          <div class="queue-song-artist">{{ current.artist }}<template v-if="current.requestedBy"> · {{ current.requestedBy }} 点播</template></div>
        </div>
      </div>
      <p v-if="!showAll && random && pending.length" class="queue-hint">显示本轮未播歌曲，播放时随机选择。</p>
      <div v-if="!showAll && !pending.length" class="queue-empty">
        <Icon icon="mdi:playlist-check" />
        <span>本轮暂无待播放歌曲</span>
        <small>点按歌曲旁的“添加到队列”继续点歌</small>
      </div>
      <div v-else :key="String(showAll)" class="queue-list">
        <div
          v-for="{ song, index } in visible"
          :key="song.entryId"
          class="queue-item"
          :class="{ active: index === store.activeBot?.currentIndex }"
          @dblclick="playAtIndex(index, song.entryId)"
        >
          <span class="queue-index">{{ index + 1 }}</span>
          <CoverArt :url="song.coverUrl" :size="38" :radius="4" />
          <div class="queue-song-info">
            <div class="queue-song-name" :title="song.name">{{ song.name }}</div>
            <div class="queue-song-artist">{{ song.artist }}</div>
            <div class="queue-by">
              <strong v-if="song.priority">优先</strong>
              <span v-if="song.requestedBy" :title="song.requestedBy">{{ song.requestedBy }} 点播</span>
              <time v-if="song.requestedAt" :title="new Date(song.requestedAt).toLocaleString()">{{ requestTime.format(song.requestedAt) }}</time>
            </div>
          </div>
          <button type="button" class="queue-play-btn" :aria-label="`播放 ${song.name}`" @dblclick.stop @click="playAtIndex(index, song.entryId)">
            <Icon icon="mdi:play" />
          </button>
          <button type="button" class="remove-btn" :aria-label="`移除 ${song.name}`" @dblclick.stop @click="removeSong(index, song.entryId)">
            <Icon icon="mdi:close" />
          </button>
        </div>
      </div>
    </template>
  </aside>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue';
import { Icon } from '@iconify/vue';
import axios from 'axios';
import { usePlayerStore } from '../stores/player.js';
import { getApiErrorMessage } from '../utils/apiError.js';
import CoverArt from './CoverArt.vue';

const props = defineProps<{
  open: boolean;
}>();

defineEmits<{
  close: [];
}>();

const store = usePlayerStore();
const botQueue = computed(() => store.queue);

const showAll = ref(false);
const requestTime = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
const random = computed(() => ['random', 'rloop'].includes(store.activeBot?.playMode ?? ''));
const current = computed(() => botQueue.value[store.activeBot?.currentIndex ?? -1]);
const currentLabel = computed(() => store.isPaused ? '已暂停' : store.isPlaying ? '正在播放' : '当前曲目');
const rows = computed(() => botQueue.value.map((song, index) => ({ song, index })));
const pending = computed(() => rows.value.filter(({ song }) => song.pending));
const visible = computed(() => showAll.value ? rows.value : pending.value);

watch([() => props.open, () => store.activeBotId], ([open]) => {
  if (open) store.fetchQueue();
}, { immediate: true });

async function playAtIndex(index: number, entryId: string) {
  try {
    await store.playAtIndex(index, entryId);
  } catch (err) {
    store.notify(getApiErrorMessage(err, '播放失败'), 'error');
  }
  await store.fetchQueue();
}

async function removeSong(index: number, entryId: string) {
  if (!store.activeBotId) return;
  try {
    await axios.delete(`/api/player/${store.activeBotId}/queue/${index + 1}`, { params: { entryId } });
  } catch (err) {
    store.notify(getApiErrorMessage(err, '移除失败'), 'error');
  }
  await store.fetchQueue();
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

.queue-tabs {
  display: flex;
  margin: 12px 16px;
  padding: 3px;
  background: var(--bg-base);
  border-radius: var(--radius-sm);

  button {
    flex: 1;
    min-height: 36px;
    font-size: 13px;
    color: var(--text-body);
    border-radius: 6px;
  }

  span {
    margin-left: 4px;
    font-variant-numeric: tabular-nums;
  }

  button[aria-pressed="true"] {
    background: var(--bg-elevated);
    color: var(--accent-soft);
    font-weight: 600;
  }
}

.queue-current {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 18px;
  background: var(--live-tint);

  strong {
    font-size: 12px;
    margin-right: 5px;
    color: var(--live);
  }
}

.queue-index {
  min-width: 20px;
  text-align: center;
  color: var(--text-muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.queue-hint {
  padding: 12px 18px 0;
  color: var(--text-muted);
  font-size: 12px;
}

.queue-by {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 12px;
  color: var(--accent-soft);

  strong { color: var(--live); }
  span { overflow: hidden; text-overflow: ellipsis; }
  time { color: var(--text-muted); font-variant-numeric: tabular-nums; }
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
.queue-by,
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
