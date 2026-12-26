<template>
  <div class="cover-art" :style="{ width: size + 'px', height: size + 'px', borderRadius: radius + 'px' }">
    <img
      v-if="url && !errored"
      :src="url"
      alt=""
      loading="lazy"
      referrerpolicy="no-referrer"
      @error="errored = true"
    />
    <svg v-else viewBox="0 0 100 100" aria-hidden="true" class="record">
      <circle cx="50" cy="50" r="40" fill="var(--bg-navbar)" stroke="var(--border-input)" />
      <g v-if="size >= 80" fill="none" stroke="var(--border-subtle)" stroke-width=".6">
        <circle v-for="r in [21, 24, 27, 31, 34, 37]" :key="r" cx="50" cy="50" :r="r" />
      </g>
      <circle cx="50" cy="50" r="15" fill="var(--text-muted)" />
      <circle cx="50" cy="50" :r="size >= 80 ? 2 : 4" fill="var(--bg-navbar)" />
    </svg>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';

const props = withDefaults(defineProps<{
  url: string;
  size?: number;
  radius?: number;
}>(), { size: 48, radius: 8 });

const errored = ref(false);
watch(() => props.url, () => { errored.value = false; });
</script>

<style lang="scss" scoped>
.cover-art {
  position: relative;
  flex-shrink: 0;
  overflow: hidden;
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
}

img, .record {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
