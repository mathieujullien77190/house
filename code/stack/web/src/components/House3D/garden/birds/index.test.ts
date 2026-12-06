import * as THREE from 'three'
import { QUALITY } from '@/components/House3D/constants'
import { buildScene } from '@/components/House3D/helpers'
import { stubCanvasContext } from '@/test/canvas'
import { FLOCK } from './constants'
import { createFlock } from './index'
import { placesOf } from './places'

describe('createFlock : les oiseaux du jardin de la maison', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  it('le jardin a tout ce qu’il leur faut : les six oiseaux et le renard, dans un groupe du jardin jamais fondu', () => {
    const { root } = buildScene(QUALITY.desktop)
    const places = placesOf(root)
    expect(places.roof).not.toBeNull()
    expect(places.feeder).not.toBeNull()
    expect(places.perches.some((perch) => perch.wire)).toBe(true)
    const flock = createFlock(root, 12)
    expect(flock.birds.map((bird) => bird.kind)).toEqual(FLOCK)
    expect(flock.group.name).toBe('garden')
    expect(flock.group.userData.birds).toBe(true)
    expect(flock.group.children).toEqual(flock.birds.map((bird) => bird.group))
    const before = flock.birds.map((bird) => bird.position.clone())
    for (let step = 0; step < 400; step += 1) flock.update(0.25)
    expect(flock.birds.some((bird, index) => bird.position.distanceTo(before[index]) > 0.1)).toBe(true)
    flock.show(false)
    expect(flock.group.visible).toBe(false)
    flock.show(true)
    expect(flock.group.visible).toBe(true)
  })

  it('un jardin vide : personne (la graine est tirée au hasard si on ne la donne pas)', () => {
    expect(createFlock(new THREE.Group()).birds).toEqual([])
  })

  it('le pic épeiche, prêt mais absent de la volée, y vivrait sur les troncs', () => {
    const { root } = buildScene(QUALITY.desktop)
    FLOCK.push('woodpecker')
    try {
      expect(createFlock(root, 3).birds.at(-1)?.kind).toBe('woodpecker')
      expect(createFlock(new THREE.Group(), 3).birds).toEqual([])
    } finally {
      FLOCK.pop()
    }
  })
})
