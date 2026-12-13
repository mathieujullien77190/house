import type { Opening } from '@/types'
import { stateOf, summaryOf } from './helpers'

const opening = (over: Partial<Opening> = {}): Opening => ({ id: 'a', name: 'A', paired: true, open: false, battery: null, at: null, alert: false, ...over })

describe('stateOf', () => {
  it('jamais entendu : « non associé », ou « associé, en attente »', () => {
    expect(stateOf(opening({ paired: false, open: null }))).toBe('non associé')
    expect(stateOf(opening({ open: null }))).toBe('associé, en attente')
  })

  it('ouvert ou fermé, avec la pile quand elle est connue', () => {
    expect(stateOf(opening())).toBe('Fermé')
    expect(stateOf(opening({ open: true, battery: 80 }))).toBe('Ouvert · 80 %')
    expect(stateOf(opening({ battery: 0 }))).toBe('Fermé · 0 %')
  })
})

describe('summaryOf', () => {
  const summary = (openings: Opening[]) => summaryOf({ online: true, pairing: null, openings })

  it('compte les capteurs associés, puis les ouvertures (au pluriel à partir de deux)', () => {
    expect(summary([opening(), opening({ paired: false, open: null })])).toBe('Ouvertures · 1/2 associés')
    expect(summary([opening({ open: true })])).toBe('Ouvertures · 1/1 associés · 1 ouvert')
    expect(summary([opening({ open: true }), opening({ open: true })])).toBe('Ouvertures · 2/2 associés · 2 ouverts')
  })
})
