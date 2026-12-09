import * as THREE from 'three'
import { barePendant, glassPendant, petalLamp } from '@house/objects/lamps'
import { KITCHEN, LAYOUT, ROOM } from '@/components/House3D/constants'
import type { FurnitureMaterials } from '@/components/House3D/materials'
import { spread } from '@/components/House3D/place'

export { petalLamp }

/** Le grand luminaire en pétales de rotin au-dessus du salon, et le luminaire en verre strié du coin repas. */
export const lamps = (m: FurnitureMaterials): THREE.Group => {
  const group = new THREE.Group()
  // Le plafonnier du salon, à pétales de cannage.
  const flower = petalLamp(m, false, 'salon', 0.65)
  flower.position.set(-3.7, ROOM.height, 0.9)
  group.add(flower)
  // La suspension en verre du coin repas, avec son capuchon en bois.
  const { x: nookX, z: nookZ } = LAYOUT.nookLamp
  spread(group, glassPendant(m, { ceiling: ROOM.height, name: 'cuisine 2' }), nookX - 0.3, 0, nookZ)
  // Les deux ampoules suspendues au-dessus de la cloison de bar.
  for (const [index, [z, y]] of [[0.4, 1.74], [1, 1.74]].entries()) spread(group, barePendant(m, { ceiling: ROOM.height, at: y, name: `bar ${2 - index}` }), KITCHEN.xMin - 0.09, 0, z)
  return group
}
