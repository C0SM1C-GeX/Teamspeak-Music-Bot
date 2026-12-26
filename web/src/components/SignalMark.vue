<template>
  <svg class="signal" :class="{ active }" viewBox="0 0 28 24" fill="none" stroke="currentColor"
    stroke-width="3" stroke-linecap="round" aria-hidden="true">
    <path d="M2 10v4" />
    <path d="M8 5v14" />
    <path d="M14 2v20" />
    <path d="M20 8v8" />
    <path d="M26 6v12" />
  </svg>
</template>

<script setup lang="ts">
defineProps<{ active?: boolean }>();
</script>

<style scoped>
.signal { width: 28px; height: 24px; flex-shrink: 0; }
.active path {
  transform-origin: center;
  animation: signal 800ms ease-in-out infinite alternate;
}
.active path:nth-child(2) { animation-delay: -480ms; }
.active path:nth-child(3) { animation-delay: -200ms; }
.active path:nth-child(4) { animation-delay: -640ms; }
.active path:nth-child(5) { animation-delay: -320ms; }
@keyframes signal { to { transform: scaleY(0.35); } }
</style>
