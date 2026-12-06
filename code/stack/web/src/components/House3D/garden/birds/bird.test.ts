import * as THREE from 'three'
import { stubCanvasContext } from '@/test/canvas'
import { createBird } from './bird'
import { SPECIES } from './constants'
import { poseAt } from './pose'
import type { Plan, Pose } from './types'

describe('createBird : un oiseau du corps commun qui suit son plan', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  const plan = (over: (t: number) => Partial<Pose>): Plan => ({ at: (t) => ({ at: new THREE.Vector3(t, 1, 0), heading: 0.5, pose: { ...poseAt(t), ...over(t) } }) })

  it('à son nom et son échelle, marqué comme oiseau, posé là où le plan le dit', () => {
    const live = createBird('woodpecker', plan(() => ({})))
    const [bird] = live.group.children
    expect(bird.name).toBe(SPECIES.woodpecker.name)
    expect(bird.scale.x).toBeCloseTo(0.046)
    bird.traverse((object) => expect(object.userData.bird).toBe(true))
    const before = live.position.x
    live.update(2)
    expect(live.position.x - before).toBeCloseTo(2)
    expect(bird.rotation.y).toBeCloseTo(0.5)
  })

  it('agrippé à un tronc, il se dresse ; il chante avec ses notes', () => {
    const live = createBird(
      'woodpecker',
      plan((t) => ({ cling: 1, grip: 0.05, sing: t })),
    )
    live.update(1)
    expect(live.group.children[0].rotation.z).toBeCloseTo(-1.2)
    // L'oiseau et ses cinq notes.
    expect(live.group.children).toHaveLength(6)
  })
})
