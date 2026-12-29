import { binarize, estimateSkew, removeClutter, type BinaryImage } from './binaryImage'
import { readText } from './ocr'
import { cleanHahnenfuss, cleanQuadratgitter, looksLikeHahnenfuss, looksLikeQuadratgitter, readBest } from './textCleanup'
import { readWinkelschrift } from './winkelReader'

export type PhotoCipher = 'hahnenfuss' | 'quadratgitter' | 'winkelschrift'
export interface PhotoResult { cipher: PhotoCipher, text: string }
/** Bildausschnitt in Anteilen der Bildgröße (0–1) */
export interface Area { x: number, y: number, width: number, height: number }

export interface RecognizeOptions {
  area?: Area
  /** Ohne Angabe wird die Geheimschrift erkannt */
  cipher?: PhotoCipher
  keyX: string
  keyY: string
  langPath: string
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

function toBinary(canvas: HTMLCanvasElement): BinaryImage {
  const { width, height } = canvas
  const { data } = canvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, width, height)
  const gray = new Uint8ClampedArray(width * height)
  for (let i = 0; i < gray.length; i++) {
    gray[i] = data[i * 4]! * 0.3 + data[i * 4 + 1]! * 0.59 + data[i * 4 + 2]! * 0.11
  }
  return removeClutter(binarize(gray, width, height))
}

/** Schneidet aus, bringt auf eine gut lesbare Größe und dreht um den Winkel zurück. */
function render(source: HTMLCanvasElement, area: Area, angle: number): HTMLCanvasElement {
  const width = Math.max(1, area.width * source.width)
  const height = Math.max(1, area.height * source.height)
  const scale = Math.min(3, 2000 / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = 'high'
  context.translate(canvas.width / 2, canvas.height / 2)
  context.rotate(-angle * Math.PI / 180)
  context.drawImage(
    source, area.x * source.width, area.y * source.height, width, height,
    -canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height,
  )
  return canvas
}

/** Reines Schwarz-Weiß mit Rand, damit die OCR nicht über Schatten stolpert. */
function toCleanCanvas({ width, height, data }: BinaryImage): HTMLCanvasElement {
  const margin = 30
  const canvas = document.createElement('canvas')
  canvas.width = width + 2 * margin
  canvas.height = height + 2 * margin
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  const image = context.createImageData(width, height)
  for (let i = 0; i < data.length; i++) {
    image.data.fill(data[i] ? 0 : 255, i * 4, i * 4 + 3)
    image.data[i * 4 + 3] = 255
  }
  context.putImageData(image, margin, margin)
  return canvas
}

function resize(source: HTMLCanvasElement, scale: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(source.width * scale)
  canvas.height = Math.round(source.height * scale)
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Liefert undefined, wenn keine der Geheimschriften zu erkennen ist. */
export async function recognizePhoto(source: HTMLCanvasElement, options: RecognizeOptions): Promise<PhotoResult | undefined> {
  const { keyX, keyY, langPath } = options
  const area = options.area ?? { x: 0, y: 0, width: 1, height: 1 }
  let binary = toBinary(render(source, area, 0))
  const angle = estimateSkew(binary)
  if (angle) binary = toBinary(render(source, area, angle))

  if (!options.cipher || options.cipher === 'winkelschrift') {
    const reading = readWinkelschrift(binary)
    if (options.cipher || reading.confidence > 0.7) return { cipher: 'winkelschrift', text: reading.text }
  }

  const clean = toCleanCanvas(binary)
  let cipher = options.cipher
  if (!cipher) {
    const raw = await readText(clean, `${LETTERS}0123456789/`, langPath)
    if (looksLikeHahnenfuss(raw)) cipher = 'hahnenfuss'
    else if (looksLikeQuadratgitter(raw, keyX, keyY)) cipher = 'quadratgitter'
    else return undefined
  }
  const [allowed, cleanText, codeLength] = cipher === 'hahnenfuss'
    ? ['012/', cleanHahnenfuss, 3] as const
    : [`${keyX.toUpperCase()}${keyY.toLowerCase()}/`, cleanQuadratgitter, 2] as const
  // Lesefehler hängen stark von der Schriftgröße ab, daher hilft eine andere Größe
  const readings = [1, 0.8, 0.6, 1.25].map(scale => async () =>
    cleanText(await readText(scale === 1 ? clean : resize(clean, scale), allowed, langPath)))
  return { cipher, text: await readBest(readings, codeLength) }
}
