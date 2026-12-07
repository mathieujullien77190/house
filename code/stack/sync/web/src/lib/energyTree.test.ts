import { describe, expect, it } from 'vitest'
import type { AcEnergy, CameraEnergy, LampEnergy, MachineEnergy } from '@/types'
import { AC_LINKY_RATIO, buildEnergyTree, energyFigures, groupFigures, litText, onSinceTitle, onTimeText, sumNode } from './energyTree'

const cameras: CameraEnergy = {
  since: '2026-11-08T12:00:00.000Z',
  cameras: [
    { camera: 'a', kwh: 0.1, cost: 0.02, watts: 5, on: true, onSeconds: 7500, onSince: '2026-11-30T09:00:00.000Z' },
    { camera: 'b', kwh: 0.2, cost: 0.03, watts: null, on: null, onSeconds: null, onSince: null },
  ],
  total: { kwh: 0.3, cost: 0.05 },
}
const lamps: LampEnergy = {
  since: '2026-11-07T12:00:00.000Z',
  lamps: [{ lamp: 'Spot', kwh: 0.5, cost: 0.07, watts: 4.25, on: false, onSeconds: 0, onSince: '2026-11-30T09:00:00.000Z' }],
  total: { kwh: 0.5, cost: 0.07 },
}
const machine: MachineEnergy = { since: null, kwh: 1, cost: 0.15, watts: 10, on: true, onSeconds: 45, onSince: null }
const heating: MachineEnergy = { since: null, kwh: 2, cost: 0.4, watts: 2000, on: true, onSeconds: 7200, onSince: '2026-11-20T09:00:00.000Z' }

const ac: AcEnergy = {
  since: '2026-12-07T12:00:00.000Z',
  units: [
    { unit: 'chambre-matou', name: 'Chambre Matou', kwh: 2, cost: 0.4, watts: 800, on: false, onSeconds: 0, onSince: '2026-12-07T12:00:00.000Z' },
    { unit: 'salon', name: 'Salon', kwh: 0.1, cost: 0.02, watts: 20, on: true, onSeconds: 3600, onSince: '2026-12-07T12:00:00.000Z' },
  ],
  total: { kwh: 2.1, cost: 0.42 },
}

describe('energyTree', () => {
  it('les pompes à chaleur : une branche, l’unité du groupe extérieur est dite, coût brut et coût estimé ; la racine somme le brut', () => {
    const root = buildEnergyTree(null, null, machine, null, ac)!
    expect(root.children.map((c) => [c.id, c.label])).toEqual([
      ['machine', 'Mini PC (processeur seul)'],
      ['ac', 'Pompes à chaleur'],
    ])
    const group = root.children[1]
    expect(group.children.map((c) => [c.id, c.label])).toEqual([
      ['ac:chambre-matou', 'Chambre Matou + groupe extérieur'],
      ['ac:salon', 'Salon (ventilateur)'],
    ])
    expect(group.children[0].estimatedCost).toBeCloseTo(0.4 * AC_LINKY_RATIO)
    expect(group.estimatedCost).toBeCloseTo(0.42 * AC_LINKY_RATIO)
    expect(energyFigures(group.children[0])).toBe('800,0 W · 2,000 kWh · 0,40 € brut · 0,31 € estimé')
    expect(groupFigures(group)).toBe('820,0 W · 2,100 kWh · 0,42 € brut · 0,32 € estimé · 1 / 2 allumés')
    expect(root.estimatedCost).toBeUndefined()
    expect(root.cost).toBeCloseTo(0.15 + 0.42)
    expect(energyFigures(root)).toBe('830,0 W · 3,100 kWh · 0,57 €')
  })

  it('sumNode : somme des enfants, une puissance inconnue compte pour 0', () => {
    const node = sumNode('x', 'X', buildEnergyTree(cameras, null, null)!.children[0].children)
    expect(node).toMatchObject({ watts: 5, kwh: 0.1 + 0.2, cost: 0.02 + 0.03 })
  })

  it('arbre complet : racine, trois branches, feuilles par appareil', () => {
    const root = buildEnergyTree(cameras, lamps, machine)!
    expect(root.label).toBe('Consommation électrique (estimation)')
    expect(root.children.map((c) => [c.id, c.label])).toEqual([
      ['cameras', 'Caméras'],
      ['lamps', 'Lampes Hue'],
      ['machine', 'Mini PC (processeur seul)'],
    ])
    expect(root.children[0].children.map((c) => c.id)).toEqual(['camera:a', 'camera:b'])
    expect(root.children[1].children.map((c) => c.id)).toEqual(['lamp:Spot'])
    expect(root.children[2].children).toEqual([])
    expect(root.watts).toBeCloseTo(5 + 4.25 + 10)
    expect(root.kwh).toBeCloseTo(0.3 + 0.5 + 1)
    expect(root.cost).toBeCloseTo(0.05 + 0.07 + 0.15)
  })

  it('le chauffage est une feuille de plus, dans le total', () => {
    const root = buildEnergyTree(null, null, machine, heating)!
    expect(root.children.map((c) => [c.id, c.label])).toEqual([
      ['machine', 'Mini PC (processeur seul)'],
      ['heating', 'Chauffage (prise volière)'],
    ])
    expect(root.kwh).toBeCloseTo(3)
    expect(root.cost).toBeCloseTo(0.55)
  })

  it('une source absente n’a pas de branche ; aucune source, pas d’arbre', () => {
    expect(buildEnergyTree(null, lamps, null)!.children.map((c) => c.id)).toEqual(['lamps'])
    expect(buildEnergyTree(null, null, null)).toBeNull()
  })

  it('les trois chiffres : W à une décimale, kWh à trois, euros au centime ; « — » sans puissance connue', () => {
    const root = buildEnergyTree(cameras, lamps, machine)!
    expect(energyFigures(root)).toBe('19,3 W · 1,800 kWh · 0,27 €')
    expect(energyFigures(root.children[0].children[1])).toBe('— W · 0,200 kWh · 0,03 €')
  })

  it('le temps allumé d’un appareil : durée, « allumé — » si jamais relevé, infobulle « depuis le … » si connue', () => {
    const [a, b] = buildEnergyTree(cameras, null, null)!.children[0].children
    expect(onTimeText(a)).toBe('allumé 2 h 05')
    expect(onSinceTitle(a)).toBe('depuis le 30 nov. 2026')
    expect(onTimeText(b)).toBe('allumé —')
    expect(onSinceTitle(b)).toBeUndefined()
    const heatingLeaf = buildEnergyTree(null, null, null, heating)!.children[0]
    expect(onTimeText(heatingLeaf)).toBe('allumé 2 h 00')
    expect(onSinceTitle(heatingLeaf)).toBe('depuis le 20 nov. 2026')
  })

  it('un groupe ne somme pas les durées : il compte les appareils allumés dont l’état est connu', () => {
    const root = buildEnergyTree(cameras, lamps, machine, heating)!
    expect(root.onSeconds).toBeNull()
    expect(root.onSince).toBeNull()
    expect(root.children[0].lit).toEqual({ on: 1, total: 1 })
    expect(root.children[1].lit).toEqual({ on: 0, total: 1 })
    expect(root.lit).toEqual({ on: 3, total: 4 })
    expect(litText(root)).toBe('3 / 4 allumés')
    expect(groupFigures(root.children[1])).toBe('4,3 W · 0,500 kWh · 0,07 € · 0 / 1 allumés')
    const unknown = sumNode('x', 'X', [buildEnergyTree(cameras, null, null)!.children[0].children[1]])
    expect(unknown.lit).toBeNull()
    expect(litText(unknown)).toBe('')
    expect(groupFigures(unknown)).toBe('0,0 W · 0,200 kWh · 0,03 €')
    expect(sumNode('y', 'Y', [unknown, buildEnergyTree(null, lamps, null)!.children[0]]).lit).toEqual({ on: 0, total: 1 })
  })
})
