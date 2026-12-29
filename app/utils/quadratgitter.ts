import { decodeWords, encodeWords } from './separators'

/** 25 Felder: I und J teilen sich eines. */
export const GRID_ALPHABET = 'abcdefghiklmnopqrstuvwxyz'

/** Liefert eine Fehlermeldung oder undefined, wenn der Schlüssel brauchbar ist. */
export function gridKeyError(key: string): string | undefined {
  if (!/^[a-z]{5}$/i.test(key)) return 'Der Schlüssel braucht genau 5 Buchstaben (A–Z).'
  if (new Set(key.toLowerCase()).size < 5) return 'Jeder Buchstabe darf nur einmal vorkommen.'
  return undefined
}

/**
 * Spalte (X-Achse, groß) + Zeile (Y-Achse, klein), z. B. P → "Ia" bei Pfadi/Pfadi.
 * Unbekannte Zeichen bleiben stehen.
 */
export function encodeQuadratgitter(text: string, keyX: string, keyY: string, slashes = false): string {
  const x = keyX.toUpperCase()
  const y = keyY.toLowerCase()
  return encodeWords(text.toLowerCase(), (c) => {
    const index = GRID_ALPHABET.indexOf(c === 'j' ? 'i' : c)
    return index < 0 ? c : x[index % 5]! + y[Math.floor(index / 5)]!
  }, slashes)
}

/** Groß-/Kleinschreibung ist egal; das gemeinsame Feld von I und J wird zu "i". */
export function decodeQuadratgitter(text: string, keyX: string, keyY: string): string {
  const x = keyX.toLowerCase()
  const y = keyY.toLowerCase()
  return decodeWords(text, (token) => {
    let result = ''
    for (let i = 0; i < token.length; i++) {
      const column = x.indexOf(token[i]!.toLowerCase())
      const row = i + 1 < token.length ? y.indexOf(token[i + 1]!.toLowerCase()) : -1
      if (column >= 0 && row >= 0) {
        result += GRID_ALPHABET[row * 5 + column]
        i++
      }
      else {
        result += token[i]
      }
    }
    return result
  })
}
