<script setup lang="ts">
const props = defineProps<{ text: string, slashes?: boolean }>()

const lines = computed(() => props.text.split('\n').map(line =>
  line.split(/\s+/).filter(Boolean).map((word, w, words) =>
    [...word].map((char, i, chars) => ({
      char,
      glyph: winkelGlyph(char),
      separator: !props.slashes ? '' : i < chars.length - 1 ? '/' : w < words.length - 1 ? '//' : '',
    })),
  ),
))
</script>

<template>
  <div role="img" aria-label="Text in Winkelschrift">
    <div v-for="(line, l) in lines" :key="l" class="line" :class="{ slashes }">
      <span v-for="(word, w) in line" :key="w" class="word">
        <span v-for="(item, i) in word" :key="i" class="item">
          <WinkelZeichen v-if="item.glyph" :glyph="item.glyph" />
          <template v-else>{{ item.char }}</template>
          <span v-if="item.separator">{{ item.separator }}</span>
        </span>
      </span>
    </div>
  </div>
</template>

<style scoped>
.line { display: flex; flex-wrap: wrap; column-gap: .9em; min-height: 1.5em; }
.line.slashes { column-gap: 0; }
.word { display: inline-flex; flex-wrap: wrap; line-height: 1.5; }
.item { display: inline-flex; align-items: center; }
</style>
