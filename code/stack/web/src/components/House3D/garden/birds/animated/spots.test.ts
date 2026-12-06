import * as THREE from 'three'
import { seeded } from '@/components/House3D/primitives'
import { garden } from '@/test/birds'
import { spotsOf } from './spots'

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

  it('la barre de pergola la plus proche, dans sa part sans végétation ; le fil, la table, un arbre proche et assez haut ; rien quand il n’y en a pas', () => {
    const { pergola, wire, table, tree } = spots()
    for (let index = 0; index < 30; index += 1) {
      const bar = pergola!()
      expect(bar.at.z).toBeCloseTo(2)
      expect(bar.at.x).toBeGreaterThanOrEqual(-1 + 2 * 0.58)
      expect(bar.at.x).toBeLessThanOrEqual(-1 + 2 * 0.95)
      // En travers de la barre, d'un côté ou de l'autre.
      expect(Math.abs(Math.cos(bar.heading))).toBeCloseTo(0)
      expect(wire!().at.z).toBeCloseTo(-3)
      expect(table!().at.y).toBeCloseTo(0.76)
      expect(tree!().at.y).toBeCloseTo(1.52)
    }
    const bare = spotsOf({ ...garden(), perches: [] }, seeded(1))!
    expect([bare.pergola, bare.wire, bare.table, bare.tree]).toEqual([null, null, null, null])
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
