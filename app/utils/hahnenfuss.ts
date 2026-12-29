import { decodeWords, encodeWords } from './separators'

/** a = 000, b = 001, c = 002, d = 010 … z = 221 (Position im Alphabet zur Basis 3). */
export function hahnenfussCode(letter: string): string {
  return (letter.charCodeAt(0) - 97).toString(3).padStart(3, '0')
}

/**
 * Mit slashes wie im alten Programm: "/" trennt Buchstaben, "//" ersetzt das Leerzeichen,
 * unbekannte Zeichen bleiben unverändert stehen.
 */
export function encodeHahnenfuss(text: string, slashes = true): string {
  if (!slashes) {
    return encodeWords(text.toLowerCase(), c => /^[a-z]$/.test(c) ? hahnenfussCode(c) : c, false)
  }
  let result = ''
  for (const c of text.toLowerCase()) {
    if (c === ' ') {
      result += '//'
    }
    else if (/^[a-z]$/.test(c)) {
      if (result && !/[/\n]$/.test(result)) result += '/'
      result += hahnenfussCode(c)
    }
    else {
      result += c
    }
  }
  return result
}

export function decodeHahnenfuss(text: string): string {
  return decodeWords(text, token => token.replace(/[0-2]{3}/g, (code) => {
    const index = Number.parseInt(code, 3)
    return index < 26 ? String.fromCharCode(97 + index) : code
  }))
}
