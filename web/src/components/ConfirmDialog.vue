<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="confirm-backdrop"
      @click.self="$emit('cancel')"
      @keydown="onKeydown"
    >
      <div
        ref="panel"
        class="confirm-panel"
        :class="{ 'is-primary': tone === 'primary' }"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        :aria-describedby="message ? 'confirm-dialog-message' : undefined"
        tabindex="-1"
      >
        <div class="confirm-mark" aria-hidden="true">
          <Icon :icon="icon ?? (tone === 'primary' ? mdiRobotOutline : mdiAlertOutline)" />
        </div>
        <h2 id="confirm-dialog-title" class="confirm-title">{{ title }}</h2>
        <p v-if="message" id="confirm-dialog-message" class="confirm-message">{{ message }}</p>
        <div class="confirm-actions">
          <button ref="cancelButton" type="button" class="confirm-btn is-quiet" @click="$emit('cancel')">
            {{ cancelLabel }}
          </button>
          <button type="button" class="confirm-btn is-strong" @click="$emit('confirm')">
            {{ confirmLabel }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import Icon from './Icon.vue';
import { mdiAlertOutline, mdiRobotOutline } from '@mdi/js';

const props = withDefaults(defineProps<{
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  icon?: string;
}>(), {
  message: '',
  confirmLabel: '确认',
  cancelLabel: '取消',
  tone: 'danger',
});

const emit = defineEmits<{
  (event: 'cancel'): void;
  (event: 'confirm'): void;
}>();

const panel = ref<HTMLElement | null>(null);
const cancelButton = ref<HTMLButtonElement | null>(null);
let previousFocus: HTMLElement | null = null;

watch(() => props.open, async (isOpen) => {
  if (isOpen) {
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    await nextTick();
    // Destructive prompts default to the safe choice.
    cancelButton.value?.focus();
  } else if (previousFocus) {
    previousFocus.focus();
    previousFocus = null;
  }
});

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    if (props.open) emit('cancel');
    return;
  }
  if (event.key !== 'Tab') return;
  const buttons = Array.from(panel.value?.querySelectorAll<HTMLElement>('button') ?? []);
  if (buttons.length === 0) return;
  const first = buttons[0];
  const last = buttons[buttons.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !panel.value?.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

onBeforeUnmount(() => {
  previousFocus = null;
});
</script>

<style scoped>
.confirm-backdrop {
  position: fixed;
  inset: 0;
  z-index: 320;
  display: grid;
  place-items: center;
  padding: 20px;
  background: var(--bg-modal-scrim);
}

.confirm-panel {
  width: min(440px, 100%);
  padding: 28px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
  box-shadow: var(--shadow-floating);
  outline: none;
}

.confirm-mark {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  margin-bottom: 16px;
  border: 1px solid var(--border-subtle);
  border-radius: 50%;
  background: var(--danger-tint);
  border-color: var(--danger-soft);
  color: var(--danger-soft);
  font-size: 22px;
}

.confirm-title {
  color: var(--text-strong);
  font-size: 20px;
  font-weight: 600;
}

.confirm-message {
  margin-top: 8px;
  color: var(--text-body);
  font-size: 14px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 24px;
}

.confirm-btn {
  min-height: 44px;
  padding: 0 18px;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  font-size: 14px;
  font-weight: 600;
}

.confirm-btn.is-quiet {
  color: var(--text-strong);
  background: var(--bg-surface);
}

.confirm-btn.is-strong {
  color: #ffffff;
  background: var(--danger);
  border-color: var(--danger);
}

.confirm-btn.is-quiet:hover:not(:disabled) {
  border-color: var(--text-muted);
}

.confirm-btn.is-strong:hover:not(:disabled) {
  background: var(--danger-hover);
  border-color: var(--danger-hover);
}

.is-primary .confirm-mark {
  background: var(--bg-base);
  color: var(--accent-soft);
  border-color: var(--border-subtle);
}
.is-primary .confirm-btn.is-strong {
  color: var(--ink-inverse);
  background: var(--accent);
  border-color: var(--accent);
}
.is-primary .confirm-btn.is-strong:hover {
  background: var(--accent-hover);
}

@media (max-width: 480px) {
  .confirm-panel {
    padding: 24px;
  }

  .confirm-actions {
    flex-direction: column-reverse;
  }

  .confirm-btn {
    width: 100%;
  }
}
</style>
