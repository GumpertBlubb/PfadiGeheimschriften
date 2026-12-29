export interface TextOptions {
  convertUmlauts: boolean
  removePunctuation: boolean
}

const UMLAUTS: Record<string, string> = {
  ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ẞ: 'SS',
}

/** Bereitet den Originaltext auf, bevor eine Geheimschrift angewendet wird. */
export function prepareText(text: string, options: TextOptions): string {
  let result = text.normalize('NFC').replace(/\r\n?/g, '\n')
  if (options.convertUmlauts) result = result.replace(/[äöüßÄÖÜẞ]/g, c => UMLAUTS[c]!)
  if (options.removePunctuation) result = result.replace(/[^\p{L}\p{N}\s]/gu, '')
  return result
}
