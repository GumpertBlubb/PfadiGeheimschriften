<script setup lang="ts">
import type { Area, PhotoCipher, PhotoResult } from '~/utils/photo/recognize'

const props = defineProps<{ keyX: string, keyY: string, keysValid: boolean }>()
const emit = defineEmits<{ recognized: [result: PhotoResult] }>()

const MODES: { id: PhotoCipher | 'auto', name: string }[] = [
  { id: 'auto', name: 'Automatisch erkennen' },
  { id: 'hahnenfuss', name: 'Hahnenfuß' },
  { id: 'quadratgitter', name: 'Quadratgitter' },
  { id: 'winkelschrift', name: 'Winkelschrift' },
]

const canvas = useTemplateRef('canvas')
const mode = ref<PhotoCipher | 'auto'>('auto')
const hasPhoto = ref(false)
const busy = ref(false)
const message = ref('')
const area = ref<Area>()
const baseURL = useRuntimeConfig().app.baseURL
let dragStart: { x: number, y: number } | undefined

async function choose(event: Event) {
  const field = event.target as HTMLInputElement
  const file = field.files?.[0]
  field.value = ''
  if (!file) return
  message.value = ''
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 3000 / Math.max(bitmap.width, bitmap.height))
    const target = canvas.value!
    target.width = Math.round(bitmap.width * scale)
    target.height = Math.round(bitmap.height * scale)
    target.getContext('2d')!.drawImage(bitmap, 0, 0, target.width, target.height)
    bitmap.close()
  }
  catch {
    message.value = 'Dieses Bild kann der Browser nicht öffnen. Bitte JPG oder PNG verwenden.'
    return
  }
  area.value = undefined
  hasPhoto.value = true
  await read()
}

async function rotate() {
  const target = canvas.value!
  const copy = document.createElement('canvas')
  copy.width = target.width
  copy.height = target.height
  copy.getContext('2d')!.drawImage(target, 0, 0)
  target.width = copy.height
  target.height = copy.width
  const context = target.getContext('2d')!
  context.translate(target.width, 0)
  context.rotate(Math.PI / 2)
  context.drawImage(copy, 0, 0)
  area.value = undefined
  await read()
}

async function read() {
  if (busy.value) return
  busy.value = true
  message.value = 'Bild wird gelesen …'
  // Meldung anzeigen, bevor die Bildverarbeitung den Browser beschäftigt
  await new Promise(resolve => setTimeout(resolve, 30))
  try {
    const { recognizePhoto } = await import('~/utils/photo/recognize')
    const result = await recognizePhoto(canvas.value!, {
      area: area.value,
      cipher: mode.value === 'auto' ? undefined : mode.value,
      // Ohne gültige Schlüssel alle Buchstaben zulassen
      keyX: props.keysValid ? props.keyX : 'abcdefghijklmnopqrstuvwxyz',
      keyY: props.keysValid ? props.keyY : 'abcdefghijklmnopqrstuvwxyz',
      langPath: `${baseURL}ocr`,
    })
    if (result?.text) {
      message.value = `Gelesen als ${MODES.find(m => m.id === result.cipher)!.name}. Bitte unten prüfen und bei Bedarf ausbessern.`
      emit('recognized', result)
    }
    else {
      message.value = 'Keine Geheimschrift gefunden. Ziehe im Bild ein Rechteck um den Text oder wähle die Schrift aus. Beim Quadratgitter müssen auch die Schlüssel stimmen.'
    }
  }
  catch (error) {
    console.error(error)
    message.value = 'Das Lesen hat nicht geklappt. Bitte noch einmal versuchen.'
  }
  finally {
    busy.value = false
  }
}

function position(event: PointerEvent) {
  const box = canvas.value!.getBoundingClientRect()
  const clamp = (value: number) => Math.min(1, Math.max(0, value))
  return { x: clamp((event.clientX - box.left) / box.width), y: clamp((event.clientY - box.top) / box.height) }
}
function startDrag(event: PointerEvent) {
  if (busy.value) return
  canvas.value!.setPointerCapture(event.pointerId)
  dragStart = position(event)
  area.value = undefined
}
function drag(event: PointerEvent) {
  if (!dragStart) return
  const { x, y } = position(event)
  area.value = {
    x: Math.min(x, dragStart.x),
    y: Math.min(y, dragStart.y),
    width: Math.abs(x - dragStart.x),
    height: Math.abs(y - dragStart.y),
  }
}
function endDrag() {
  if (!dragStart) return
  dragStart = undefined
  // Ein bloßes Antippen hebt die Auswahl auf
  if (area.value && (area.value.width < 0.02 || area.value.height < 0.01)) area.value = undefined
}
const percent = (value: number) => `${value * 100}%`
</script>

<template>
  <section class="photo">
    <h2 class="heading">Von einem Foto lesen</h2>
    <div class="options">
      <label class="file camera">Foto aufnehmen
        <input type="file" accept="image/*" capture="environment" :disabled="busy" @change="choose">
      </label>
      <label class="file">Bild hochladen
        <input type="file" accept="image/*" :disabled="busy" @change="choose">
      </label>
      <span role="status">{{ message }}</span>
    </div>

    <div v-show="hasPhoto">
      <p>Steht noch anderer Text im Bild? Ziehe ein Rechteck um die Geheimschrift.</p>
      <div class="frame">
        <canvas
          ref="canvas" @pointerdown="startDrag" @pointermove="drag"
          @pointerup="endDrag" @pointercancel="endDrag"
        />
        <div
          v-if="area" class="area"
          :style="{ left: percent(area.x), top: percent(area.y), width: percent(area.width), height: percent(area.height) }"
        />
      </div>
      <div class="options">
        <label>Schrift
          <select v-model="mode">
            <option v-for="m in MODES" :key="m.id" :value="m.id">{{ m.name }}</option>
          </select>
        </label>
        <button type="button" :disabled="busy" @click="read">{{ area ? 'Ausschnitt lesen' : 'Noch einmal lesen' }}</button>
        <button type="button" :disabled="busy" @click="rotate">Bild drehen</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.file { justify-content: center; min-height: 2.5rem; padding: 0 1.1rem; border-radius: 6px; background: var(--accent); color: #fff; cursor: pointer; }
.file:hover { background: #17543a; }
.file:focus-within { outline: 3px solid #e09f1f; outline-offset: 2px; }
.file input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.camera { display: none; }
@media (pointer: coarse) { .options .camera { display: inline-flex; } }
p { margin: .75rem 0 .4rem; }
.frame { position: relative; width: fit-content; max-width: 100%; border: 1px solid var(--line); }
canvas { display: block; max-width: 100%; max-height: 60vh; cursor: crosshair; touch-action: none; }
.area { position: absolute; border: 2px solid var(--accent); box-shadow: 0 0 0 1px #fff; background: rgb(31 107 69 / .15); pointer-events: none; }
select { min-height: 2.5rem; padding: 0 .5rem; border: 1px solid var(--line); border-radius: 6px; background: #fff; color: inherit; font: inherit; }
</style>
