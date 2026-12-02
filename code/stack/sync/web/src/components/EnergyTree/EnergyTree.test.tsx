import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { EnergyNode } from '@/types'
import EnergyTree from './EnergyTree'

const leaf = (id: string, watts: number | null, extra: Partial<EnergyNode> = {}): EnergyNode => ({ id, label: id, watts, kwh: 0.5, cost: 0.08, on: null, onSeconds: null, onSince: null, lit: null, children: [], ...extra })
const tree: EnergyNode = {
  id: 'root',
  label: 'Tout',
  watts: 7,
  kwh: 1,
  cost: 0.16,
  on: null,
  onSeconds: null,
  onSince: null,
  lit: { on: 1, total: 2 },
  children: [
    {
      id: 'g',
      label: 'Groupe',
      watts: 7,
      kwh: 1,
      cost: 0.16,
      on: null,
      onSeconds: null,
      onSince: null,
      lit: null,
      children: [leaf('a', 7, { on: true, onSeconds: 3 * 86_400 + 4 * 3600 + 12 * 60, onSince: '2026-12-02T09:00:00.000Z' }), leaf('b', null)],
    },
  ],
}

describe('EnergyTree', () => {
  it('dessine la racine, ses groupes et ses feuilles : trois chiffres, puis le temps allumé', () => {
    render(<EnergyTree node={tree} />)
    expect(screen.getByText('Tout')).toBeTruthy()
    expect(screen.getByText('Groupe')).toBeTruthy()
    expect(screen.getByText('7,0 W · 1,000 kWh · 0,16 € · 1 / 2 allumés')).toBeTruthy()
    expect(screen.getByText('7,0 W · 1,000 kWh · 0,16 €')).toBeTruthy()
    expect(screen.getByText('allumé 3 j 04 h 12')).toBeTruthy()
    expect(screen.getByText('allumé 3 j 04 h 12').getAttribute('title')).toBe('depuis le 2 déc. 2026')
    expect(screen.getByText(/^— W · 0,500 kWh · 0,08 € ·/)).toBeTruthy()
    expect(screen.getByText('allumé —').getAttribute('title')).toBeNull()
  })

  it('une feuille seule est une simple ligne, sans section repliable', () => {
    const { container } = render(<EnergyTree node={leaf('seule', 3)} />)
    expect(container.querySelector('details')).toBeNull()
    expect(screen.getByText('seule')).toBeTruthy()
  })
})
