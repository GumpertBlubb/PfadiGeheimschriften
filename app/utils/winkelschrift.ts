/** Winkelschrift, Modus 2: A–I Gitter, J–M Kreuz, N–V Gitter mit Punkt, W–Z Kreuz mit Punkt. */
export interface WinkelGlyph {
  /** SVG-Pfad in einem Feld von 20 × 20 */
  path: string
  /** Position des Punkts, falls vorhanden */
  dot?: [number, number]
}

const GRID = [
  'M16 4V16H4', // A ┘
  'M4 4V16H16V4', // B
  'M4 4V16H16', // C
  'M4 4H16V16H4', // D
  'M4 4H16V16H4Z', // E
  'M16 4H4V16H16', // F
  'M4 4H16V16', // G
  'M4 16V4H16V16', // H
  'M4 16V4H16', // I
]

const CROSS: { path: string, dot: [number, number] }[] = [
  { path: 'M4 4L10 16L16 4', dot: [10, 7] }, // J, oben
  { path: 'M16 4L4 10L16 16', dot: [13, 10] }, // K, rechts
  { path: 'M4 16L10 4L16 16', dot: [10, 13] }, // L, unten
  { path: 'M4 4L16 10L4 16', dot: [7, 10] }, // M, links
]

export function winkelGlyph(char: string): WinkelGlyph | undefined {
  if (!/^[a-z]$/i.test(char)) return undefined
  const index = char.toLowerCase().charCodeAt(0) - 97
  const dotted = index >= 13
  const i = index % 13
  if (i < 9) return { path: GRID[i]!, dot: dotted ? [10, 10] : undefined }
  const { path, dot } = CROSS[i - 9]!
  return { path, dot: dotted ? dot : undefined }
}
