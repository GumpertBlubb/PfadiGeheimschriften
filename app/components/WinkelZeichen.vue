<script setup lang="ts">
defineProps<{ glyph: WinkelGlyph }>()
</script>

<template>
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path :d="glyph.path" />
    <circle v-if="glyph.dot" :cx="glyph.dot[0]" :cy="glyph.dot[1]" r="1.5" />
  </svg>
</template>

<style scoped>
svg { display: block; width: 1.3em; height: 1.5em; }
path { fill: none; stroke: currentColor; stroke-width: 1.5; }
circle { fill: currentColor; }
</style>
