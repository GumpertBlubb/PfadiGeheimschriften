import { describe, expect, it } from 'vitest'
import { decodeHahnenfuss, encodeHahnenfuss } from '../app/utils/hahnenfuss'
import { decodeQuadratgitter, encodeQuadratgitter, gridKeyError } from '../app/utils/quadratgitter'
import { prepareText } from '../app/utils/text'
import { winkelGlyph } from '../app/utils/winkelschrift'

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'

describe('Hahnenfuß', () => {
  it('zählt das Alphabet zur Basis 3', () => {
    expect(encodeHahnenfuss(ALPHABET)).toBe(
      '000/001/002/010/011/012/020/021/022/100/101/102/110/111/112/120/121/122/200/201/202/210/211/212/220/221')
  })
  it('trennt Wörter mit // und behält unbekannte Zeichen', () => {
    expect(encodeHahnenfuss('Ab c')).toBe('000/001//002')
    expect(encodeHahnenfuss('a!')).toBe('000!')
    expect(encodeHahnenfuss('a\nb')).toBe('000\n001')
  })
})

describe('Quadratgitter', () => {
  it('entspricht dem Ergebnis von pfadi-sa.ch', () => {
    expect(encodeQuadratgitter('Pizzaofen', 'Pfadi', 'Pfadi')).toBe('Ia Df Ii Ii Pp Da Pf Ip Aa')
    expect(encodeQuadratgitter(ALPHABET, 'Pfadi', 'Pfadi')).toBe(
      'Pp Fp Ap Dp Ip Pf Ff Af Df Df If Pa Fa Aa Da Ia Pd Fd Ad Dd Id Pi Fi Ai Di Ii')
  })
  it('nimmt X für die Spalte und Y für die Zeile', () => {
    expect(encodeQuadratgitter('b f', 'Pfadi', 'Lager')).toBe('Fl / Pa')
  })
  it('prüft Schlüssel', () => {
    expect(gridKeyError('Pfadi')).toBeUndefined()
    expect(gridKeyError('Pfad')).toBeDefined()
    expect(gridKeyError('Pfaff')).toBeDefined()
  })
})

describe('Winkelschrift Modus 2', () => {
  it('hat 26 verschiedene Zeichen, ab N mit Punkt', () => {
    const glyphs = [...ALPHABET].map(c => winkelGlyph(c)!)
    expect(new Set(glyphs.map(g => JSON.stringify(g))).size).toBe(26)
    glyphs.forEach((g, i) => expect(!!g.dot).toBe(i >= 13))
    glyphs.slice(0, 13).forEach((g, i) => expect(glyphs[i + 13]!.path).toBe(g.path))
  })
  it('kennt nur Buchstaben', () => expect(winkelGlyph('1')).toBeUndefined())
})

describe('Textaufbereitung', () => {
  it('wandelt Umlaute um und löscht Satzzeichen', () => {
    expect(prepareText('Größe, ja!\n12', { convertUmlauts: true, removePunctuation: true })).toBe('Groesse ja\n12')
    expect(prepareText('ä!', { convertUmlauts: false, removePunctuation: false })).toBe('ä!')
  })
})

describe('Trennzeichen', () => {
  it('setzt / zwischen Buchstaben und // zwischen Wörtern', () => {
    expect(encodeHahnenfuss('ab c', true)).toBe('000/001//002')
    expect(encodeQuadratgitter('ab c', 'Pfadi', 'Pfadi', true)).toBe('Pp/Fp//Ap')
  })
  it('nimmt ohne die Option Leerzeichen', () => {
    expect(encodeHahnenfuss('ab c', false)).toBe('000 001 / 002')
    expect(encodeQuadratgitter('ab c', 'Pfadi', 'Pfadi', false)).toBe('Pp Fp / Ap')
  })
})

describe('Entschlüsseln', () => {
  const text = `${ALPHABET} hallo welt 12\nzweite zeile!`
  for (const slashes of [true, false]) {
    it(`kehrt das Verschlüsseln um (slashes: ${slashes})`, () => {
      expect(decodeHahnenfuss(encodeHahnenfuss(text, slashes))).toBe(text)
      expect(decodeQuadratgitter(encodeQuadratgitter(text, 'Pfadi', 'Lager', slashes), 'Pfadi', 'Lager'))
        .toBe(text.replace('j', 'i'))
    })
  }
  it('liest das Beispiel von pfadi-sa.ch, auch klein und ohne Abstand', () => {
    expect(decodeQuadratgitter('Ia Df Ii Ii Pp Da Pf Ip Aa', 'Pfadi', 'Pfadi')).toBe('pizzaofen')
    expect(decodeQuadratgitter('iadf iiii', 'Pfadi', 'Pfadi')).toBe('pizz')
  })
  it('lässt ungültige Codes stehen und verträgt // am Ende', () => {
    expect(decodeHahnenfuss('000/222//')).toBe('a222')
  })
})
