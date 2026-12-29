<script setup lang="ts">
import type { PhotoResult } from '~/utils/photo/recognize'

const CIPHERS = [
  { id: 'hahnenfuss', name: 'Hahnenfuß' },
  { id: 'quadratgitter', name: 'Quadratgitter' },
  { id: 'winkelschrift', name: 'Winkelschrift' },
] as const
type Cipher = (typeof CIPHERS)[number]['id']

const cipher = ref<Cipher>('hahnenfuss')
const direction = ref<'encode' | 'decode'>('encode')
const input = ref('')
const encoded = ref('')
/** Über die Zeichentastatur eingegebene Winkelschrift, als Buchstaben gespeichert */
const winkelInput = ref('')
const convertUmlauts = ref(true)
const removePunctuation = ref(true)
const slashes = reactive<Record<Cipher, boolean>>({
  hahnenfuss: true,
  quadratgitter: false,
  winkelschrift: false,
})
const keyX = ref('Pfadi')
const keyY = ref('Pfadi')
const fontSize = ref(20)
const copyStatus = ref('')
const resultBox = useTemplateRef('resultBox')

const prepared = computed(() => prepareText(input.value, {
  convertUmlauts: convertUmlauts.value,
  removePunctuation: removePunctuation.value,
}))
const errorX = computed(() => gridKeyError(keyX.value))
const errorY = computed(() => gridKeyError(keyY.value))
const decoding = computed(() => direction.value === 'decode')
const showGlyphs = computed(() => cipher.value === 'winkelschrift' && !decoding.value)

const result = computed(() => {
  switch (cipher.value) {
    case 'hahnenfuss':
      return decoding.value
        ? decodeHahnenfuss(encoded.value)
        : encodeHahnenfuss(prepared.value, slashes.hahnenfuss)
    case 'quadratgitter':
      if (errorX.value || errorY.value) return ''
      return decoding.value
        ? decodeQuadratgitter(encoded.value, keyX.value, keyY.value)
        : encodeQuadratgitter(prepared.value, keyX.value, keyY.value, slashes.quadratgitter)
    case 'winkelschrift':
      return decoding.value ? winkelInput.value : prepared.value
  }
})
const isEmpty = computed(() => !result.value.trim())

watch([result, cipher, direction], () => { copyStatus.value = '' })

function usePhoto({ cipher: recognized, text }: PhotoResult) {
  direction.value = 'decode'
  cipher.value = recognized
  if (recognized === 'winkelschrift') winkelInput.value = text
  else encoded.value = text
}

async function copy() {
  try {
    if (showGlyphs.value) {
      const outcome = await copyImage(winkelImage(resultBox.value!), 'winkelschrift.png')
      copyStatus.value = outcome === 'copied' ? 'Als Bild kopiert' : 'Kopieren gesperrt, Bild wurde heruntergeladen'
    }
    else {
      await copyText(result.value)
      copyStatus.value = 'Kopiert'
    }
  }
  catch {
    copyStatus.value = 'Kopieren nicht möglich'
  }
}
const print = () => window.print()
</script>

<template>
  <main>
    <h1>Geheimschriften</h1>

    <PhotoInput :key-x="keyX" :key-y="keyY" :keys-valid="!errorX && !errorY" @recognized="usePhoto" />

    <fieldset class="ciphers">
      <legend>Geheimschrift</legend>
      <label v-for="c in CIPHERS" :key="c.id">
        <input v-model="cipher" type="radio" name="cipher" :value="c.id">
        {{ c.name }}
      </label>
    </fieldset>

    <fieldset class="ciphers">
      <legend>Richtung</legend>
      <label><input v-model="direction" type="radio" name="direction" value="encode"> Verschlüsseln</label>
      <label><input v-model="direction" type="radio" name="direction" value="decode"> Entschlüsseln</label>
    </fieldset>

    <div v-if="cipher === 'quadratgitter'" class="keys">
      <div>
        <label for="key-x">Schlüssel X-Achse (Spalten)</label>
        <input id="key-x" v-model.trim="keyX" maxlength="5" :aria-invalid="!!errorX" aria-describedby="error-x">
        <p id="error-x" class="error">{{ errorX }}</p>
      </div>
      <div>
        <label for="key-y">Schlüssel Y-Achse (Zeilen)</label>
        <input id="key-y" v-model.trim="keyY" maxlength="5" :aria-invalid="!!errorY" aria-describedby="error-y">
        <p id="error-y" class="error">{{ errorY }}</p>
      </div>
    </div>

    <template v-if="!decoding">
      <label class="heading" for="input">Originaltext</label>
      <textarea id="input" v-model="input" rows="6" placeholder="Text eingeben" />
      <div class="options">
        <label><input v-model="convertUmlauts" type="checkbox"> Umlaute umwandeln (ä → ae)</label>
        <label><input v-model="removePunctuation" type="checkbox"> Satzzeichen löschen</label>
        <label><input id="slashes" v-model="slashes[cipher]" type="checkbox"> / zwischen Buchstaben, // zwischen Wörtern</label>
      </div>
    </template>
    <template v-else-if="cipher === 'winkelschrift'">
      <h2 class="heading">Verschlüsselter Text</h2>
      <WinkelInput v-model="winkelInput" />
    </template>
    <template v-else>
      <label class="heading" for="encoded">Verschlüsselter Text</label>
      <textarea id="encoded" v-model="encoded" rows="6" placeholder="Geheimtext eingeben" />
    </template>

    <h2 class="heading">{{ decoding ? 'Originaltext' : 'Verschlüsselter Text' }}</h2>
    <div ref="resultBox" class="result" :style="{ fontSize: `${fontSize}px` }">
      <WinkelText v-if="showGlyphs" :text="result" :slashes="slashes.winkelschrift" />
      <div v-else class="plain">{{ result }}</div>
    </div>

    <div class="options">
      <label>Zeichengröße <input v-model.number="fontSize" type="range" min="12" max="48"> {{ fontSize }}</label>
      <button type="button" :disabled="isEmpty" @click="print">Drucken</button>
      <button type="button" :disabled="isEmpty" @click="copy">{{ showGlyphs ? 'Als Bild kopieren' : 'Text kopieren' }}</button>
      <span role="status">{{ copyStatus }}</span>
    </div>
  </main>
</template>
