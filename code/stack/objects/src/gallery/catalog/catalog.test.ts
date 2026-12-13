import type * as THREE from 'three'
import { stubCanvasContext } from '@/test/canvas'
import { boxOf } from '@/gallery/scene/measure'
import { CATALOG } from './catalog'
import { color, hexOf, valuesOf } from './params'
import { picture } from './pictures'
import type { Entry, Param, Value, Values } from './types'

/** Les autres valeurs qu'un réglage peut prendre. */
const others = (param: Param): Value[] => {
  if (param.kind === 'range') return [param.min, param.max]
  if (param.kind === 'toggle') return [!param.value]
  if (param.kind === 'color') return ['#123456']
  return param.options.map((option) => option.value)
}

const check = (entry: Entry, values: Values): void => {
  const built = entry.build(values)
  expect(boxOf(built.object).isEmpty()).toBe(false)
  built.play?.(0.7)
}

beforeEach(() => {
  stubCanvasContext(null)
})

describe('le catalogue', () => {
  it('des identifiants uniques', () => {
    expect(new Set(CATALOG.map((item) => item.id)).size).toBe(CATALOG.length)
  })

  it.each(CATALOG.map((item) => [item.id, item] as const))('%s : se construit avec ses valeurs de départ et avec chaque réglage', (_, entry) => {
    const start = valuesOf(entry)
    check(entry, start)
    for (const param of entry.params(start)) for (const value of others(param)) check(entry, valuesOf(entry, { ...start, [param.key]: value }))
  })

  it('une fiche par animal, les animaux d’abord ; une animation qu’une espèce n’a pas reprend le repos', () => {
    expect(CATALOG.slice(0, 6).map((item) => item.id)).toEqual(['sparrow', 'greatTit', 'crestedTit', 'goldfinch', 'pigeon', 'fox'])
    const [sparrow, , , goldfinch] = CATALOG
    expect(valuesOf(goldfinch, { clip: 'sing' }).clip).toBe('sing')
    expect(valuesOf(sparrow, { clip: 'sing' }).clip).toBe('idle')
  })

  it('un choix inconnu reprend les réglages du premier ; un tableau sans cadre n’a pas de couleur de cadre', () => {
    const find = (id: string) => CATALOG.find((item) => item.id === id)!
    expect(find('bed-double').params({}).map((param) => param.value)).toEqual(['slatted', '#6b2434'])
    expect(find('picture').params({}).map((param) => param.key)).toEqual(['image', 'color'])
    expect(find('picture').params({ image: 'sea' }).map((param) => param.key)).toEqual(['image'])
  })

  it('la domotique a son rayon ; un puzzle tenu aux coins n’a pas de cadre, et la couleur choisie est celle de ses équerres', () => {
    const domotics = CATALOG.filter((item) => item.category === 'Domotique').map((item) => item.id)
    expect(domotics).toEqual(expect.arrayContaining(['bulb', 'bridge', 'plug', 'camera', 'motion', 'heatpump', 'repeater']))
    const entry = CATALOG.find((item) => item.id === 'picture')!
    const built = entry.build(valuesOf(entry, { image: 'pagoda', color: '#123456' })).object as THREE.Group
    const [face, ...pieces] = built.children as THREE.Mesh[]
    expect(face.geometry.type).toBe('PlaneGeometry')
    expect(pieces).toHaveLength(8)
    for (const piece of pieces) expect((piece.material as THREE.MeshStandardMaterial).color.getHex()).toBe(0x123456)
    // Sans couleur choisie : le bois de la maison.
    const [, corner] = picture('pagoda').children as THREE.Mesh[]
    expect((corner.material as THREE.MeshStandardMaterial).color.getHex()).toBe(0x8a5434)
  })

  it('les couleurs passent du nombre au texte et retour', () => {
    const param = color('c', 'C', 0x00ff10)
    expect(param.value).toBe('#00ff10')
    expect(hexOf({ c: param.value }, 'c')).toBe(0x00ff10)
  })
})
