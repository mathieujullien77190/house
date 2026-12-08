import * as THREE from 'three'
import { headingTo } from '@/components/House3D/garden/birds/flight'
import { seeded } from '@/components/House3D/primitives'
import { garden } from '@/test/birds'
import { spotsOf, type Held } from './spots'

const spots = (seed = 2) => spotsOf(garden(), seeded(seed))!

describe('spotsOf', () => {
  it('sans mangeoire, rien (son pied repère le sol)', () => {
    expect(spotsOf({ ...garden(), feeder: null }, seeded(1))).toBeNull()
  })

  it('le sol autour du pied de la mangeoire', () => {
    const { grass } = spots()
    for (let index = 0; index < 200; index += 1) {
      const { at, heading } = grass()
      const far = Math.hypot(at.x, at.z)
      expect(at.y).toBeCloseTo(0)
      expect(far).toBeGreaterThanOrEqual(0.3)
      expect(far).toBeLessThanOrEqual(2.4)
      expect(at.x).toBeLessThanOrEqual(2.2)
      expect(at.z).toBeLessThanOrEqual(2.1)
      expect(heading).toBeLessThan(2 * Math.PI)
    }
  })

  it('un pas au sol dans la direction voulue, une autre s’il sort de la pelouse, aucune s’il n’y en a pas', () => {
    const { step } = spots()
    const straight = step(new THREE.Vector3(1, 0, 0), 0, 0.2)!
    expect(straight.aim).toBe(0)
    expect(straight.to.x).toBeCloseTo(1.2)
    const turned = step(new THREE.Vector3(2.1, 0, 0), 0, 0.5)!
    expect(turned.aim).not.toBe(0)
    expect(turned.to.x).toBeLessThanOrEqual(2.2)
    expect(step(new THREE.Vector3(50, 0, 50), 0, 0.2)).toBeNull()
  })

  it('le fil ; rien quand il n’y en a pas', () => {
    const { wire } = spots()
    for (let index = 0; index < 30; index += 1) {
      // En travers du fil, d'un côté ou de l'autre.
      expect(Math.abs(Math.cos(wire!().heading))).toBeCloseTo(0)
      expect(wire!().at.z).toBeCloseTo(-3)
    }
    const bare = spotsOf({ ...garden(), perches: [] }, seeded(1))!
    expect(bare.wire).toBeNull()
  })

  it('sur le fil, il se pose le dos au jardin', () => {
    const { wire } = spots()
    for (let index = 0; index < 30; index += 1) {
      const { at, heading } = wire!()
      // Le fil est à z = −3, la mangeoire à l'origine : il regarde à l'opposé d'elle.
      expect(Math.cos(heading - headingTo(at.x, at.z))).toBeGreaterThanOrEqual(0)
    }
  })

  it('les oiseaux se tiennent à 50 cm au moins ; chacun tient ses deux dernières places', () => {
    const held: Held = []
    const places = [1, 2, 3].map((seed) => spotsOf(garden(), seeded(seed), held)!.wire!)
    const taken = [places[0]().at, places[1]().at, places[2]().at]
    for (const [index, at] of taken.entries()) for (const other of taken.slice(index + 1)) expect(at.distanceTo(other)).toBeGreaterThanOrEqual(0.5)
    for (let index = 0; index < 5; index += 1) places[0]()
    expect(held.map((mine) => mine.length)).toEqual([2, 1, 1])
  })

  it('sans place libre, il se pose quand même', () => {
    const held: Held = [Array.from({ length: 41 }, (_, index) => new THREE.Vector3(-1 + index * 0.05, 3.02, -3))]
    expect(spotsOf(garden(), seeded(1), held)!.wire!().at.z).toBeCloseTo(-3)
  })

  it('le plateau de la mangeoire, traversé au cap voulu : deux places de part et d’autre de son milieu', () => {
    const { back, front } = spots().tray(0)
    expect(back.y).toBeCloseTo(1.3)
    expect(front.x).toBeLessThan(0)
    expect(back.x).toBeCloseTo(-front.x)
    expect(Math.abs(front.x)).toBeLessThan(0.14)
  })

  it('le toit de la cage : à plat jusqu’à l’arête puis en pente, son tour en retrait des bords ; sans toit, rien', () => {
    const { roof, roofAt } = spots()
    expect(roofAt(-1)).toBe(2)
    expect(roofAt(1)).toBeCloseTo(1.75)
    const corners = roof!().map((corner) => [Number(corner.x.toFixed(2)), Number(corner.z.toFixed(2))])
    expect(corners).toEqual([
      [4.32, -1.68],
      [7.68, -1.68],
      [7.68, 1.68],
      [4.32, 1.68],
    ])
    const open = spotsOf({ ...garden(), roof: null }, seeded(1))!
    expect(open.roof).toBeNull()
    expect(open.roofAt(1)).toBe(0)
  })
})
