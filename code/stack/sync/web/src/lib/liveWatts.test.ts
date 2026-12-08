import { describe, expect, it } from 'vitest'
import type { AcEnergy, MachineEnergy } from '@/types'
import { liveTotals } from './liveWatts'

const measure = (watts: number | null): MachineEnergy => ({ since: null, kwh: 0, cost: 0, watts, on: null, onSeconds: null, onSince: null })
const unit = (id: string, watts: number | null): AcEnergy['units'][number] => ({ unit: id, name: id, kwh: 0, cost: 0, watts, on: null, onSeconds: null, onSince: null })
const ac = (units: AcEnergy['units']): AcEnergy => ({ since: null, units, total: { kwh: 0, cost: 0 } })

describe('liveTotals', () => {
  it('baie, chauffage, pompe à chaleur (l’unité qui porte le groupe extérieur) et leur somme, en watts entiers', () => {
    const totals = liveTotals(measure(61.4), measure(1812.6), ac([unit('salon', 20), unit('chambre-matou', 800)]))
    expect(totals.map((total) => [total.id, total.label])).toEqual([
      ['rack', 'Baie réseau (prise)'],
      ['heating', 'Chauffage volière (prise)'],
      ['ac', 'Pompe à chaleur (entrée principale)'],
      ['sum', 'Total en direct'],
    ])
    expect(totals.map((total) => total.value)).toEqual(['61 W', `${(1813).toLocaleString('fr-FR')} W`, '800 W', `${(2674).toLocaleString('fr-FR')} W`])
  })

  it('une puissance inconnue s’écrit « — W » et compte pour 0', () => {
    expect(liveTotals(null, measure(null), ac([unit('salon', 20)])).map((total) => total.value)).toEqual(['— W', '— W', '— W', '— W'])
    expect(liveTotals(measure(60), null, null).map((total) => total.value)).toEqual(['60 W', '— W', '— W', '60 W'])
    expect(liveTotals(null, null, ac([unit('chambre-matou', null)])).map((total) => total.value)).toEqual(['— W', '— W', '— W', '— W'])
  })
})
