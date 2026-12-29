<script setup lang="ts">
const text = defineModel<string>({ required: true })

const KEYS = [...'abcdefghijklmnopqrstuvwxyz'].map(letter => ({ letter, glyph: winkelGlyph(letter)! }))
</script>

<template>
  <div>
    <div class="display"><WinkelText :text="text" /></div>
    <div class="keyboard">
      <button
        v-for="key in KEYS" :key="key.letter" type="button" class="key"
        :aria-label="`Zeichen für ${key.letter.toUpperCase()}`" @click="text += key.letter"
      >
        <WinkelZeichen :glyph="key.glyph" />
      </button>
    </div>
    <div class="options">
      <button type="button" @click="text += ' '">Leerzeichen</button>
      <button type="button" @click="text += '\n'">Neue Zeile</button>
      <button type="button" :disabled="!text" @click="text = text.slice(0, -1)">Zurück</button>
      <button type="button" :disabled="!text" @click="text = ''">Alles löschen</button>
    </div>
  </div>
</template>

<style scoped>
.display { min-height: 6rem; padding: .6rem .75rem; border: 1px solid var(--line); border-radius: 6px; background: #fff; font-size: 20px; }
.keyboard { display: grid; grid-template-columns: repeat(auto-fill, minmax(2.75rem, 1fr)); gap: .4rem; margin-top: .75rem; }
.key { display: grid; place-items: center; min-height: 2.75rem; padding: 0; border: 1px solid var(--line); background: #fff; color: var(--ink); font-size: 20px; }
.key:hover { background: #e3ebe4; }
</style>
