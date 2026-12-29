import { winkelGlyph } from '../winkelschrift'
import { findShapes, type BinaryImage, type Shape } from './binaryImage'

export interface WinkelReading {
  /** Erkannter Klartext; "?" steht für unlesbare Zeichen */
  text: string
  /** Anteil der Zeichen, die wie Winkelschrift aussehen (0–1) */
  confidence: number
}

type Point = [number, number]
interface Template { letter: string, segments: [Point, Point][] }

/** Die 13 Grundformen als Strecken im Einheitsquadrat, aus denselben Pfaden wie die Anzeige. */
const TEMPLATES: Template[] = [...'abcdefghijklm'].map((letter) => {
  const points: Point[] = []
  let x = 0
  let y = 0
  for (const [, command, args] of winkelGlyph(letter)!.path.matchAll(/([MLHVZ])([\d ]*)/g)) {
    const [a = 0, b = 0] = args!.split(' ').map(Number)
    if (command === 'H') x = a
    else if (command === 'V') y = a
    else if (command === 'Z') [x, y] = [points[0]![0] * 12 + 4, points[0]![1] * 12 + 4]
    else [x, y] = [a, b]
    points.push([(x - 4) / 12, (y - 4) / 12])
  }
  return { letter, segments: points.slice(1).map((p, i) => [points[i]!, p]) }
})

const TOLERANCE = 0.13

function distance([px, py]: Point, [[ax, ay], [bx, by]]: [Point, Point]): number {
  const dx = bx - ax
  const dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}

/** Vergleicht eine Fläche mit allen Grundformen: Liegt die Tinte auf den Linien, und sind sie vollständig? */
function matchShape(shape: Shape, imageWidth: number): { letter: string, score: number, mergedDot: boolean } {
  const w = shape.x1 - shape.x0
  const h = shape.y1 - shape.y0
  const step = Math.max(1, Math.floor(shape.pixels.length / 400))
  let best = { letter: '?', score: 0, mergedDot: false }
  for (const { letter, segments } of TEMPLATES) {
    // Strichstärke aus Fläche und Linienlänge; die Strichmitte liegt um die Hälfte weiter innen als der Rand
    const length = segments.reduce((sum, [[ax, ay], [bx, by]]) => sum + Math.hypot((bx - ax) * w, (by - ay) * h), 0)
    const stroke = Math.min(shape.pixels.length / length, Math.min(w, h) * 0.35)
    const ink: Point[] = []
    for (let i = 0; i < shape.pixels.length; i += step) {
      const x = shape.pixels[i]! % imageWidth
      const y = (shape.pixels[i]! - x) / imageWidth
      ink.push([
        (x - shape.x0 + 0.5 - stroke / 2) / (w - stroke),
        (y - shape.y0 + 0.5 - stroke / 2) / (h - stroke),
      ])
    }
    const reach = TOLERANCE + Math.max(0, stroke / Math.min(w, h) - 0.12) / 2
    const onLine = ink.filter(p => segments.some(s => distance(p, s) <= reach)).length / ink.length
    let covered = 0
    for (const [[ax, ay], [bx, by]] of segments) {
      for (let i = 0; i <= 10; i++) {
        const target: Point = [ax + (bx - ax) * i / 10, ay + (by - ay) * i / 10]
        if (ink.some(p => Math.hypot(p[0] - target[0], p[1] - target[1]) <= TOLERANCE)) covered++
      }
    }
    const score = onLine * covered / (segments.length * 11)
    if (score > best.score) best = { letter, score, mergedDot: hasMergedDot(ink, segments, reach) }
  }
  return best
}

/** Bei kleiner Schrift kann der Punkt eine Linie berühren: Dann liegt ein kompakter Tintenfleck abseits der Linien. */
function hasMergedDot(ink: Point[], segments: [Point, Point][], reach: number): boolean {
  const spot = ink.filter(p => segments.every(s => distance(p, s) > reach + 0.02))
  if (spot.length < ink.length * 0.03) return false
  return [0, 1].every((axis) => {
    const values = spot.map(p => p[axis]!)
    const [low, high] = [Math.min(...values), Math.max(...values)]
    return low > 0.2 && high < 0.8 && high - low < 0.3
  })
}

const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1] ?? 0

/** Schrägstrich: schmal, von links unten nach rechts oben. */
function isSlash(shape: Shape, imageWidth: number): boolean {
  const w = shape.x1 - shape.x0
  const h = shape.y1 - shape.y0
  if (w / h > 0.65 || w / h < 0.12) return false
  const fits = shape.pixels.filter((index) => {
    const x = index % imageWidth
    const y = (index - x) / imageWidth
    return Math.abs((x - shape.x0) / w + (y - shape.y0) / h - 1) < 0.4
  })
  return fits.length / shape.pixels.length > 0.9
}

export function readWinkelschrift(image: BinaryImage): WinkelReading {
  const shapes = findShapes(image)
  const width = (s: Shape) => s.x1 - s.x0
  const height = (s: Shape) => s.y1 - s.y0
  const limit = Math.max(image.width, image.height) / 3
  const matched = shapes
    .filter(s => width(s) >= 8 && height(s) >= 8 && width(s) < limit && height(s) < limit)
    .map((shape) => {
      const ratio = width(shape) / height(shape)
      const match = ratio > 0.68 && ratio < 1.5 ? matchShape(shape, image.width) : { letter: '?', score: 0, mergedDot: false }
      return { shape, ...match, known: match.score > 0.8 }
    })
  const size = median(matched.filter(m => m.known).map(m => Math.max(width(m.shape), height(m.shape))))
  if (!size) return { text: '', confidence: 0 }

  const items = matched
    .filter(m => height(m.shape) > size * 0.55 && height(m.shape) < size * 1.7 && width(m.shape) < size * 1.7)
    .map(m => ({
      ...m,
      slash: !m.known && isSlash(m.shape, image.width),
      center: (m.shape.y0 + m.shape.y1) / 2,
    }))
    .sort((a, b) => a.shape.x0 - b.shape.x0)
  const glyphs = items.filter(i => !i.slash)
  const confidence = glyphs.filter(g => g.known).length / glyphs.length

  const dots = shapes.filter((s) => {
    const largest = Math.max(width(s), height(s))
    return largest >= size * 0.06 && largest < size * 0.4
  })
  const letterOf = (item: typeof items[number]) => {
    if (!item.known) return '?'
    const { x0, y0, x1, y1 } = item.shape
    const dotted = item.mergedDot || dots.some((d) => {
      const x = ((d.x0 + d.x1) / 2 - x0) / (x1 - x0)
      const y = ((d.y0 + d.y1) / 2 - y0) / (y1 - y0)
      return x > 0.15 && x < 0.85 && y > 0.1 && y < 0.9
    })
    return dotted ? String.fromCharCode(item.letter.charCodeAt(0) + 13) : item.letter
  }

  // Zeilen bilden: Ein Zeichen gehört zur Zeile, deren letztes Zeichen auf gleicher Höhe liegt.
  const lines: (typeof items)[] = []
  for (const item of items) {
    const line = lines.find(l => Math.abs(l.at(-1)!.center - item.center) < size * 0.6)
    if (line) line.push(item)
    else lines.push([item])
  }
  lines.sort((a, b) => a[0]!.center - b[0]!.center)

  const slashes = items.some(i => i.slash)
  const gaps = lines.flatMap(l => l.slice(1).map((item, i) => item.shape.x0 - l[i]!.shape.x1))
  const wordGap = median(gaps) + size * 0.6
  const text = lines.map(line => line.map((item, i) => {
    const previous = line[i - 1]
    if (item.slash) return previous?.slash ? ' ' : ''
    const gap = previous ? item.shape.x0 - previous.shape.x1 : 0
    return (!slashes && gap > wordGap ? ' ' : '') + letterOf(item)
  }).join('') + (slashes && line.at(-1)!.slash && !line.at(-2)?.slash ? '' : '\n')).join('')

  return { text: text.replace(/ +/g, ' ').replace(/ ?\n ?/g, '\n').trim(), confidence }
}
