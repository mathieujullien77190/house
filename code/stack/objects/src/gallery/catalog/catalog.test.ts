import { stubCanvasContext } from '@/test/canvas'
import { boxOf } from '@/gallery/scene/measure'
import { CATALOG } from './catalog'
import { color, hexOf, valuesOf } from './params'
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

  it('chaque espèce d’oiseau a ses animations ; une animation qu’elle n’a pas reprend le repos', () => {
    const bird = CATALOG.find((item) => item.id === 'bird')!
    const goldfinch = valuesOf(bird, { species: 'goldfinch', clip: 'sing' })
    expect(goldfinch.clip).toBe('sing')
    expect(valuesOf(bird, { species: 'sparrow', clip: 'sing' }).clip).toBe('idle')
  })

  it('les couleurs passent du nombre au texte et retour', () => {
    const param = color('c', 'C', 0x00ff10)
    expect(param.value).toBe('#00ff10')
    expect(hexOf({ c: param.value }, 'c')).toBe(0x00ff10)
  })
})
