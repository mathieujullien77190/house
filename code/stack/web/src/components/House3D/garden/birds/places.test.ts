import * as THREE from 'three'
import { woodOf } from '@/components/House3D/garden/branches'
import { markPerch, markRoof } from '@/components/House3D/garden/perches'
import { alongPerch } from '@/test/birds'
import { girth, perchAt, placesOf } from './places'

const tree = (name: string, limbs: [number[], number[], number, number][]): THREE.Group => {
  const group = new THREE.Group()
  group.name = name
  const wood = woodOf(new THREE.MeshStandardMaterial())
  for (const [from, to, thick, thin] of limbs) wood.limb(new THREE.Vector3(...from), new THREE.Vector3(...to), thick, thin)
  wood.grow(group)
  return group
}

describe('un perchoir', () => {
  it('son rayon va d’un bout à l’autre ; son dessus est à un rayon au-dessus, plus s’il penche', () => {
    const perch = alongPerch({ ra: 0.04, rb: 0.02, slope: 1.5 })
    expect(girth(perch, 0.5)).toBeCloseTo(0.03)
    expect(perchAt(perch, 0.5).toArray()).toEqual([0.5, expect.closeTo(1.045), 0])
  })
})

describe('placesOf', () => {
  it('un jardin vide : rien', () => {
    expect(placesOf(new THREE.Group())).toEqual({ perches: [], trunks: [], roof: null, feeder: null })
  })

  it('les branches presque à plat des arbres font des perchoirs, les gros tronçons debout des troncs (le pied d’abord)', () => {
    const root = new THREE.Group()
    const oak = tree('tree', [
      // Une branche à plat, une trop courte, une trop raide, une trop fine.
      [[0, 1, 0], [1, 1.2, 0], 0.03, 0.02],
      [[0, 1, 0], [0.05, 1, 0], 0.03, 0.02],
      [[0, 1, 0], [0.3, 2, 0], 0.02, 0.015],
      [[0, 1, 0], [1, 1, 0], 0.004, 0.003],
      // Deux troncs, l'un tracé du bas, l'autre du haut ; un trop fin.
      [[2, 0, 0], [2, 1, 0], 0.12, 0.08],
      [[3, 1, 0], [3, 0, 0], 0.07, 0.11],
      [[4, 0, 0], [4, 1, 0], 0.02, 0.01],
    ])
    oak.position.x = 10
    oak.scale.setScalar(2)
    // Le bois d'un massif qui n'est pas un arbre ne compte pas.
    root.add(oak, tree('plant', [[[0, 1, 0], [1, 1, 0], 0.05, 0.05]]))
    const { perches, trunks } = placesOf(root)
    expect(perches).toHaveLength(1)
    expect(perches[0]).toMatchObject({ ra: 0.06, rb: 0.04, marked: false, wire: false, tag: null })
    expect(perches[0].a.toArray()).toEqual([10, 2, 0])
    expect(perches[0].heading).toBeCloseTo(Math.PI / 2)
    expect(perches[0].slope).toBeCloseTo(Math.hypot(2, 0.4) / 2)
    expect(trunks.map((trunk) => [trunk.a.y, trunk.b.y, trunk.ra, trunk.rb])).toEqual([
      [0, 2, 0.24, 0.16],
      [0, 2, 0.22, 0.14],
    ])
  })

  it('les endroits marqués, le toit et la mangeoire, dans le repère du jardin donné', () => {
    const root = new THREE.Group()
    root.position.set(100, 0, 0)
    const part = new THREE.Group()
    part.position.set(1, 2, 3)
    root.add(part)
    markPerch(part, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 1), 0.012, true, 'table')
    markRoof(part, { x: [0, 1], z: [0, 1, 2], y: [3, 3, 2] })
    const tray = new THREE.Object3D()
    tray.userData.feederTray = { side: 0.28, rim: 0.02, wall: 0.01, above: 1.3 }
    part.add(tray)
    const { perches, roof, feeder } = placesOf(root)
    expect(perches[0]).toMatchObject({ ra: 0.012, rb: 0.012, marked: true, wire: true, tag: 'table', slope: 1 })
    expect(perches[0].a.toArray()).toEqual([1, 2, 3])
    expect(roof).toEqual({ x: [1, 2], z: [3, 4, 5], y: [5, 5, 4] })
    expect(feeder).toMatchObject({ side: 0.28, above: 1.3 })
    expect(new THREE.Vector3().applyMatrix4(feeder!.matrix).toArray()).toEqual([1, 2, 3])
  })
})
