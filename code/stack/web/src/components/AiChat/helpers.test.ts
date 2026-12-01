import type { AiMessage, AiState, Recap } from '@/types'
import { blocksOf, elapsedText, inlineOf, itemsOf, recapDateText, targetOf, timeText } from './helpers'

/** Secondes depuis 1970 d'une heure locale (les tests ne fixent pas le fuseau). */
const local = (month: number, day: number, hour = 12, minute = 0) => new Date(2026, month - 1, day, hour, minute).getTime() / 1000

describe('targetOf', () => {
  it('pages web, onglets, clips, caméras', () => {
    expect(targetOf('https://example.org/a')).toEqual({ kind: 'web', href: 'https://example.org/a' })
    expect(targetOf('http://x')).toEqual({ kind: 'web', href: 'http://x' })
    expect(targetOf('house:tab/lights')).toEqual({ kind: 'tab', tab: 'lights' })
    expect(targetOf('house:clip/potager/1796114472.615-potager?at=1796114480')).toEqual({ kind: 'clip', camera: 'potager', id: '1796114472.615-potager', at: 1796114480 })
    // sans ?at= : l'instant vient de l'identifiant
    expect(targetOf('house:clip/potager/1796114472.615-potager')).toEqual({ kind: 'clip', camera: 'potager', id: '1796114472.615-potager', at: 1796114472 })
    expect(targetOf('house:clip/potager/abc')).toEqual({ kind: 'clip', camera: 'potager', id: 'abc', at: undefined })
    expect(targetOf('house:camera/voliere-toit?at=1796114480')).toEqual({ kind: 'camera', camera: 'voliere-toit', at: 1796114480 })
    expect(targetOf('house:camera/voliere-toit?at=-3')).toEqual({ kind: 'camera', camera: 'voliere-toit', at: undefined })
    expect(targetOf('house:camera/voliere-toit')).toEqual({ kind: 'camera', camera: 'voliere-toit', at: undefined })
  })
  it('null pour un lien inconnu ou mal formé', () => {
    for (const href of ['ftp://x', 'house:', 'house:tab/inconnu', 'house:tab/lights/x', 'house:clip/potager', 'house:clip/Potager/a', 'house:clip/potager/a b', 'house:camera/a/b', 'house:camera/A', 'house:autre/x', 'javascript:alert(1)']) {
      expect(targetOf(href)).toBeNull()
    }
  })
})

describe('inlineOf', () => {
  it('texte, gras, code et liens', () => {
    expect(inlineOf('Voir **ceci** et `code` puis [la page](house:tab/ac) [mauvais](house:x/y) fin')).toEqual([
      { kind: 'text', text: 'Voir ' },
      { kind: 'bold', text: 'ceci' },
      { kind: 'text', text: ' et ' },
      { kind: 'code', text: 'code' },
      { kind: 'text', text: ' puis ' },
      { kind: 'link', text: 'la page', target: { kind: 'tab', tab: 'ac' } },
      { kind: 'text', text: ' ' },
      { kind: 'link', text: 'mauvais', target: null },
      { kind: 'text', text: ' fin' },
    ])
    expect(inlineOf('**seul**')).toEqual([{ kind: 'bold', text: 'seul' }])
    expect(inlineOf('')).toEqual([])
  })
})

describe('blocksOf', () => {
  it('paragraphes, titres, listes, blocs de code', () => {
    const text = ['# Titre', 'Un paragraphe', 'sur deux lignes', '- un', '  suite du un', '* deux', '1. trois', 'après la liste', '', '```js', 'const a = 1', '```', 'fin\r', '- point', 'texte collé'].join('\r\n')
    expect(blocksOf(text)).toEqual([
      { kind: 'heading', text: 'Titre' },
      { kind: 'paragraph', text: 'Un paragraphe\nsur deux lignes' },
      { kind: 'list', items: ['un suite du un', 'deux', 'trois'] },
      { kind: 'paragraph', text: 'après la liste' },
      { kind: 'code', text: 'const a = 1' },
      { kind: 'paragraph', text: 'fin\r' },
      { kind: 'list', items: ['point'] },
      { kind: 'paragraph', text: 'texte collé' },
    ])
  })
  it('un bloc de code jamais fermé va jusqu’au bout ; une liste suivie d’une ligne vide', () => {
    expect(blocksOf('```\nx\ny')).toEqual([{ kind: 'code', text: 'x\ny' }])
    expect(blocksOf('- a\n\nb')).toEqual([
      { kind: 'list', items: ['a'] },
      { kind: 'paragraph', text: 'b' },
    ])
    expect(blocksOf('')).toEqual([])
  })
})

describe('elapsedText', () => {
  it('secondes, puis minutes', () => {
    expect(elapsedText(42.7)).toBe('42 s')
    expect(elapsedText(65)).toBe('1 min 05 s')
    expect(elapsedText(-3)).toBe('0 s')
  })
})

describe('timeText', () => {
  it('l’heure seule aujourd’hui, avec le jour sinon', () => {
    const now = local(12, 1, 15) * 1000
    expect(timeText(local(12, 1, 14, 5), now)).toBe('14:05')
    expect(timeText(local(11, 30, 9, 3), now)).toBe('30 nov. 09:03')
    expect(timeText(Date.now() / 1000)).toMatch(/^\d{2}:\d{2}$/)
  })
})

describe('itemsOf', () => {
  it('messages et récaps mêlés dans l’ordre du temps', () => {
    const message = (id: string, at: number): AiMessage => ({ id, role: 'user', text: id, at })
    const recap: Recap = { id: 'r', kind: 'night', from: 1, to: 2, at: 15, title: '', summary: '', points: [] }
    const state: AiState = { messages: [message('a', 10), message('b', 20)], recaps: [recap], progress: null }
    expect(itemsOf(state).map((item) => (item.kind === 'message' ? item.message.id : item.recap.id))).toEqual(['a', 'r', 'b'])
    expect(itemsOf(null)).toEqual([])
    // une API d'avant les récaps
    expect(itemsOf({ messages: [message('a', 1)], progress: null } as unknown as AiState)).toHaveLength(1)
  })
})

describe('recapDateText', () => {
  it('la journée, la nuit dans le mois, la nuit à cheval sur deux mois', () => {
    expect(recapDateText({ kind: 'day', from: local(12, 1, 8), to: local(12, 1, 20) })).toBe('☀️ Journée du mardi 1 décembre')
    expect(recapDateText({ kind: 'night', from: local(12, 1, 20), to: local(12, 2, 8) })).toBe('🌙 Nuit du mardi 1 au mercredi 2 décembre')
    expect(recapDateText({ kind: 'night', from: local(11, 30, 20), to: local(12, 1, 8) })).toBe('🌙 Nuit du lundi 30 novembre au mardi 1 décembre')
  })
})
