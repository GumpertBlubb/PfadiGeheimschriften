/**
 * Kopiert Text. Ohne HTTPS (z. B. am Handy über die WLAN-Adresse des PCs) oder ohne Berechtigung
 * sperrt der Browser die Zwischenablage-Schnittstelle; dann hilft der ältere Kopierbefehl.
 */
export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    return
  }
  catch {
    // weiter mit dem Kopierbefehl
  }
  const field = document.createElement('textarea')
  field.value = text
  field.readOnly = true
  field.style.position = 'fixed'
  field.style.opacity = '0'
  document.body.append(field)
  field.select()
  const copied = document.execCommand('copy')
  field.remove()
  if (!copied) throw new Error('Kopieren nicht möglich')
}

/** Kopiert ein Bild. Erlaubt der Browser das nicht, wird es stattdessen heruntergeladen. */
export async function copyImage(canvas: HTMLCanvasElement, fileName: string): Promise<'copied' | 'saved'> {
  const png = new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Bild nicht erstellt')), 'image/png'))
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
    return 'copied'
  }
  catch {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(await png)
    link.download = fileName
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    return 'saved'
  }
}
