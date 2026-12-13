import { lib } from './tag'
import * as THREE from 'three'
import { decorMaterials, type DecorMaterials } from './materials'
import { box, cylinder } from './primitives'

// Les meubles des pièces de vie, au-delà de `furniture.ts`. Origine au sol, au milieu du meuble.

/** La table ronde (1,20 m) en vieux bois épais sur son pied de trois poutres croisées, serrées dans un nœud d'acier noir. */
export const roundTable = lib((m: Pick<DecorMaterials, 'tableTop' | 'tableBeam' | 'black'> = decorMaterials()): THREE.Group => {
  const group = new THREE.Group()
  group.add(cylinder(0.6, 0.6, 0.06, m.tableTop, 0, 0.745, 0, 48), cylinder(0.585, 0.57, 0.02, m.tableTop, 0, 0.705, 0, 48))
  const tilt = 0.72
  const span = 0.69 / Math.cos(tilt)
  for (let beam = 0; beam < 3; beam += 1) {
    const pivot = new THREE.Group()
    pivot.position.set(0, 0.35, 0)
    pivot.rotation.y = (beam * Math.PI * 2) / 3 + 0.3
    const wood = box(0.1, span, 0.1, m.tableBeam, 0, 0, 0)
    wood.rotation.z = tilt
    const sleeve = box(0.108, 0.3, 0.108, m.black, 0, 0, 0)
    sleeve.rotation.z = tilt
    pivot.add(wood, sleeve)
    group.add(pivot)
  }
  const knot = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), m.black)
  knot.position.set(0, 0.35, 0)
  group.add(knot)
  return group
})

export interface SideboardSize {
  width?: number
  depth?: number
  height?: number
}

/** Le buffet : une carcasse de métal noir sur quatre pieds, un plateau de vieux bois, trois portes à panneau de bois et deux carreaux de verre. La façade vers +x. */
export const sideboard = lib((m: Pick<DecorMaterials, 'metal' | 'woodOld' | 'woodDark' | 'glass'> = decorMaterials(), { width = 1.4, depth = 0.4, height = 0.9 }: SideboardSize = {}): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(depth, height - 0.1, width, m.metal, 0, 0.08 + (height - 0.1) / 2, 0))
  // Le plateau est fait en travers puis tourné d'un quart de tour : les veines du vieux bois suivent sa longueur.
  const top = box(width + 0.02, 0.03, depth + 0.02, m.woodOld, 0, height, 0)
  top.rotation.y = Math.PI / 2
  group.add(top)
  for (const side of [-1, 1]) for (const back of [-1, 1]) group.add(box(0.04, 0.08, 0.04, m.metal, (depth / 2 - 0.04) * back, 0.04, (width / 2 - 0.04) * side))
  const front = depth / 2
  const door = width / 3
  for (const index of [-1, 0, 1]) {
    const doorZ = index * door
    group.add(box(0.01, 0.42, door - 0.1, m.woodDark, front + 0.005, 0.36, doorZ))
    for (const pane of [-1, 1]) group.add(box(0.01, 0.2, (door - 0.12) / 2, m.glass, front + 0.005, 0.73, doorZ + ((door - 0.1) / 4) * pane))
  }
  return group
})

/** Le plateau de bois du bureau sur ses deux tréteaux : chacun de deux cadres en A reliés par un chapeau et deux tablettes. */
export const trestleDesk = lib((m: Pick<DecorMaterials, 'woodLight' | 'woodDark'> = decorMaterials()): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(1.7, 0.04, 0.68, m.woodLight, 0, 0.75, 0))
  const legTall = 0.71
  const spread = 0.17
  const legLength = Math.hypot(legTall, spread)
  const levels = [0.14, 0.42]
  for (const side of [-1, 1]) {
    const trestle = new THREE.Group()
    trestle.position.set(0.6 * side, 0, 0)
    for (const frame of [-1, 1]) {
      for (const way of [-1, 1]) {
        const leg = box(0.03, legLength, 0.06, m.woodDark, 0.16 * frame, legTall / 2, way * (0.11 + spread / 2))
        leg.rotation.x = way * Math.atan2(spread, legTall)
        trestle.add(leg)
      }
      // Les traverses du cadre : plus longues en bas, où les pieds s'écartent.
      for (const y of levels) trestle.add(box(0.03, 0.07, 2 * (0.11 + spread * (1 - y / legTall)) + 0.04, m.woodDark, 0.16 * frame, y, 0))
    }
    trestle.add(box(0.38, 0.03, 0.26, m.woodDark, 0, legTall + 0.005, 0))
    for (const y of levels) trestle.add(box(0.3, 0.018, 2 * (0.11 + spread * (1 - y / legTall)) - 0.02, m.woodDark, 0, y + 0.03, 0))
    group.add(trestle)
  }
  return group
})
