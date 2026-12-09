import * as THREE from 'three'
import { SPECIES } from '@/components/House3D/garden/birds/constants'
import { garden } from '@/test/birds'
import { createAnimated } from './bird'
import type { AnimatedKind } from './types'

const KINDS: AnimatedKind[] = ['sparrow', 'greatTit', 'crestedTit', 'goldfinch', 'pigeon', 'fox']

describe('createAnimated : un animal dans le jardin', () => {
  it('sans mangeoire, ou sans ce qu’il lui faut : rien', () => {
    expect(createAnimated('sparrow', { ...garden(), feeder: null }, 1)).toBeNull()
    expect(createAnimated('fox', { ...garden(), roof: null }, 1)).toBeNull()
  })

  it.each(KINDS)('%s : à son nom et sa taille, marqué comme oiseau, et il vit', (kind) => {
    const live = createAnimated(kind, garden(), 4)!
    expect(live.kind).toBe(kind)
    const [bird] = live.group.children
    expect(bird.name).toBe(SPECIES[kind].name)
    expect(bird.scale.x).toBeGreaterThan(0)
    bird.traverse((object) => expect(object.userData.bird).toBe(true))
    expect(live.position).toBe(bird.position)
    const start = live.position.clone()
    let far = 0
    for (let step = 0; step < 1200; step += 1) {
      live.update(0.25)
      far = Math.max(far, live.position.distanceTo(start))
    }
    expect(far).toBeGreaterThan(0.05)
    expect(Number.isFinite(live.position.x + live.position.y + live.position.z)).toBe(true)
  })

  it('le renard reste sur le toit de la cage et ne court jamais', () => {
    const live = createAnimated('fox', garden(), 8)!
    const last = live.position.clone()
    let fastest = 0
    const box = new THREE.Box3(last.clone(), last.clone())
    for (let step = 0; step < 6000; step += 1) {
      live.update(0.1)
      fastest = Math.max(fastest, live.position.distanceTo(last) / 0.1)
      box.expandByPoint(live.position)
      last.copy(live.position)
    }
    expect(fastest).toBeLessThan(0.7)
    expect(box.min.x).toBeGreaterThanOrEqual(4.3)
    expect(box.max.x).toBeLessThanOrEqual(7.7)
    expect(box.min.z).toBeGreaterThanOrEqual(-1.7)
    expect(box.max.z).toBeLessThanOrEqual(1.7)
    expect(box.max.y).toBeLessThanOrEqual(2.001)
  })
})
