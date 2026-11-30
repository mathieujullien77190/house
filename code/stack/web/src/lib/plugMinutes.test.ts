import { TIMER_DEFAULT, TIMER_MAX, TIMER_MIN } from '@/components/PlugPanel/constants'
import { readPlugMinutes, savePlugMinutes } from './plugMinutes'

const KEY = 'house-plug-minutes'

describe('readPlugMinutes', () => {
  it('rien de gardé : la durée par défaut', () => {
    expect(readPlugMinutes()).toBe(TIMER_DEFAULT)
  })
  it('une durée gardée dans le curseur, bornes comprises', () => {
    localStorage.setItem(KEY, '12')
    expect(readPlugMinutes()).toBe(12)
    localStorage.setItem(KEY, String(TIMER_MIN))
    expect(readPlugMinutes()).toBe(TIMER_MIN)
    localStorage.setItem(KEY, String(TIMER_MAX))
    expect(readPlugMinutes()).toBe(TIMER_MAX)
  })
  it.each(['abc', '2.5', String(TIMER_MIN - 1), String(TIMER_MAX + 1)])('illisible ou hors du curseur (%s) : la durée par défaut', (saved) => {
    localStorage.setItem(KEY, saved)
    expect(readPlugMinutes()).toBe(TIMER_DEFAULT)
  })
  it('le stockage qui refuse la lecture : la durée par défaut', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('x')
    })
    expect(readPlugMinutes()).toBe(TIMER_DEFAULT)
  })
})

describe('savePlugMinutes', () => {
  it('garde la durée sur l’appareil', () => {
    savePlugMinutes(20)
    expect(localStorage.getItem(KEY)).toBe('20')
    expect(readPlugMinutes()).toBe(20)
  })
  it('le stockage qui refuse l’écriture est ignoré', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('x')
    })
    expect(() => savePlugMinutes(20)).not.toThrow()
  })
})
