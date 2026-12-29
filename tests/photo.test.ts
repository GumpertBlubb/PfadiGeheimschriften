import { describe, expect, it } from 'vitest'
import { binarize, estimateSkew } from '../app/utils/photo/binaryImage'
import { cleanHahnenfuss, cleanQuadratgitter, looksLikeHahnenfuss, looksLikeQuadratgitter, readBest } from '../app/utils/photo/textCleanup'
import { readWinkelschrift } from '../app/utils/photo/winkelReader'
import { winkelGlyph } from '../app/utils/winkelschrift'

/** Zeichnet Winkelschrift wie die App (20er-Feld je Zeichen), optional gedreht und mit Schatten. */
function draw(text: string, { unit = 2, angle = 0, slashes = false } = {}) {
  const segments: number[][] = []
  const dots: number[][] = []
  let row = 0
  let maxX = 0
  for (const line of text.split('\n')) {
    let x = 0
    const slash = () => {
      segments.push([x, row + 17, x + 6, row + 3])
      x += 8
    }
    line.split(' ').forEach((word, w, words) => {
      ;[...word].forEach((char, i) => {
        const glyph = winkelGlyph(char)!
        let p = [0, 0]
        let first: number[] | undefined
        for (const [, c, args] of glyph.path.matchAll(/([MLHVZ])([\d ]*)/g)) {
          const [a = 0, b = 0] = args!.split(' ').map(Number)
          const next = c === 'H' ? [a, p[1]!] : c === 'V' ? [p[0]!, a] : c === 'Z' ? first! : [a, b]
          if (c === 'M') first = next
          else segments.push([p[0]! + x, p[1]! + row, next[0]! + x, next[1]! + row])
          p = next
        }
        if (glyph.dot) dots.push([glyph.dot[0] + x, glyph.dot[1] + row])
        x += 20
        if (slashes && i < word.length - 1) slash()
      })
      if (w < words.length - 1) {
        if (slashes) { slash(); slash() }
        else x += 14
      }
    })
    maxX = Math.max(maxX, x)
    row += 23
  }
  const margin = 40
  const width = Math.round((maxX + 2 * margin) * unit)
  const height = Math.round((row + 2 * margin) * unit)
  const gray = new Uint8ClampedArray(width * height)
  const [sin, cos] = [Math.sin(angle * Math.PI / 180), Math.cos(angle * Math.PI / 180)]
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const [dx, dy] = [(px - width / 2) / unit, (py - height / 2) / unit]
      const x = dx * cos + dy * sin + width / 2 / unit - margin
      const y = -dx * sin + dy * cos + height / 2 / unit - margin
      const ink = dots.some(d => Math.hypot(x - d[0]!, y - d[1]!) < 1.5) || segments.some(([ax, ay, bx, by]) => {
        const [ux, uy] = [bx! - ax!, by! - ay!]
        const t = Math.max(0, Math.min(1, ((x - ax!) * ux + (y - ay!) * uy) / (ux * ux + uy * uy)))
        return Math.hypot(x - ax! - t * ux, y - ay! - t * uy) < 0.75
      })
      const light = 230 - 110 * px / width
      gray[py * width + px] = ink ? light * 0.3 : light
    }
  }
  return binarize(gray, width, height)
}

const PANGRAM = 'abcdefghijklm\nnopqrstuvwxyz\nhallo welt am abend'

// Das Zeichnen der Testbilder dauert auf ausgelasteten Rechnern länger als die üblichen 5 s
describe('Winkelschrift im Bild', { timeout: 30_000 }, () => {
  it('liest alle Zeichen trotz Schatten', () => {
    const reading = readWinkelschrift(draw(PANGRAM))
    expect(reading.text).toBe(PANGRAM)
    expect(reading.confidence).toBe(1)
  })
  it('versteht / und //', () => {
    expect(readWinkelschrift(draw('hallo welt', { slashes: true })).text).toBe('hallo welt')
  })
  it('verträgt leichte Schräglage', () => {
    expect(readWinkelschrift(draw(PANGRAM, { unit: 3, angle: 3 })).text).toBe(PANGRAM)
  })
  it('misst die Schieflage', () => {
    expect(estimateSkew(draw(PANGRAM, { angle: 6 }))).toBeCloseTo(6, 0)
    expect(estimateSkew(draw(PANGRAM, { angle: 0 }))).toBe(0)
  })
  it('meldet leere Bilder', () => {
    expect(readWinkelschrift({ width: 50, height: 50, data: new Uint8Array(2500) })).toEqual({ text: '', confidence: 0 })
  })
})

describe('OCR-Text', () => {
  it('erkennt und bereinigt Hahnenfuß', () => {
    expect(looksLikeHahnenfuss('O21/000/l02//2Z1')).toBe(true)
    expect(looksLikeHahnenfuss('Ia Df Ii Ii Pp Da')).toBe(false)
    expect(cleanHahnenfuss('O21/000/l02//2Z1\n\n')).toBe('021/000/102//221')
  })
  it('hält normalen Text nicht für Quadratgitter', () => {
    expect(looksLikeQuadratgitter('Ia Df Ii Ii Pp / Da', 'Pfadi', 'Pfadi')).toBe(true)
    expect(looksLikeQuadratgitter('Umlaute umwandeln und Satzzeichen', 'Pfadi', 'Pfadi')).toBe(false)
  })
  it('liest bei falsch langen Codes noch einmal', async () => {
    const run = async (...texts: string[]) => {
      let count = 0
      const text = await readBest(texts.map(t => async () => (count++, t)), 3)
      return [text, count]
    }
    expect(await run('021//211', '000')).toEqual(['021//211', 1])
    expect(await run('021//1211', '021//211', '000')).toEqual(['021//211', 2])
    expect(await run('021/21/211', '021/021/211')).toEqual(['021/021/211', 2])
    // Fehlende Codes und gleich viele Fehler verdrängen die erste Lesung nicht
    expect(await run('021//1211', '021', '021//2111')).toEqual(['021//1211', 3])
  })
  it('stellt verschluckte Abstände wieder her', () => {
    expect(cleanQuadratgitter('AfPpPaPaDa/FiIpPaDd\n')).toBe('Af Pp Pa Pa Da / Fi Ip Pa Dd')
    expect(cleanQuadratgitter('Af/Pp//Fi/Ip')).toBe('Af/Pp//Fi/Ip')
    expect(cleanHahnenfuss('021000 / 102 112')).toBe('021 000 / 102 112')
    expect(cleanHahnenfuss('210 21 212 220')).toBe('210 21 212 220')
    expect(cleanHahnenfuss('21 0 211 212')).toBe('210 211 212')
  })
})
