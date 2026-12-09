import * as THREE from 'three'
import { diningChair } from '@house/objects/furniture'
import { LAYOUT } from '@/components/House3D/constants'
import type { FurnitureMaterials } from '@/components/House3D/materials'
import { box, cylinder, facing } from '@/components/House3D/primitives'

/** La table ronde en vieux bois massif sur son pied de trois poutres croisées, ses quatre chaises (deux orange, deux bleues), et un téléphone posé à plat sur le plateau. */
export const dining = (m: FurnitureMaterials): THREE.Group => {
  const group = new THREE.Group()
  group.position.set(LAYOUT.dining.x, 0, LAYOUT.dining.z)
  // Le plateau rond (1,20 m) en vieux bois épais, au chant légèrement rentré en dessous.
  group.add(cylinder(0.6, 0.6, 0.06, m.tableTop, 0, 0.745, 0, 48), cylinder(0.585, 0.57, 0.02, m.tableTop, 0, 0.705, 0, 48))
  // Le téléphone de l'utilisateur, à plat sur le plateau (dessus à 77,5 cm) : un pavé noir de 7 × 15 cm et sa dalle sombre. Marqué `userData.phone` (relié à la box par le WiFi) et `userData.solid` (blanc plein en vue Matrix).
  const phone = new THREE.Group()
  phone.userData.phone = true
  phone.userData.solid = true
  phone.position.set(0.22, 0.775, 0.1)
  phone.rotation.y = 0.5
  phone.add(box(0.07, 0.008, 0.15, m.black, 0, 0.004, 0), box(0.062, 0.001, 0.138, new THREE.MeshBasicMaterial({ color: 0x1b2a3c }), 0, 0.0085, 0))
  group.add(phone)
  // Le pied : trois grosses poutres de bois qui se croisent au centre, chacune penchée du sol au plateau, serrées dans un nœud d'acier noir.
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
  const chairs: [number, THREE.Material][] = [
    [0.5, m.chairOrange],
    [2.4, m.chairBlue],
    [3.9, m.chairOrange],
    [5.3, m.chairBlue],
  ]
  for (const [angle, material] of chairs) {
    const seat = facing(diningChair(m, { material }), -Math.sin(angle), -Math.cos(angle))
    seat.position.set(Math.sin(angle) * 0.82, 0, Math.cos(angle) * 0.82)
    group.add(seat)
  }
  return group
}
