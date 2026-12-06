import * as THREE from 'three'
import { limbsOf } from '@/components/House3D/garden/branches'
import type { PerchMark, RoofMark } from '@/components/House3D/garden/perches'
import { kindOf } from '@/components/House3D/merge'
import { PERCH, TRUNK } from './constants'
import type { Feeder, Perch, Places, Trunk } from './types'

/** Le rayon d'un perchoir à `u` (0 à 1 le long). */
export const girth = (perch: Perch, u: number): number => THREE.MathUtils.lerp(perch.ra, perch.rb, u)

/** Le dessus d'un perchoir à `u`. */
export const perchAt = (perch: Perch, u: number): THREE.Vector3 =>
  perch.a
    .clone()
    .lerp(perch.b, u)
    .add(new THREE.Vector3(0, girth(perch, u) * perch.slope, 0))

/** Le bois des arbres de `root` (les groupes de genre `tree` où du bois a poussé) : chaque tronçon, ses bouts dans le repère de `root` et ses rayons. */
const treeLimbs = (root: THREE.Object3D, toRoot: THREE.Matrix4): { from: THREE.Vector3; to: THREE.Vector3; thick: number; thin: number }[] => {
  const found: { from: THREE.Vector3; to: THREE.Vector3; thick: number; thin: number }[] = []
  root.traverse((object) => {
    const limbs = limbsOf(object)
    if (limbs.length === 0 || kindOf(object) !== 'tree') return
    const matrix = toRoot.clone().multiply(object.matrixWorld)
    const size = matrix.getMaxScaleOnAxis()
    for (const limb of limbs)
      found.push({ from: limb.from.clone().applyMatrix4(matrix), to: limb.to.clone().applyMatrix4(matrix), thick: limb.thick * size, thin: limb.thin * size })
  })
  return found
}

/**
 * Les lieux où vivent les oiseaux dans `root`, dans son repère :
 * - les perchoirs : les branches presque à plat des arbres, et les endroits marqués (`userData.birdPerch` : le fil électrique, la pergola,
 *   la table blanche, les poubelles, les jardinières), pris tels quels ;
 * - les troncs : les tronçons de bois épais et presque debout, le pied d'abord ;
 * - la mangeoire (l'objet marqué `userData.feederTray`), null sans mangeoire.
 */
export const placesOf = (root: THREE.Object3D): Places => {
  root.updateMatrixWorld(true)
  const toRoot = root.matrixWorld.clone().invert()
  const perches: Perch[] = []
  const trunks: Trunk[] = []
  let feeder: Feeder | null = null
  let roof: RoofMark | null = null
  const perch = (a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, extra: Pick<Perch, 'marked' | 'wire' | 'tag'>): void => {
    const flat = Math.hypot(b.x - a.x, b.z - a.z)
    perches.push({ a, b, ra, rb, heading: Math.atan2(b.x - a.x, b.z - a.z), slope: a.distanceTo(b) / flat, ...extra })
  }
  root.traverse((object) => {
    const matrix = toRoot.clone().multiply(object.matrixWorld)
    const mark = object.userData.birdPerch as PerchMark | undefined
    if (mark)
      perch(new THREE.Vector3(...mark.from).applyMatrix4(matrix), new THREE.Vector3(...mark.to).applyMatrix4(matrix), mark.radius, mark.radius, {
        marked: true,
        wire: mark.wire,
        tag: mark.tag,
      })
    const top = object.userData.foxRoof as RoofMark | undefined
    if (top) {
      // (Le jardin n'est que décalé : chaque cote garde son axe.)
      const x = (value: number): number => new THREE.Vector3(value, 0, 0).applyMatrix4(matrix).x
      const y = (value: number): number => new THREE.Vector3(0, value, 0).applyMatrix4(matrix).y
      const z = (value: number): number => new THREE.Vector3(0, 0, value).applyMatrix4(matrix).z
      roof = { x: [x(top.x[0]), x(top.x[1])], z: [z(top.z[0]), z(top.z[1]), z(top.z[2])], y: [y(top.y[0]), y(top.y[1]), y(top.y[2])] }
    }
    const tray = object.userData.feederTray as Omit<Feeder, 'matrix'> | undefined
    if (tray) feeder = { ...tray, matrix }
  })
  for (const { from, to, thick, thin } of treeLimbs(root, toRoot)) {
    const long = from.distanceTo(to)
    const flat = Math.hypot(to.x - from.x, to.z - from.z)
    const radius = (thick + thin) / 2
    if (flat >= PERCH.flat && long / flat <= PERCH.slope && radius >= PERCH.thin) perch(from, to, thick, thin, { marked: false, wire: false, tag: null })
    if (long >= TRUNK.long && flat / long <= TRUNK.lean && radius >= TRUNK.thick)
      trunks.push(from.y <= to.y ? { a: from, b: to, ra: thick, rb: thin } : { a: to, b: from, ra: thin, rb: thick })
  }
  return { perches, trunks, roof, feeder }
}
