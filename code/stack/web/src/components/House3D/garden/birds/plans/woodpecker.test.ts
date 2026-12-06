import * as THREE from 'three'
import type { Trunk } from '@/components/House3D/garden/birds/types'
import { garden } from '@/test/birds'
import { woodpeckerPlan } from './woodpecker'

const trunk = (x: number): Trunk => ({ a: new THREE.Vector3(x, 0, 0), b: new THREE.Vector3(x, 2, 0), ra: 0.1, rb: 0.1 })
const planOf = (trunks: Trunk[], seed: number) => woodpeckerPlan({ places: { ...garden(), trunks }, scale: 0.046, seed })

describe('woodpeckerPlan : le pic épeiche (prêt, absent de la volée)', () => {
  it('sans tronc, pas de pic', () => {
    expect(planOf([], 1)).toBeNull()
  })

  it.each([[1], [2]])('il vit sur les troncs (%i) : s’y agrippe, martèle, regarde, dort et vole', (count) => {
    const trunks = Array.from({ length: count }, (_, index) => trunk(index * 4))
    const plan = planOf(trunks, 6)!
    const seen = { knock: 0, head: 0, sleep: 0, flap: 0, crouch: 0 }
    const away: number[] = []
    const heights: number[] = []
    for (let t = 0; t < 1500; t += 0.05) {
      const { at, pose } = plan.at(t)
      for (const key of Object.keys(seen) as (keyof typeof seen)[]) seen[key] = Math.max(seen[key], pose[key])
      if (pose.flap === 0 && pose.cling === 1) {
        away.push(Math.min(...trunks.map((one) => Math.hypot(at.x - one.a.x, at.z))))
        heights.push(at.y)
      }
    }
    expect(Math.min(...away)).toBeCloseTo(0.093)
    expect(Math.max(...away)).toBeCloseTo(0.093)
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(0.39)
    expect(Math.max(...heights)).toBeLessThanOrEqual(1.77)
    expect(Object.values(seen).every((value) => value > 0)).toBe(true)
  })
})
