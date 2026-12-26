<template>
  <span class="password-hint" aria-live="polite" :class="{ invalid }">
    {{ invalid ? '密码中含有不支持的字符，请删除或替换。' : PASSWORD_HINT }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { hasUnsupportedCharacter, PASSWORD_HINT } from '../../../src/shared/consolePassword.js';

const props = defineProps<{ password: string; confirm?: string }>();
const invalid = computed(() => hasUnsupportedCharacter(props.password) || hasUnsupportedCharacter(props.confirm ?? ''));
</script>

<style scoped>
.password-hint { display: block; color: var(--text-muted); font-size: 13px; font-weight: 400; line-height: 1.6; }
.password-hint.invalid { color: var(--danger-soft); }
</style>
