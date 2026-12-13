import { lib } from './tag'
import * as THREE from 'three'
import { box, standard } from './primitives'

export interface IpeDeckOptions {
  /** Les bords en x, et en z (`far` < `near`) : les lattes courent le long de z. */
  from?: number
  to?: number
  far?: number
  near?: number
  /** Le coin qui avance au-delà de `near`, du bord `from` jusqu'à `nookTo`. */
  nookNear?: number
  nookTo?: number
  /** Le carré laissé libre pour un arbre : son milieu et son demi-côté. */
  hole?: { x: number; z: number; half: number }
  /** La marche devant le bord `far` : jusqu'où elle va en x. */
  stepTo?: number
  /** Le dessus des lattes, et le sol sous la terrasse. */
  top?: number
  ground?: number
  color?: number
}

/**
 * La terrasse en ipé : des lattes de 3 m bout à bout aux joints décalés d'une rangée à l'autre, une planche de rive tout autour jusqu'au sol, sur le dessus une planche
 * de 14 cm coupée en onglet aux angles, un coin qui avance, le carré d'un arbre et une marche. Les valeurs par défaut sont celles de la maison (6,34 × 4 m).
 */
export const ipeDeck = lib(({
  from = 0,
  to = 6.34,
  far = 0,
  near = 4,
  nookNear = near + 1.34,
  nookTo = from + 0.954,
  hole = { x: from + 3.53, z: far + 3.35, half: 0.5 },
  stepTo = from + 1.575,
  top = 0.065,
  ground = -0.2,
  color = 0x9a714f,
}: IpeDeckOptions = {}): THREE.Group => {
  const group = new THREE.Group()
  const slat = { wide: 0.14, gap: 0.01, thick: 0.025 }
  // L'ipé est assez uni : un brun moyen, sans veinage.
  const ipeWood = standard(color, 0.7)
  const count = Math.round((to - from + slat.gap) / (slat.wide + slat.gap))
  // Les lattes sont ajustées pour que la dernière touche le bord.
  slat.wide = (to - from + slat.gap) / count - slat.gap
  const end = from + count * (slat.wide + slat.gap) - slat.gap
  // (La planche de rive, 2,5 cm d'épaisseur, est en dehors des lattes.)
  const edgeNear = near - 0.025
  const nookRows = Math.floor((nookTo - from + slat.gap) / (slat.wide + slat.gap))
  // Chaque rangée : d'un bout à l'autre, ou en deux morceaux de part et d'autre du carré de l'arbre, en lattes de 3 m dont les joints se décalent d'un tiers de latte
  // d'une rangée à la suivante ; 4 mm de jour à chaque joint.
  const board = 3
  const pieces: [number, number, number][] = []
  const lay = (x: number, row: number, start: number, stop: number): void => {
    const shift = (row % 3) * (board / 3)
    const joints: number[] = []
    // (Un joint à moins de 4 mm du début de la rangée est sauté : pas de bout de latte plus court que le jour.)
    for (let joint = near - shift + board; joint > stop; joint -= board) if (joint < start - 0.004) joints.push(joint)
    let first = start
    for (const joint of joints) {
      pieces.push([x, first, joint + 0.002])
      first = joint - 0.002
    }
    pieces.push([x, first, stop])
  }
  for (let index = 0; index < count; index += 1) {
    const x = from + slat.wide / 2 + index * (slat.wide + slat.gap)
    const start = index < nookRows ? nookNear : edgeNear
    if (Math.abs(x - hole.x) < hole.half + slat.wide / 2) {
      lay(x, index, start, hole.z + hole.half)
      lay(x, index, hole.z - hole.half, far)
    } else lay(x, index, start, far)
  }
  const ipe = new THREE.InstancedMesh(new THREE.BoxGeometry(slat.wide, slat.thick, 1), ipeWood, pieces.length)
  const placed = new THREE.Object3D()
  pieces.forEach(([x, start, stop], index) => {
    placed.position.set(x, top - slat.thick / 2, (start + stop) / 2)
    placed.scale.set(1, 1, start - stop)
    placed.updateMatrix()
    ipe.setMatrixAt(index, placed.matrix)
  })
  group.add(ipe)
  // La planche de rive, du sol au dessus des lattes, tout autour : elle suit aussi le coin qui avance.
  const rimTall = top - ground
  const rimY = top - rimTall / 2
  const rim = (fromX: number, toX: number, fromZ: number, toZ: number): void => {
    group.add(
      fromX === toX
        ? box(0.025, rimTall, Math.abs(toZ - fromZ), ipeWood, fromX, rimY, (fromZ + toZ) / 2)
        : box(Math.abs(toX - fromX), rimTall, 0.025, ipeWood, (fromX + toX) / 2, rimY, fromZ),
    )
  }
  rim(from - 0.025, end + 0.025, far - 0.0125, far - 0.0125)
  rim(nookTo, end + 0.025, edgeNear + 0.0125, edgeNear + 0.0125)
  rim(from - 0.025, nookTo + 0.025, nookNear + 0.0125, nookNear + 0.0125)
  rim(from - 0.0125, from - 0.0125, far, nookNear)
  rim(end + 0.0125, end + 0.0125, far, edgeNear)
  rim(nookTo + 0.0125, nookTo + 0.0125, edgeNear, nookNear)
  // Sur le dessus, la planche de tour, 3 mm plus haute que les lattes, dont elle cache les bouts.
  const outline: [number, number][] = [
    [from, far],
    [end, far],
    [end, edgeNear],
    [nookTo, edgeNear],
    [nookTo, nookNear],
    [from, nookNear],
  ]
  const frameWide = 0.14
  // Le bord intérieur : chaque côté décalé vers l'intérieur, et chaque angle là où deux côtés décalés se croisent (la coupe d'onglet).
  const inward = (index: number): [number, number, number, number] => {
    const [[x1, z1], [x2, z2]] = [outline[index], outline[(index + 1) % outline.length]]
    const long = Math.hypot(x2 - x1, z2 - z1)
    const [dx, dz] = [(x2 - x1) / long, (z2 - z1) / long]
    // Le contour tourne dans le sens direct (x puis z croissants) : l'intérieur est à gauche de chaque côté.
    const [nx, nz] = [-dz, dx]
    return [x1 + nx * frameWide, z1 + nz * frameWide, dx, dz]
  }
  const inner = outline.map((_, index) => {
    const [ax, az, adx, adz] = inward((index + outline.length - 1) % outline.length)
    const [bx, bz, bdx, bdz] = inward(index)
    const t = ((bx - ax) * bdz - (bz - az) * bdx) / (adx * bdz - adz * bdx)
    return [ax + adx * t, az + adz * t] as [number, number]
  })
  outline.forEach((corner, index) => {
    const next = (index + 1) % outline.length
    const shape = new THREE.Shape([corner, outline[next], inner[next], inner[index]].map(([x, z]) => new THREE.Vector2(x, z)))
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: slat.thick + 0.003, bevelEnabled: false })
    // Le plan de la forme (x, z) est couché à plat : son épaisseur descend du dessus.
    geometry.rotateX(Math.PI / 2)
    geometry.translate(0, top + 0.003, 0)
    group.add(new THREE.Mesh(geometry, ipeWood))
  })
  // La marche : 30 cm de giron, son dessus à mi-hauteur entre le sol et la terrasse, trois lattes dans le même sens que le bord.
  const step = { tread: 0.3, top: (top + ground) / 2 }
  const middle = (from + stepTo) / 2
  group.add(box(stepTo - from, step.top - ground - slat.thick, step.tread, ipeWood, middle, (step.top - slat.thick + ground) / 2, far - 0.025 - step.tread / 2))
  const stepBoard = (step.tread - 2 * slat.gap) / 3
  for (let line = 0; line < 3; line += 1) group.add(box(stepTo - from, slat.thick, stepBoard, ipeWood, middle, step.top - slat.thick / 2, far - 0.025 - stepBoard / 2 - line * (stepBoard + slat.gap)))
  return group
})

/** Le bac de l'arbre : quatre planches de bois autour d'un carré et de la terre dedans. Origine au milieu, au pied ; `half` : son demi-côté intérieur. */
export const treeBox = lib((m: { wood?: THREE.Material; soil?: THREE.Material } = {}, { half = 0.5, tall = 0.6 }: { half?: number; tall?: number } = {}): THREE.Group => {
  const wood = m.wood ?? standard(0xc9a273, 0.85)
  const soil = m.soil ?? standard(0x3b2a20, 1)
  const group = new THREE.Group()
  for (const side of [-1, 1])
    group.add(box(half * 2 + 0.06, tall, 0.03, wood, 0, tall / 2, side * (half + 0.015)), box(0.03, tall, half * 2, wood, side * (half + 0.015), tall / 2, 0))
  group.add(box(half * 2, 0.02, half * 2, soil, 0, tall - 0.03, 0))
  return group
})
