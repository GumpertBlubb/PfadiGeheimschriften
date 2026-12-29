/** Typische Lesefehler der OCR bei Ziffern */
const DIGIT_FIXES: Record<string, string> = {
  o: '0', O: '0', Q: '0', D: '0', l: '1', I: '1', i: '1', '|': '1', '!': '1', Z: '2', z: '2',
}

export function looksLikeHahnenfuss(text: string): boolean {
  const signs = text.replace(/[\s/]/g, '')
  const digits = [...signs].filter(c => '012'.includes(DIGIT_FIXES[c] ?? c)).length
  return signs.length > 0 && digits / signs.length > 0.7
}

/** Normaler Text enthält viele Buchstaben, die in den Schlüsseln nicht vorkommen. */
export function looksLikeQuadratgitter(text: string, keyX: string, keyY: string): boolean {
  const letters = text.toLowerCase().replace(/[\s/]/g, '')
  const allowed = `${keyX}${keyY}`.toLowerCase()
  return letters.length > 0 && [...letters].filter(c => allowed.includes(c)).length / letters.length > 0.6
}

export function cleanHahnenfuss(text: string): string {
  return regroup(text.replace(/[^\s/]/g, c => DIGIT_FIXES[c] ?? c), 3)
}

export function cleanQuadratgitter(text: string): string {
  return regroup(text.replace(/[|!]/g, 'I').replace(/[^\p{L}\p{N}\s/]/gu, ''), 2)
}

/**
 * Liest erneut, solange Codes die falsche Länge haben, und liefert die Lesung mit den wenigsten davon.
 * Welches Zeichen zu viel ist oder fehlt, lässt sich am Text allein nicht erkennen (1211 → 211 oder 121?).
 */
export async function readBest(readings: (() => Promise<string>)[], codeLength: number): Promise<string> {
  let best = ''
  let fewest = Infinity
  let minLength = 0
  for (const read of readings) {
    const text = await read()
    const codes = text.split(/[\s/]+/).filter(Boolean)
    const wrong = codes.filter(code => code.length !== codeLength).length
    const length = codes.join('').length
    // Eine Lesung, der ganze Codes fehlen, ist keine Verbesserung
    if (wrong < fewest && length >= minLength) {
      if (fewest === Infinity) minLength = length - wrong
      best = text
      fewest = wrong
    }
    if (!fewest) break
  }
  return best
}

/**
 * Die OCR verschluckt Leerzeichen. Stehen zwischen den "/" überwiegend einzelne Codes, trennt "/" Buchstaben;
 * sonst trennt es Wörter, und die Codes werden wieder mit Leerzeichen gegliedert.
 */
function regroup(text: string, codeLength: number): string {
  const lines = text.split('\n').map(line => line.trim()).filter(Boolean)
  const compact = lines.map(line => line.replace(/\s/g, ''))
  const runs = compact.join('/').split(/\/+/).filter(Boolean)
  const single = runs.filter(run => run.length <= codeLength).length
  if (single > runs.length / 2) return compact.join('\n')
  return lines.map(line =>
    line.split(/\/+/).map(word => splitCodes(word, codeLength)).filter(Boolean).join(' / '),
  ).join('\n')
}

/** Vorhandene Abstände bleiben Grenzen, damit ein fehlendes Zeichen nicht die ganze Zeile verschiebt. */
function splitCodes(word: string, codeLength: number): string {
  const tokens = word.split(/\s+/).filter(Boolean)
  const parts: string[] = []
  for (let i = 0; i < tokens.length; i++) {
    let part = tokens[i]!
    const next = tokens[i + 1]
    // Ein in zwei Teile zerfallener Code wird wieder zusammengesetzt
    if (next && part.length % codeLength && (part.length + next.length) % codeLength === 0) {
      part += next
      i++
    }
    parts.push(...part.match(new RegExp(`.{1,${codeLength}}`, 'gu'))!)
  }
  return parts.join(' ')
}
