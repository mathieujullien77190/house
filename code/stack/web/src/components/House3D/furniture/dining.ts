import * as THREE from 'three'
import { diningChair } from '@house/objects/furniture'
import { roundTable } from '@house/objects/living'
import { LAYOUT } from '@/components/House3D/constants'
import type { FurnitureMaterials } from '@/components/House3D/materials'
import { box, facing } from '@/components/House3D/primitives'

/** La table ronde en vieux bois massif sur son pied de trois poutres croisées, ses quatre chaises (deux orange, deux bleues), et un téléphone posé à plat sur le plateau. */
export const dining = (m: FurnitureMaterials): THREE.Group => {
  const group = new THREE.Group()
  group.position.set(LAYOUT.dining.x, 0, LAYOUT.dining.z)
  // La table ronde (`roundTable`).
  group.add(...roundTable(m).children)
  // Le téléphone de l'utilisateur, à plat sur le plateau (dessus à 77,5 cm) : un pavé noir de 7 × 15 cm et sa dalle sombre. Marqué `userData.phone` (relié à la box par le WiFi) et `userData.solid` (blanc plein en vue Matrix).
  const phone = new THREE.Group()
  phone.userData.phone = true
  phone.userData.solid = true
  phone.position.set(0.22, 0.775, 0.1)
  phone.rotation.y = 0.5
  phone.add(box(0.07, 0.008, 0.15, m.black, 0, 0.004, 0), box(0.062, 0.001, 0.138, new THREE.MeshBasicMaterial({ color: 0x1b2a3c }), 0, 0.0085, 0))
  group.add(phone)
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
