<template>
  <div v-if="sources.length > 0" class="source-tabs" role="group" aria-label="音乐来源">
    <template v-if="sources.length >= 2">
      <button
        v-for="src in sources"
        :key="src"
        type="button"
        class="source-tab"
        :class="{ active: src === modelValue }"
        :aria-pressed="src === modelValue"
        @click="$emit('update:modelValue', src)"
      >
        {{ LABELS[src] }}
      </button>
    </template>
    <span v-else class="source-tab-label" :title="`数据来自${LABELS[sources[0]]}`">
      {{ LABELS[sources[0]] }}
    </span>
  </div>
</template>

<script setup lang="ts">
import type { Source } from '../stores/player.js';

const LABELS: Record<Source, string> = {
  netease: '网易云',
  qq: 'QQ',
};

defineProps<{
  modelValue: Source;
  sources: Source[];
}>();

defineEmits<{
  'update:modelValue': [value: Source];
}>();
</script>

<style lang="scss" scoped>
.source-tabs {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
}

.source-tab {
  min-height: 38px;
  padding: 0 15px;
  border-radius: 6px;
  color: var(--text-body);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  transition: background var(--transition-fast), color var(--transition-fast);
}

.source-tab:hover {
  color: var(--text-strong);
}

.source-tab.active {
  background: var(--accent);
  color: #ffffff;
  font-weight: 600;
}

.source-tab-label {
  display: inline-flex;
  align-items: center;
  min-height: 38px;
  padding: 0 12px;
  color: var(--text-body);
  font-size: 13px;
  white-space: nowrap;
}

@media (max-width: 600px) {
  .source-tab {
    min-height: 44px;
    padding: 0 14px;
  }

  .source-tab-label {
    min-height: 44px;
  }
}
</style>
