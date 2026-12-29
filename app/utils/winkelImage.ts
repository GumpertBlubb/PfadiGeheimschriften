/** Zeichnet die angezeigte Winkelschrift mit denselben Zeilenumbrüchen als Bild. */
export function winkelImage(element: HTMLElement): HTMLCanvasElement {
  const scale = 3
  const margin = 12
  const glyphs = [...element.querySelectorAll('svg')].map(svg => ({ svg, box: svg.getBoundingClientRect() }))
  const texts: { text: string, box: DOMRect }[] = []
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent!.trim()
    if (!text) continue
    const range = document.createRange()
    range.selectNodeContents(walker.currentNode)
    texts.push({ text, box: range.getBoundingClientRect() })
  }
  const boxes = [...glyphs, ...texts].map(item => item.box)
  const left = Math.min(...boxes.map(b => b.left)) - margin
  const top = Math.min(...boxes.map(b => b.top)) - margin
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil((Math.max(...boxes.map(b => b.right)) + margin - left) * scale)
  canvas.height = Math.ceil((Math.max(...boxes.map(b => b.bottom)) + margin - top) * scale)

  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = context.strokeStyle = '#000'
  context.scale(scale, scale)
  for (const { svg, box } of glyphs) {
    // Wie im SVG: 20er-Feld, eingepasst und zentriert
    const unit = Math.min(box.width, box.height) / 20
    context.save()
    context.translate(
      box.left - left + (box.width - 20 * unit) / 2,
      box.top - top + (box.height - 20 * unit) / 2,
    )
    context.scale(unit, unit)
    context.lineWidth = 1.5
    context.stroke(new Path2D(svg.querySelector('path')!.getAttribute('d')!))
    const dot = svg.querySelector('circle')
    if (dot) {
      context.beginPath()
      context.arc(dot.cx.baseVal.value, dot.cy.baseVal.value, 1.5, 0, 2 * Math.PI)
      context.fill()
    }
    context.restore()
  }
  const style = getComputedStyle(element)
  context.font = `${style.fontSize} ${style.fontFamily}`
  context.textBaseline = 'middle'
  for (const { text, box } of texts) context.fillText(text, box.left - left, (box.top + box.bottom) / 2 - top)
  return canvas
}
