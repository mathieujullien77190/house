import * as THREE from 'three'
import { indoors } from '@/components/House3D/layers'
import { arcOf, flightShare, flyAt, headingTo, sweepOf, swoopOf, turnTo } from './flight'

vi.mock('@/components/House3D/layers', () => ({ indoors: vi.fn(() => false) }))

beforeEach(() => {
  vi.mocked(indoors).mockImplementation(() => false)
})

describe('les caps', () => {
  it('tourne par le plus court', () => {
    expect(turnTo(0, 1, 0.5)).toBeCloseTo(0.5)
    expect(turnTo(3, -3, 1)).toBeCloseTo(2 * Math.PI - 3)
  })

  it('le modèle regarde vers −x', () => {
    expect(headingTo(-1, 0)).toBeCloseTo(0)
    expect(headingTo(0, 1)).toBeCloseTo(Math.PI / 2)
  })
})

describe('arcOf', () => {
  const from = new THREE.Vector3(0, 1, 0)

  it('une courbe qui monte et s’écarte d’un côté ou de l’autre ; un long vol plane', () => {
    const arc = arcOf(from, new THREE.Vector3(10, 1, 0), () => 0)
    expect(arc.path(0).toArray()).toEqual([0, 1, 0])
    expect(arc.path(1).x).toBeCloseTo(10)
    expect(arc.path(0.5).y).toBeCloseTo(2)
    expect(arc.path(0.5).z).toBeCloseTo(0.8)
    expect(arc).toMatchObject({ glide: true, dir: 1 })
    expect(arc.dur).toBeGreaterThan(3)
    const other = arcOf(from, new THREE.Vector3(1, 1, 0), () => 0.9)
    expect(other).toMatchObject({ glide: false, dir: -1, dur: 0.9 })
    expect(other.path(0.5).z).toBeLessThan(0)
  })

  it('droit au-dessus de son départ, il s’écarte sans direction', () => {
    expect(arcOf(from, new THREE.Vector3(0, 3, 0), () => 0).path(0.5).x).toBe(0)
  })

  it('au-dessus de la maison si elle est sur le chemin', () => {
    vi.mocked(indoors).mockImplementation(() => true)
    expect(arcOf(from, new THREE.Vector3(4, 1, 0), () => 0).path(0.5).y).toBeGreaterThanOrEqual(3.4)
  })
})

describe('flyAt', () => {
  const arc = (to: number) => ({ ...arcOf(new THREE.Vector3(), new THREE.Vector3(to, 0, 0), () => 0), h0: 1, h1: 2 })

  it('part de son cap, suit sa route, prend celui d’arrivée', () => {
    expect(flyAt(arc(2), 0).heading).toBeCloseTo(1)
    expect(Math.cos(flyAt(arc(2), 1).heading)).toBeCloseTo(Math.cos(2))
    expect(flyAt(arc(2), 0.5).at.x).toBeCloseTo(1)
  })
})

/** Les hauteurs le long du chemin, et combien de fois elles changent de sens. */
const profile = (arc: ReturnType<typeof arcOf>) => {
  const heights = Array.from({ length: 401 }, (_, index) => arc.path(index / 400).y)
  const signs = heights.slice(1).map((y, index) => Math.sign(y - heights[index])).filter((sign) => sign !== 0)
  return { heights, turns: signs.filter((sign, index) => index > 0 && sign !== signs[index - 1]).length }
}
const draws = (...values: number[]) => {
  const queue = [...values]
  return () => queue.shift() ?? 0
}

describe('swoopOf : le vol par paliers d’un petit oiseau', () => {
  const high = new THREE.Vector3(0, 3, 0)
  const low = new THREE.Vector3(4, 0, 0)

  it('en descente : un arc de cercle à plat, des paliers où il remonte un peu, et il plane entre deux', () => {
    const arc = swoopOf(high, low, draws(0, 0, 0), 2)
    expect(arc.path(0).distanceTo(high)).toBeCloseTo(0)
    expect(arc.path(1).distanceTo(low)).toBeCloseTo(0)
    // La flèche : 22 % de la distance à plat, du côté tiré.
    expect(arc.path(0.5).z).toBeCloseTo(0.88)
    expect(swoopOf(high, low, draws(0, 0.9, 0), 2).path(0.5).z).toBeCloseTo(-0.88)
    // Deux paliers : deux remontées, donc quatre changements de sens.
    expect(profile(arc).turns).toBe(4)
    expect(arc.gliding!(0.1)).toBeCloseTo(1)
    expect(arc.gliding!(0)).toBe(0)
    expect(arc).toMatchObject({ glide: true, dir: 1 })
  })

  it('sans nombre voulu, deux ou trois paliers au hasard', () => {
    expect(profile(swoopOf(high, low, draws(0, 0, 0))).turns).toBe(4)
    expect(profile(swoopOf(high, low, draws(0.9, 0, 0))).turns).toBe(6)
    expect(profile(swoopOf(high, low, draws(0.9, 0, 0), 1)).turns).toBe(2)
  })

  it('en montée : des paliers où il retombe un peu, et il ne plane jamais', () => {
    const arc = swoopOf(low, high, draws(0, 0, 0), 2)
    expect(arc.path(1).y).toBeCloseTo(3)
    expect(profile(arc).turns).toBe(4)
    expect([0.1, 0.5, 0.9].map(arc.gliding!)).toEqual([0, 0, 0])
    expect(arc.dur).toBeGreaterThanOrEqual(2.65 * 0.65)
  })

  it('droit au-dessus ou à travers la maison : le vol ordinaire', () => {
    expect(swoopOf(high, new THREE.Vector3(0, 0, 0), draws(0, 0, 0)).gliding).toBeUndefined()
    vi.mocked(indoors).mockImplementation(() => true)
    expect(swoopOf(high, low, draws(0, 0, 0)).gliding).toBeUndefined()
  })
})

describe('sweepOf : la descente planée d’un gros oiseau', () => {
  const high = new THREE.Vector3(0, 3, 0)
  const low = new THREE.Vector3(6, 0, 0)

  it('un arc de cercle qui ne remonte jamais : coups d’aile, long plané, coups d’aile', () => {
    const arc = sweepOf(high, low, draws(0, 0))
    expect(arc.path(0).distanceTo(high)).toBeCloseTo(0)
    expect(arc.path(1).distanceTo(low)).toBeCloseTo(0)
    expect(arc.path(0.5).z).toBeCloseTo(1.8)
    expect(sweepOf(high, low, draws(0.9, 0)).path(0.5).z).toBeCloseTo(-1.8)
    expect(profile(arc).turns).toBe(0)
    expect([0.1, 0.5, 0.9].map(arc.gliding!)).toEqual([0, 1, 0])
    expect(arc.dur).toBe(2.6)
    expect(arc).toMatchObject({ glide: true, dir: 1 })
  })

  it('droit au-dessus ou à travers la maison : le vol ordinaire', () => {
    expect(sweepOf(high, new THREE.Vector3(0, 0, 0), draws(0, 0)).gliding).toBeUndefined()
    vi.mocked(indoors).mockImplementation(() => true)
    expect(sweepOf(high, low, draws(0, 0)).gliding).toBeUndefined()
  })
})

describe('flightShare', () => {
  it('part et arrive en douceur', () => {
    expect([flightShare(0), flightShare(1)]).toEqual([0, 1])
    expect(flightShare(0.5)).toBeCloseTo(0.5)
  })
})
