import * as THREE from 'three'
import { indoors } from '@/components/House3D/layers'
import { arcOf, flyAt, headingTo, turnTo } from './flight'
import { restPose } from './pose'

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

  it('part de son cap, suit sa route, prend celui d’arrivée ; ailes battantes entre les deux', () => {
    const start = restPose()
    expect(flyAt(arc(2), 0, start).heading).toBeCloseTo(1)
    expect(start.flap).toBe(0)
    expect(Math.cos(flyAt(arc(2), 1, restPose()).heading)).toBeCloseTo(Math.cos(2))
    const middle = restPose()
    flyAt(arc(2), 0.5, middle)
    expect(middle).toMatchObject({ crouch: 0, flap: 1, tuck: 1, glide: 0, bank: 0 })
  })

  it('sur un long vol, il plane en virant', () => {
    const pose = restPose()
    flyAt(arc(10), 0.5, pose)
    expect(pose.glide).toBe(1)
    expect(pose.bank).toBeCloseTo(-0.3)
  })
})
