/** Schwarz-Weiß-Bild: 1 = Tinte, 0 = Papier. */
export interface BinaryImage {
  width: number
  height: number
  data: Uint8Array
}

/** Zusammenhängende Tintenfläche mit umschließendem Rechteck (x1/y1 exklusiv). */
export interface Shape {
  x0: number
  y0: number
  x1: number
  y1: number
  /** Indizes der Pixel im Bild */
  pixels: number[]
}

/** Trennt Tinte und Papier über den Mittelwert der Umgebung, damit Schatten nicht stören. */
export function binarize(gray: Uint8ClampedArray, width: number, height: number): BinaryImage {
  const stride = width + 1
  const sums = new Float64Array(stride * (height + 1))
  for (let y = 0; y < height; y++) {
    let row = 0
    for (let x = 0; x < width; x++) {
      row += gray[y * width + x]!
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1]! + row
    }
  }
  const radius = Math.max(12, Math.round(Math.max(width, height) / 40))
  const data = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius)
    const bottom = Math.min(height, y + radius + 1)
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius)
      const right = Math.min(width, x + radius + 1)
      const sum = sums[bottom * stride + right]! - sums[top * stride + right]!
        - sums[bottom * stride + left]! + sums[top * stride + left]!
      const mean = sum / ((bottom - top) * (right - left))
      if (gray[y * width + x]! < mean * 0.72) data[y * width + x] = 1
    }
  }
  return { width, height, data }
}

export function findShapes({ width, height, data }: BinaryImage): Shape[] {
  const seen = new Uint8Array(data.length)
  const shapes: Shape[] = []
  for (let start = 0; start < data.length; start++) {
    if (!data[start] || seen[start]) continue
    seen[start] = 1
    const shape: Shape = { x0: width, y0: height, x1: 0, y1: 0, pixels: [start] }
    for (let i = 0; i < shape.pixels.length; i++) {
      const index = shape.pixels[i]!
      const x = index % width
      const y = (index - x) / width
      shape.x0 = Math.min(shape.x0, x)
      shape.y0 = Math.min(shape.y0, y)
      shape.x1 = Math.max(shape.x1, x + 1)
      shape.y1 = Math.max(shape.y1, y + 1)
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
          const next = ny * width + nx
          if (data[next] && !seen[next]) {
            seen[next] = 1
            shape.pixels.push(next)
          }
        }
      }
    }
    shapes.push(shape)
  }
  return shapes
}

/** Entfernt, was keine Schrift sein kann: Bildrauschen, Papierkanten und alles, was den Bildrand berührt. */
export function removeClutter(image: BinaryImage): BinaryImage {
  const { width, height } = image
  const data = new Uint8Array(image.data.length)
  for (const s of findShapes(image)) {
    const [w, h] = [s.x1 - s.x0, s.y1 - s.y0]
    const touchesEdge = s.x0 === 0 || s.y0 === 0 || s.x1 === width || s.y1 === height
    if (touchesEdge || Math.max(w, h) < 3 || Math.max(w, h) > Math.max(width, height) / 3) continue
    for (const index of s.pixels) data[index] = 1
  }
  return { width, height, data }
}

/** Schätzt die Schieflage in Grad: Bei geraden Zeilen ist das Zeilenprofil am schärfsten. */
export function estimateSkew(image: BinaryImage, shapes = findShapes(image)): number {
  const points: [number, number][] = []
  for (const s of shapes) {
    const size = Math.max(s.x1 - s.x0, s.y1 - s.y0)
    if (size < 6 || size > image.width / 5) continue
    for (let i = 0; i < s.pixels.length; i += 3) {
      const x = s.pixels[i]! % image.width
      points.push([x, (s.pixels[i]! - x) / image.width])
    }
  }
  if (points.length < 20) return 0
  let best = 0
  let bestScore = 0
  for (let angle = -12; angle <= 12; angle += 0.5) {
    const tan = Math.tan(angle * Math.PI / 180)
    const profile = new Map<number, number>()
    for (const [x, y] of points) {
      const row = Math.round((y - x * tan) / 2)
      profile.set(row, (profile.get(row) ?? 0) + 1)
    }
    let score = 0
    for (const count of profile.values()) score += count * count
    // Im Zweifel nicht drehen
    if (angle === 0) score *= 1.02
    if (score > bestScore) {
      bestScore = score
      best = angle
    }
  }
  return best
}
