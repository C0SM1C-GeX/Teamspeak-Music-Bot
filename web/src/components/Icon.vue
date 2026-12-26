<template>
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
    <path :d="icon" />
  </svg>
</template>

<script setup lang="ts">
defineProps<{ icon: string }>();
</script>
