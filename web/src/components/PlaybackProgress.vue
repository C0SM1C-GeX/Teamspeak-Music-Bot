<template>
  <div class="timeline">
    <span class="time" aria-hidden="true">{{ formatTime(position) }}</span>
    <div
      class="progress-bar-container"
      :class="{ dragging: pointer !== null }"
      role="slider"
      aria-label="播放进度"
      :tabindex="enabled ? 0 : -1"
      :aria-disabled="!enabled"
      aria-valuemin="0"
      :aria-valuemax="duration"
      :aria-valuenow="position"
      :aria-valuetext="`${formatTime(position)} / ${formatTime(duration)}`"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="finish"
      @pointercancel="cancel"
      @lostpointercapture="cancel"
      @pointerleave="hover = null"
      @keydown="onKey"
    >
      <div class="track">
        <div class="fill" :style="{ width: percent + '%' }" />
        <div class="thumb" :style="{ left: percent + '%' }" />
      </div>
      <div
        v-if="preview !== null"
        class="progress-tooltip"
        aria-hidden="true"
        :style="{ left: 'clamp(28px, ' + (preview / duration * 100) + '%, 100% - 28px)' }"
      >{{ formatTime(preview) }}</div>
    </div>
    <span class="time" aria-hidden="true">{{ formatTime(duration) }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { usePlayerStore } from '../stores/player.js';
import { getApiErrorMessage } from '../utils/apiError.js';

const store = usePlayerStore();
const duration = computed(() => Math.max(0, store.currentSong?.duration || 0));
const enabled = computed(() => duration.value > 0 && (store.isPlaying || store.isPaused));
const pointer = ref<number | null>(null);
const drag = ref<number | null>(null);
const hover = ref<number | null>(null);
const pending = ref<number | null>(null);
const preview = computed(() => drag.value ?? hover.value);
const position = computed(() => Math.min(duration.value, drag.value ?? pending.value ?? store.elapsed));
const percent = computed(() => duration.value ? position.value / duration.value * 100 : 0);
let requestId = 0;

function formatTime(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

function at(event: PointerEvent) {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const ratio = (event.clientX - rect.left) / rect.width;
  return Math.min(1, Math.max(0, ratio)) * duration.value;
}

function start(event: PointerEvent) {
  if (!enabled.value || !event.isPrimary || event.button !== 0 || pointer.value !== null) return;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  pointer.value = event.pointerId;
  hover.value = null;
  drag.value = at(event);
}

function move(event: PointerEvent) {
  if (pointer.value === event.pointerId) drag.value = at(event);
  else if (enabled.value && event.pointerType === 'mouse' && !event.buttons) hover.value = at(event);
}

function cancel(event?: PointerEvent) {
  if (event && pointer.value !== event.pointerId) return;
  pointer.value = null;
  hover.value = drag.value = null;
}

function finish(event: PointerEvent) {
  if (pointer.value !== event.pointerId) return;
  cancel();
  void commit(at(event));
}

function onKey(event: KeyboardEvent) {
  if (!enabled.value || pointer.value !== null) return;
  let target = position.value;
  switch (event.key) {
    case 'ArrowLeft': case 'ArrowDown': target -= 5; break;
    case 'ArrowRight': case 'ArrowUp': target += 5; break;
    case 'Home': target = 0; break;
    case 'End': target = duration.value; break;
    default: return;
  }
  event.preventDefault();
  hover.value = null;
  void commit(Math.min(duration.value, Math.max(0, target)));
}

async function commit(target: number) {
  const id = ++requestId;
  pending.value = target;
  try {
    await store.seek(target);
  } catch (error) {
    if (id === requestId) store.notify(getApiErrorMessage(error, '调整播放进度失败，请重试'), 'error');
  } finally {
    if (id === requestId) pending.value = null;
  }
}

// Ignore a release or response belonging to an earlier bot or queue entry.
watch([
  () => store.activeBot?.id,
  () => store.activeBot?.currentEntryId,
  () => store.currentSong?.id,
  enabled,
], () => {
  cancel();
  requestId++;
  pending.value = null;
});
</script>

<style scoped lang="scss">
.timeline {
  position: absolute;
  inset: -4px 0 auto;
  z-index: 2;
  display: flex;
  align-items: center;
  user-select: none;
}

.time {
  display: none;
}

.progress-bar-container {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  height: 24px;
  touch-action: none;
  cursor: pointer;
  outline-offset: -2px;
}

.track {
  position: relative;
  width: 100%;
  height: 4px;
  border-radius: 4px;
  background: var(--border-subtle);
}

.fill {
  height: 100%;
  border-radius: inherit;
  background: var(--live);
}

.thumb {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--live);
  transform: translate(-50%, -50%);
  opacity: 0;
  transition: opacity var(--transition-fast);
}

.progress-bar-container:is(:hover, :focus-visible, .dragging) .thumb {
  opacity: 1;
}

.progress-bar-container[aria-disabled="true"] {
  cursor: default;
  .thumb { display: none; }
}

.progress-tooltip {
  position: absolute;
  bottom: 100%;
  padding: 4px 8px;
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  background: var(--bg-base);
  color: var(--text-strong);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  transform: translateX(-50%);
  pointer-events: none;
}

@media (max-width: 900px) {
  .timeline {
    top: -6px;
    gap: 10px;
    padding: 0 10px;
  }
  .time {
    display: block;
    min-width: 4ch;
    color: var(--text-body);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  .progress-bar-container { height: 36px; }
  .thumb { opacity: 1; }
  .progress-tooltip { bottom: calc(100% + 14px); }
}
</style>
