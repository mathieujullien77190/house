import { describe, expect, it } from 'vitest'
import type { AcEnergy, CameraEnergy, LampEnergy, MachineEnergy, RackEnergy } from '@/types'
import { buildEnergyTree, ESTIMATED_DEVICES_WATTS, sumNode, VMC_WATTS } from './energyTree'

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
    { unit: 'chambre-matou', name: 'Chambre Matou', kwh: 2, cost: 0.4, watts: 800, on: false, onSeconds: 600, onSince: '2026-12-07T12:00:00.000Z' },
    { unit: 'salon', name: 'Salon', kwh: 0.1, cost: 0.02, watts: 20, on: true, onSeconds: 3600, onSince: '2026-12-07T13:00:00.000Z' },
    { unit: 'chambre-invite', name: 'Chambre invité', kwh: 0, cost: 0, watts: null, on: null, onSeconds: null, onSince: null },
  ],
  total: { kwh: 2.1, cost: 0.42 },
}
const rack: RackEnergy = { since: '2026-12-07T12:00:00.000Z', kwh: 3, cost: 0.6, watts: 60, on: true, onSeconds: 900, onSince: '2026-12-07T12:00:00.000Z', inside: { kwh: 1, cost: 0.2 } }

describe('energyTree', () => {
  it('les pompes à chaleur : une seule ligne qui somme les unités, la racine somme le brut', () => {
    const root = buildEnergyTree(null, null, machine, null, ac)!
    expect(root.children.map((c) => [c.id, c.label])).toEqual([
      ['machine', 'Mini PC (processeur seul)'],
      ['ac', 'Pompes à chaleur'],
      ['vmc', 'VMC (estimée, non mesurée)'],
      ['google-home', 'Google Home (estimé, non mesuré)'],
    ])
    const line = root.children[1]
    expect(line.children).toEqual([])
    expect(line.watts).toBe(820)
    expect(line.kwh).toBeCloseTo(2.1)
    expect(line.cost).toBeCloseTo(0.42)
    // Allumée dès qu'une unité l'est ; le temps allumé est celui de l'unité restée le plus longtemps en marche.
    expect(line.on).toBe(true)
    expect(line.onSeconds).toBe(3600)
    expect(line.onSince).toBe('2026-12-07T13:00:00.000Z')
    // L'ordre des unités ne change rien.
    expect(buildEnergyTree(null, null, null, null, { ...ac, units: [...ac.units].reverse() })!.children[0]).toMatchObject({ onSeconds: 3600, onSince: '2026-12-07T13:00:00.000Z' })
    expect(root.cost).toBeCloseTo(0.15 + 0.42)
  })

  it('des pompes à chaleur sans rien de connu : puissance, état et temps allumé inconnus', () => {
    const unknown: AcEnergy = { since: null, units: [{ unit: 'salon', name: 'Salon', kwh: 0, cost: 0, watts: null, on: null, onSeconds: null, onSince: null }], total: { kwh: 0, cost: 0 } }
    const line = buildEnergyTree(null, null, null, null, unknown)!.children[0]
    expect(line).toMatchObject({ watts: null, on: null, onSeconds: null, onSince: null, kwh: 0, cost: 0 })
    const off: AcEnergy = { since: null, units: [{ unit: 'salon', name: 'Salon', kwh: 0, cost: 0, watts: 0, on: false, onSeconds: 0, onSince: null }], total: { kwh: 0, cost: 0 } }
    expect(buildEnergyTree(null, null, null, null, off)!.children[0]).toMatchObject({ watts: 0, on: false, onSeconds: 0, onSince: null })
  })

  it('sumNode : somme des enfants, une puissance inconnue compte pour 0', () => {
    const node = sumNode('x', 'X', buildEnergyTree(cameras, null, null)!.children[0].children)
    expect(node).toMatchObject({ watts: 5, kwh: 0.1 + 0.2, cost: 0.02 + 0.03 })
  })

  it('sans baie mesurée : racine, caméras, mini PC, lampes, feuilles par appareil', () => {
    const root = buildEnergyTree(cameras, lamps, machine, null, null, null, null, null, null, null, Date.parse(lamps.since!))!
    expect(root.label).toBe('Consommation électrique (estimation)')
    expect(root.children.map((c) => [c.id, c.label])).toEqual([
      ['cameras', 'Caméras'],
      ['machine', 'Mini PC (processeur seul)'],
      ['lamps', 'Lampes Hue'],
      ['vmc', 'VMC (estimée, non mesurée)'],
      ['google-home', 'Google Home (estimé, non mesuré)'],
    ])
    expect(root.children[0].children.map((c) => c.id)).toEqual(['camera:a', 'camera:b'])
    expect(root.children[1].children).toEqual([])
    expect(root.children[2].children.map((c) => c.id)).toEqual(['lamp:Spot'])
    expect(root.watts).toBeCloseTo(5 + 4.25 + 10 + VMC_WATTS + ESTIMATED_DEVICES_WATTS)
    expect(root.kwh).toBeCloseTo(0.3 + 0.5 + 1)
    expect(root.cost).toBeCloseTo(0.05 + 0.07 + 0.15)
    // Une baie jamais mesurée (`since` nul) ne fait pas de branche.
    expect(buildEnergyTree(cameras, lamps, machine, null, null, { ...rack, since: null })!.children.map((c) => c.id)).toEqual(['cameras', 'machine', 'lamps', 'vmc', 'google-home'])
  })

  it('la baie mesurée contient le mini PC, les caméras et le reste (la mesure moins eux, jamais sous zéro)', () => {
    const root = buildEnergyTree(cameras, lamps, machine, heating, ac, rack)!
    expect(root.children.map((c) => c.id)).toEqual(['rack', 'lamps', 'heating', 'ac', 'vmc', 'google-home'])
    const branch = root.children[0]
    expect(branch.label).toBe('Baie réseau (mesurée)')
    expect(branch.children.map((c) => c.id)).toEqual(['machine', 'cameras', 'rack-rest'])
    const rest = branch.children[2]
    expect(rest.label).toBe('Reste (switchs, box, pont Hue, reste du mini PC)')
    expect(rest.watts).toBeCloseTo(60 - 10 - 5)
    expect(rest.kwh).toBeCloseTo(2)
    expect(rest.cost).toBeCloseTo(0.4)
    expect(rest).toMatchObject({ on: true, onSeconds: 900, onSince: '2026-12-07T12:00:00.000Z' })
    // La branche somme ses enfants : la puissance retombe sur la mesure de la prise.
    expect(branch.watts).toBeCloseTo(60)
  })

  it('la baie seule, sans puissance lue ni détail de son contenu : le reste vaut la baie ; un contenu plus gros que la mesure le ramène à zéro', () => {
    const alone = buildEnergyTree(null, null, null, null, null, { ...rack, watts: null, inside: undefined })!
    expect(alone.children[0].children.map((c) => c.id)).toEqual(['rack-rest'])
    expect(alone.children[0].children[0]).toMatchObject({ watts: null, kwh: 3, cost: 0.6 })
    const small = buildEnergyTree(cameras, null, machine, null, null, { ...rack, watts: 8, inside: { kwh: 9, cost: 9 } })!
    expect(small.children[0].children[2]).toMatchObject({ watts: 0, kwh: 0, cost: 0 })
    // Un mini PC sans puissance lue compte pour 0 dans ce que la baie contient.
    const blind = buildEnergyTree(cameras, null, { ...machine, watts: null }, null, null, rack)!
    expect(blind.children[0].children[2].watts).toBeCloseTo(60 - 5)
  })

  it('le frigo mesuré est une feuille hors de la baie ; jamais mesuré, pas de ligne', () => {
    const fridge: MachineEnergy = { ...machine, since: '2026-12-08T10:00:00.000Z' }
    const root = buildEnergyTree(null, null, null, null, null, rack, fridge)!
    expect(root.children.map((c) => c.id)).toEqual(['rack', 'fridge', 'vmc', 'google-home'])
    expect(root.children[1].label).toBe('Frigo (mesuré)')
    expect(root.watts).toBeCloseTo(rack.watts! + fridge.watts! + VMC_WATTS + ESTIMATED_DEVICES_WATTS)
    expect(buildEnergyTree(null, null, machine, null, null, null, { ...fridge, since: null })!.children.map((c) => c.id)).toEqual(['machine', 'vmc', 'google-home'])
  })

  it('le chauffage est une feuille de plus, dans le total', () => {
    const root = buildEnergyTree(null, null, machine, heating)!
    expect(root.children.map((c) => [c.id, c.label])).toEqual([
      ['machine', 'Mini PC (processeur seul)'],
      ['heating', 'Chauffage (prise volière)'],
      ['vmc', 'VMC (estimée, non mesurée)'],
      ['google-home', 'Google Home (estimé, non mesuré)'],
    ])
    expect(root.kwh).toBeCloseTo(3)
    expect(root.cost).toBeCloseTo(0.55)
  })

  it('une source absente n’a pas de branche ; aucune source, pas d’arbre', () => {
    expect(buildEnergyTree(null, lamps, null)!.children.map((c) => c.id)).toEqual(['lamps', 'vmc', 'google-home'])
    expect(buildEnergyTree(null, null, null)).toBeNull()
  })

  it('un groupe ne somme pas les durées : il compte les appareils allumés dont l’état est connu', () => {
    const root = buildEnergyTree(cameras, lamps, machine, heating)!
    expect(root.onSeconds).toBeNull()
    expect(root.onSince).toBeNull()
    expect(root.children[0].lit).toEqual({ on: 1, total: 1 })
    expect(root.children[2].lit).toEqual({ on: 0, total: 1 })
    expect(root.lit).toEqual({ on: 3, total: 4 })
    const unknown = sumNode('x', 'X', [buildEnergyTree(cameras, null, null)!.children[0].children[1]])
    expect(unknown.lit).toBeNull()
    expect(sumNode('y', 'Y', [unknown, buildEnergyTree(null, lamps, null)!.children[0]]).lit).toEqual({ on: 0, total: 1 })
  })
})

describe('energyTree : bureau, machine à laver, VMC estimée', () => {
  const desk: MachineEnergy = { since: '2026-12-09T00:00:00.000Z', kwh: 1.5, cost: 0.2, watts: 80, on: true, onSeconds: 60, onSince: null }
  const washer: MachineEnergy = { since: '2026-12-10T00:00:00.000Z', kwh: 0.1, cost: 0.02, watts: 1, on: true, onSeconds: 60, onSince: null }

  it('le bureau et la machine à laver sont des feuilles de plus, avec leur début de suivi', () => {
    const root = buildEnergyTree(null, null, machine, null, null, null, null, desk, washer, null, Date.parse('2026-12-11T00:00:00.000Z'))!
    expect(root.children.map((c) => [c.id, c.label])).toEqual([
      ['machine', 'Mini PC (processeur seul)'],
      ['desk', 'Bureau (PC fixe, écrans, ESP32 ; mesuré)'],
      ['washer', 'Machine à laver (mesurée)'],
      ['vmc', 'VMC (estimée, non mesurée)'],
      ['google-home', 'Google Home (estimé, non mesuré)'],
    ])
    expect(root.children[1]).toMatchObject({ watts: 80, kwh: 1.5, since: '2026-12-09T00:00:00.000Z' })
    expect(root.children[2]).toMatchObject({ watts: 1, since: '2026-12-10T00:00:00.000Z' })
  })

  it('la box TV et la télé : une feuille de plus, estimée d’après l’allumage ; les appareils estimés comptent depuis le plus ancien suivi', () => {
    const tv: MachineEnergy = { since: '2026-12-10T00:00:00.000Z', kwh: 0.3, cost: 0.04, watts: 93, on: true, onSeconds: 60, onSince: null }
    const now = Date.parse('2026-12-11T00:00:00.000Z')
    const root = buildEnergyTree(null, null, machine, null, null, null, null, null, null, tv, now)!
    expect(root.children.map((c) => c.id)).toEqual(['machine', 'tv', 'vmc', 'google-home'])
    expect(root.children[1]).toMatchObject({ label: 'Box TV + télé (estimées d’après l’allumage de la box)', watts: 93, kwh: 0.3 })
    expect(root.children[3]).toMatchObject({ watts: 2, on: null })
  })

  it('la VMC : sa puissance de fiche, comptée depuis le plus ancien suivi connu ; rien avant', () => {
    const now = Date.parse('2026-12-11T00:00:00.000Z')
    const vmc = buildEnergyTree(null, lamps, null, null, null, null, null, desk, washer, null, now)!.children.find((c) => c.id === 'vmc')!
    // Le plus ancien début : les lampes (7 novembre 12 h), soit 33,5 jours.
    const hours = (now - Date.parse(lamps.since!)) / 3_600_000
    expect(vmc.watts).toBe(VMC_WATTS)
    expect(vmc.kwh).toBeCloseTo((VMC_WATTS / 1000) * hours)
    expect(vmc.cost).toBeGreaterThan(0)
    expect(vmc).toMatchObject({ on: null, onSeconds: null, onSince: null })
    // Aucun début connu : pas d'énergie ; un « now » antérieur ne donne jamais d'énergie négative.
    expect(buildEnergyTree(null, null, machine, null, null, null, null, null, null, null, now)!.children.find((c) => c.id === 'vmc')).toMatchObject({ kwh: 0, cost: 0 })
    expect(buildEnergyTree(null, lamps, null, null, null, null, null, null, null, null, 0)!.children.find((c) => c.id === 'vmc')!.kwh).toBe(0)
    // La date par défaut est l'instant présent.
    expect(buildEnergyTree(null, lamps, null)!.children.find((c) => c.id === 'vmc')!.kwh).toBeGreaterThan(0)
  })

  it('les lampes et les pompes à chaleur portent leur début de suivi', () => {
    const root = buildEnergyTree(null, lamps, null, null, ac)!
    expect(root.children[0]).toMatchObject({ id: 'lamps', since: lamps.since })
    expect(root.children[0].children[0].since).toBe(lamps.since)
    expect(root.children[1]).toMatchObject({ id: 'ac', since: ac.since })
  })
})
