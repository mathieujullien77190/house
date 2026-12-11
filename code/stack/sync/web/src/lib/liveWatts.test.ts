import { describe, expect, it } from 'vitest'
import type { AcEnergy, LampEnergy, MachineEnergy } from '@/types'
import { VMC_WATTS } from './energyTree'
import { HOUSE_POWER_FACTOR, liveTotals } from './liveWatts'

const measure = (watts: number | null): MachineEnergy => ({ since: null, kwh: 0, cost: 0, watts, on: null, onSeconds: null, onSince: null })
const unit = (id: string, watts: number | null): AcEnergy['units'][number] => ({ unit: id, name: id, kwh: 0, cost: 0, watts, on: null, onSeconds: null, onSince: null })
const ac = (units: AcEnergy['units']): AcEnergy => ({ since: null, units, total: { kwh: 0, cost: 0 } })
const lampsOf = (watts: (number | null)[]): LampEnergy => ({
  since: '2026-11-07T12:00:00.000Z',
  lamps: watts.map((w, index) => ({ lamp: `l${index}`, kwh: 0, cost: 0, watts: w, on: null, onSeconds: null, onSince: null })),
  total: { kwh: 0, cost: 0 },
})
const fr = (value: number): string => value.toLocaleString('fr-FR')
const SUM_LABEL = 'Total en direct (en VA : ÷ 0,81, comparable au Linky)'

describe('liveTotals', () => {
  it('baie, VMC estimée, chauffage, pompe à chaleur (l’unité qui porte le groupe extérieur) et leur somme, en watts entiers et en VA', () => {
    const totals = liveTotals(measure(61.4), measure(1812.6), ac([unit('salon', 20), unit('chambre-matou', 800)]))
    expect(totals.map((total) => [total.id, total.label])).toEqual([
      ['rack', 'Baie réseau (prise)'],
      ['vmc', 'VMC (estimé, fiche du fabricant)'],
      ['heating', 'Chauffage volière (prise)'],
      ['ac', 'Pompe à chaleur (entrée principale)'],
      ['sum', SUM_LABEL],
    ])
    const sum = 61.4 + VMC_WATTS + 1812.6 + 800
    expect(totals.map((total) => total.value)).toEqual(['61 W', '24 W', `${fr(1813)} W`, '800 W', `${fr(Math.round(sum))} W`])
    expect(totals[1].estimated).toBe(true)
    expect(totals[4]).toMatchObject({ secondary: `≈ ${fr(Math.round(sum / HOUSE_POWER_FACTOR))} VA` })
  })

  it('le frigo, dès qu’il est mesuré, après la baie et dans la somme', () => {
    const fridge = (watts: number | null): MachineEnergy => ({ ...measure(watts), since: '2026-12-08T10:00:00.000Z' })
    const totals = liveTotals(measure(60), measure(0), null, fridge(62.4))
    expect(totals.map((total) => total.id)).toEqual(['rack', 'fridge', 'vmc', 'heating', 'ac', 'sum'])
    expect(totals[1]).toEqual({ id: 'fridge', value: '62 W', label: 'Frigo (prise)' })
    expect(totals.at(-1)!.value).toBe('147 W')
    expect(liveTotals(null, null, null, fridge(null))[1].value).toBe('— W')
    // Jamais mesuré : pas de chiffre.
    expect(liveTotals(null, null, null, measure(null)).map((total) => total.id)).toEqual(['rack', 'vmc', 'heating', 'ac', 'sum'])
  })

  it('le bureau, la machine à laver et les lampes Hue (estimées, lampes retirées du bureau) comptent dans la somme', () => {
    const totals = liveTotals(null, null, null, null, measure(80), measure(2), lampsOf([4.5, null, 3]))
    expect(totals.map((total) => total.id)).toEqual(['rack', 'desk', 'washer', 'lamps', 'vmc', 'heating', 'ac', 'sum'])
    expect(totals[1]).toEqual({ id: 'desk', value: '80 W', label: 'Bureau (prise)' })
    expect(totals[2]).toEqual({ id: 'washer', value: '2 W', label: 'Machine à laver (prise)' })
    expect(totals[3]).toEqual({ id: 'lamps', value: '8 W', label: 'Lampes Hue (estimé)', estimated: true })
    expect(totals.at(-1)!.value).toBe(`${fr(Math.round(80 + 2 + 7.5 + VMC_WATTS))} W`)
    expect(liveTotals(null, null, null, null, measure(null), measure(null))[1].value).toBe('— W')
  })

  it('une puissance inconnue s’écrit « — W » et compte pour 0 ; la VMC, toujours estimée, reste dans la somme', () => {
    expect(liveTotals(null, measure(null), ac([unit('salon', 20)])).map((total) => total.value)).toEqual(['— W', '24 W', '— W', '— W', '24 W'])
    expect(liveTotals(measure(60), null, null).map((total) => total.value)).toEqual(['60 W', '24 W', '— W', '— W', '84 W'])
    expect(liveTotals(null, null, ac([unit('chambre-matou', null)])).at(-1)!.secondary).toBe(`≈ ${fr(Math.round(VMC_WATTS / HOUSE_POWER_FACTOR))} VA`)
  })
})
