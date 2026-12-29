/**
 * Verschlüsselt jedes Zeichen einzeln und fügt die Trennzeichen ein.
 * slashes: "/" zwischen Buchstaben und "//" zwischen Wörtern, sonst Leerzeichen und " / ".
 */
export function encodeWords(text: string, encodeChar: (c: string) => string, slashes: boolean): string {
  return text.split('\n').map(line =>
    line.split(/\s+/).filter(Boolean)
      .map(word => [...word].map(encodeChar).join(slashes ? '/' : ' '))
      .join(slashes ? '//' : ' / '),
  ).join('\n')
}

/** Zerlegt beide Schreibweisen wieder in Wörter und Codes. */
export function decodeWords(text: string, decodeToken: (token: string) => string): string {
  return text.replace(/\r\n?/g, '\n').split('\n').map(line =>
    line.split(/\s*\/{2,}\s*|\s+\/\s+/)
      .map(word => word.split(/[\s/]+/).filter(Boolean).map(decodeToken).join(''))
      .filter(Boolean)
      .join(' '),
  ).join('\n')
}
