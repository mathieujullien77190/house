import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { buildEnergyTree } from '@/lib/energyTree'
import type { AcEnergy, CameraEnergy, EnergyNode, LampEnergy, MachineEnergy, RackEnergy } from '@/types'
import EnergyTable from '@/components/EnergyTable'
import { MISSING_TEXT } from './constants'
import { periodOf, rowOf, visibleRows, yearText } from './helpers'

const cameras: CameraEnergy = {
  since: '2026-11-08T12:00:00.000Z',
  cameras: [
    { camera: 'a', kwh: 0.1, cost: 0.02, watts: 5, on: true, onSeconds: 7500, onSince: '2026-11-30T09:00:00.000Z' },
    { camera: 'b', kwh: 0.2, cost: 0.03, watts: null, on: null, onSeconds: null, onSince: null },
  ],
  total: { kwh: 0.3, cost: 0.05 },
}
const lamps: LampEnergy = { since: null, lamps: [{ lamp: 'Spot', kwh: 0.5, cost: 0.07, watts: 4.25, on: false, onSeconds: 0, onSince: null }], total: { kwh: 0.5, cost: 0.07 } }
const machine: MachineEnergy = { since: null, kwh: 1, cost: 0.15, watts: 10, on: true, onSeconds: 45, onSince: null }
const ac: AcEnergy = { since: null, units: [{ unit: 'chambre-matou', name: 'Chambre Matou', kwh: 2, cost: 0.4, watts: 800, on: true, onSeconds: 3600, onSince: null }], total: { kwh: 2, cost: 0.4 } }
const rack: RackEnergy = { since: '2026-12-07T12:00:00.000Z', kwh: 3, cost: 0.6, watts: 60, on: true, onSeconds: 900, onSince: '2026-12-07T12:00:00.000Z', inside: { kwh: 1, cost: 0.2 } }

const tree = buildEnergyTree(cameras, lamps, machine, null, ac, rack) as EnergyNode
const period = { rack: { kwh: 1.2, cost: 0.24 }, machine: { kwh: 0.3, cost: 0.06 }, cameras: { kwh: 0.4, cost: 0.08 }, ac: { kwh: 10, cost: 2 } }
const find = (id: string, node: EnergyNode = tree): EnergyNode | null => (node.id === id ? node : node.children.reduce<EnergyNode | null>((found, child) => found ?? find(id, child), null))
const node = (id: string) => find(id) as EnergyNode

describe('periodOf', () => {
  it('une source : sa période ; le reste de la baie : la baie moins ce qu’elle contient, jamais sous zéro', () => {
    expect(periodOf(node('ac'), period)).toEqual({ kwh: 10, cost: 2 })
    const rest = periodOf(node('rack-rest'), period)
    expect(rest?.kwh).toBeCloseTo(0.5)
    expect(rest?.cost).toBeCloseTo(0.1)
    expect(periodOf(node('rack-rest'), { rack: { kwh: 0.1, cost: 0.01 }, machine: period.machine })).toEqual({ kwh: 0, cost: 0 })
    expect(periodOf(node('rack-rest'), {})).toBeNull()
  })

  it('un groupe sans source : la somme de ses sous-lignes connues ; rien de connu : null', () => {
    expect(periodOf(tree, period)).toEqual({ kwh: 11.2, cost: 2.24 })
    expect(periodOf(node('lamps'), period)).toBeNull()
    expect(periodOf(node('camera:a'), period)).toBeNull()
  })
})

describe('rowOf et visibleRows', () => {
  it('une ligne : puissance, période, total depuis le début, temps allumé et depuis quand', () => {
    expect(rowOf(node('machine'), 2, false, period)).toEqual({
      id: 'machine',
      label: 'Mini PC (processeur seul)',
      depth: 2,
      expandable: false,
      open: false,
      watts: '10,0 W',
      period: '0,30 kWh · 0,06 €',
      total: '1,00 kWh · 0,15 €',
      year: '—',
      on: '45 s',
      onTitle: undefined,
    })
    const camera = rowOf(node('camera:a'), 2, false, period)
    expect(camera).toMatchObject({ period: '—', on: '2 h 05' })
    expect(camera.onTitle).toBe(`suivi depuis le ${new Date('2026-11-30T09:00:00.000Z').toLocaleString('fr-FR')}`)
    expect(rowOf(node('camera:b'), 2, false, period)).toMatchObject({ watts: '— W', on: '—' })
  })

  it('un groupe : « n / m » allumés ; les pompes à chaleur : le coût estimé en plus', () => {
    expect(rowOf(node('cameras'), 1, true, period)).toMatchObject({ expandable: true, open: true, on: '1 / 1', watts: '5,0 W' })
    expect(rowOf(node('ac'), 0, false, period).total).toBe('2,00 kWh · 0,40 € (0,31 € estimé)')
  })

  it('par an : la baie et les caméras seulement, à la puissance du moment et au prix moyen d’une journée', () => {
    // 60 W toute l'année : 525,6 kWh à 0,1958 € en moyenne.
    expect(rowOf(node('rack'), 0, false, period).year).toBe('≈ 103 €')
    expect(yearText(node('cameras'))).toBe('≈ 9 €')
    expect(yearText(node('ac'))).toBe('—')
    expect(yearText(node('camera:a'))).toBe('—')
    expect(yearText({ ...node('rack'), watts: null })).toBe('—')
  })

  it('les lignes visibles : les catégories, et sous chaque ligne dépliée ses sous-lignes', () => {
    expect(visibleRows(tree.children, [], period).map((row) => row.id)).toEqual(['rack', 'lamps', 'ac'])
    const rows = visibleRows(tree.children, ['rack', 'cameras'], period)
    expect(rows.map((row) => [row.id, row.depth])).toEqual([
      ['rack', 0],
      ['machine', 1],
      ['cameras', 1],
      ['camera:a', 2],
      ['camera:b', 2],
      ['rack-rest', 1],
      ['lamps', 0],
      ['ac', 0],
    ])
  })
})

describe('EnergyTable', () => {
  it('sans arbre : la phrase qui le dit', () => {
    render(<EnergyTable tree={null} period={{}} periodLabel="Sur 7 jours" />)
    expect(screen.getByText(MISSING_TEXT)).toBeTruthy()
  })

  it('une ligne par catégorie et le total ; un clic sur une catégorie montre ses sous-lignes, un second les cache', () => {
    render(<EnergyTable tree={tree} period={period} periodLabel="Sur 7 jours" />)
    expect(screen.getByText('Consommation par appareil')).toBeTruthy()
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Appareil', 'En ce moment', 'Sur 7 jours', 'Depuis le début', 'Par an (estimé)', 'Allumé'])
    expect(screen.getByText('≈ 103 €').closest('tr')?.textContent).toContain('Baie réseau')
    expect(screen.getByText('Total').closest('tr')?.textContent).toContain('11,20 kWh · 2,24 €')
    expect(screen.queryByText('Caméras')).toBeNull()
    const toggle = screen.getByRole('button', { name: /Baie réseau \(mesurée\)/ })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(toggle.textContent).toContain('▸')
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(toggle.textContent).toContain('▾')
    expect(screen.getByText('Mini PC (processeur seul)')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Caméras/ }))
    expect(screen.getByText('a').closest('td')?.querySelector('div')?.className).toBe('pl-10')
    expect(screen.getByTitle(`suivi depuis le ${new Date('2026-11-30T09:00:00.000Z').toLocaleString('fr-FR')}`).textContent).toBe('2 h 05')
    // Une ligne sans sous-ligne ne se déplie pas.
    fireEvent.click(screen.getByText('Pompes à chaleur'))
    expect(screen.queryByRole('button', { name: /Pompes à chaleur/ })).toBeNull()
    fireEvent.click(toggle)
    expect(screen.queryByText('Mini PC (processeur seul)')).toBeNull()
  })
})
