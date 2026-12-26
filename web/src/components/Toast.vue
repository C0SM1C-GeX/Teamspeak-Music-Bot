<template>
  <Transition name="toast">
    <div
      v-if="visible && current"
      class="toast"
      :class="`toast--${current.type}`"
      :role="current.type === 'error' ? 'alert' : 'status'"
    >
      <Icon :icon="current.type === 'error' ? mdiAlertCircleOutline : mdiInformationOutline" class="toast-icon" />
      <span class="toast-msg">{{ current.message }}</span>
      <button class="toast-close" @click="visible = false" aria-label="关闭">
        <Icon :icon="mdiClose" />
      </button>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue';
import Icon from './Icon.vue';
import { mdiAlertCircleOutline, mdiClose, mdiInformationOutline } from '@mdi/js';
import { usePlayerStore } from '../stores/player.js';

const store = usePlayerStore();
const visible = ref(false);
const current = ref<{ id: number; message: string; type: 'error' | 'info' } | null>(null);
let timer: ReturnType<typeof setTimeout> | null = null;

watch(
  () => store.notification?.id,
  () => {
    if (!store.notification) return;
    current.value = store.notification;
    visible.value = true;
    if (timer) clearTimeout(timer);
    // Errors stay until dismissed so the user has time to read them.
    if (current.value.type === 'info') {
      timer = setTimeout(() => {
        visible.value = false;
      }, 3000);
    }
  }
);

onUnmounted(() => {
  if (timer) clearTimeout(timer);
});
</script>

<style lang="scss" scoped>
.toast {
  position: fixed;
  left: 50%;
  bottom: calc(var(--player-height) + 24px);
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  padding: 8px 8px 8px 16px;
  max-width: min(90vw, 480px);
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-floating);
  font-size: 14px;
  color: var(--text-body);
  z-index: 1000;

  @media (max-width: 900px) {
    bottom: calc(var(--tabbar-height) + var(--mini-player-height) + 18px + env(safe-area-inset-bottom, 0px));
  }
}

.toast--error {
  border-color: var(--danger-soft);
  .toast-icon { color: var(--danger-soft); }
}

.toast--info {
  border-color: var(--accent-border);
  .toast-icon { color: var(--accent-soft); }
}

.toast-icon {
  font-size: 20px;
  flex-shrink: 0;
}

.toast-msg {
  flex: 1;
  line-height: 1.5;
  color: var(--text-strong);
  overflow-wrap: anywhere;
}

.toast-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: var(--radius-sm);
  font-size: 18px;
  color: var(--text-body);
  &:hover { background: var(--hover-bg); color: var(--text-strong); }
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity var(--transition-fast), transform var(--transition-fast);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(8px);
}
</style>
