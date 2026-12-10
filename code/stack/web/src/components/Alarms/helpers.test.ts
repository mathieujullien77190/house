import type { AlarmsState } from '@/types'
import { countText, rowsOf, SLOT_TIMES, soundOf, withPatch } from './helpers'

const state: AlarmsState = { configured: true, slots: { '08:00': 2, '08:30': 3 }, sounds: [], ringing: null }

describe('créneaux', () => {
  it('quarante-huit, de 00:00 à 23:30, toutes les 30 minutes', () => {
    expect(SLOT_TIMES).toHaveLength(48)
    expect(SLOT_TIMES.slice(0, 3)).toEqual(['00:00', '00:30', '01:00'])
    expect(SLOT_TIMES.at(-1)).toBe('23:30')
  })

  it('le son d’un créneau est choisi tout seul : 1, 2, 3, 4 puis on recommence', () => {
    expect(['00:00', '00:30', '01:00', '01:30', '02:00', '02:30'].map(soundOf)).toEqual([1, 2, 3, 4, 1, 2])
  })
})

describe('état', () => {
  it('withPatch active, change et coupe sans toucher l’original', () => {
    const next = withPatch(state, { '08:00': null, '09:00': 4, '08:30': 1 })
    expect(next.slots).toEqual({ '08:30': 1, '09:00': 4 })
    expect(state.slots).toEqual({ '08:00': 2, '08:30': 3 })
  })

  it('une ligne par créneau, activé ou non', () => {
    const rows = rowsOf(state)
    expect(rows).toHaveLength(48)
    expect(rows[16]).toEqual({ time: '08:00', on: true })
    expect(rows[18]).toEqual({ time: '09:00', on: false })
  })

  it('le compte en toutes lettres', () => {
    expect([0, 1, 5].map(countText)).toEqual(['Aucun créneau activé.', '1 créneau activé.', '5 créneaux activés.'])
  })
})
