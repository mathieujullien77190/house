import * as THREE from 'three'
import { redDeskLamp } from '@house/objects/lamps'
import { trestleDesk } from '@house/objects/living'
import { acUnit, espBoard, smartPlug, espCamera } from '@house/objects/devices'
import { spread as pour } from '@/components/House3D/place'
import { ENTRY, LAYOUT, ROOM, SCREEN_OFF } from '@/components/House3D/constants'
import type { FurnitureMaterials } from '@/components/House3D/materials'
import { box, cylinder, facing } from '@/components/House3D/primitives'
import { petalLamp } from './lamps'

/** Un écran, au fond du bureau, sans pied (il a l'air fixé au mur) : un cadre noir et la dalle éteinte tournée vers le fauteuil (−z). */
const monitor = (m: FurnitureMaterials, x: number): THREE.Group => {
  const group = new THREE.Group()
  group.position.set(x, 0.77, 0.12)
  // Les écrans sont sur la prise connectée du bureau : blancs en vue Matrix (`userData.solid`).
  group.userData.solid = true
  group.add(box(0.58, 0.34, 0.025, m.black, 0, 0.3, 0.02))
  // La dalle : marquée `userData.tv`, comme la télé du salon, elle se clique et montre alors la vue d'une caméra de la scène (`tv.ts`).
  const panel = box(0.55, 0.31, 0.005, new THREE.MeshBasicMaterial({ color: SCREEN_OFF }), 0, 0.3, 0.005)
  panel.userData.tv = true
  // Elle regarde vers −z (le fauteuil) : c'est de ce côté que la vue vient se placer.
  panel.userData.tvFacing = -1
  group.add(panel)
  return group
}

/** Le coin bureau contre le mur est : le plateau en bois sur deux tréteaux, deux écrans, deux lampes rouges, le fauteuil noir, le tapis gris, la clim au-dessus et le grand luminaire en fils noirs. */
export const office = (m: FurnitureMaterials): THREE.Group => {
  const group = new THREE.Group()
  const { x, z } = LAYOUT.desk
  group.position.set(x, 0, z)
  group.add(...trestleDesk(m).children)
  // Deux écrans côte à côte, et devant eux un clavier et une souris noirs (la souris à droite de qui est assis).
  group.add(monitor(m, -0.3), monitor(m, 0.3))
  // La caméra du salon (carte ESP32), fixée sur le dessus de l'écran de droite (−x), tournée vers la pièce. Marquée `userData.camera` : un clic ouvre sa page.
  const salonCamera = espCamera()
  salonCamera.position.set(-0.3, 1.24, 0.14)
  salonCamera.rotation.y = Math.PI
  salonCamera.userData.camera = 'salon'
  salonCamera.userData.solid = true
  group.add(salonCamera)
  group.add(box(0.44, 0.02, 0.14, m.black, 0, 0.78, -0.16), box(0.06, 0.03, 0.1, m.black, -0.34, 0.785, -0.16))
  // La tour du PC, noire (23 × 45 × 47 cm), posée par terre dans le coin, entre le tréteau de gauche et le mur qui prolonge le claustra.
  const corner = ENTRY.x - 0.06 - LAYOUT.desk.x
  // Marquée `userData.desk` (son trait WiFi vers la box, vue Matrix) et `userData.solid` (blanche en vue Matrix), comme les deux écrans.
  const tower = new THREE.Group()
  tower.userData.desk = true
  tower.userData.solid = true
  tower.add(box(0.23, 0.47, 0.45, m.black, corner - 0.135, 0.235, 0.14))
  group.add(tower)
  // La prise Tapo du bureau (PC, écrans, ESP32), au mur derrière la tour.
  const deskPlug = smartPlug()
  deskPlug.position.set(corner - 0.135, 0.55, ROOM.zMax - z - 0.002)
  deskPlug.rotation.y = Math.PI
  group.add(deskPlug)
  // Sous le bureau, à droite (côté droit à l'écran de la vue de départ : −x), sur la tablette du milieu du tréteau (dessus à 46 cm), côte à côte : les deux cartes ESP32 de la maison (celle des volets avec son module radio CC1101 et son antenne, celle des servos),
  // des plaquettes noires de 5,5 × 2,8 cm au blindage métal ; mêmes matériaux que le reste du bureau. Marquées `userData.espBoard` (`shutters`, `servos`) : la vue Matrix
  // pose au-dessus de chacune ses barres de signal WiFi (`createSignalLabels`).
  for (const [index, radio] of [true, false].entries()) {
    const board = espBoard({ antenna: radio })
    board.position.set(-0.67 + index * 0.14, 0.46, 0)
    board.rotation.y = Math.PI / 2
    board.userData.espBoard = radio ? 'shutters' : 'servos'
    group.add(board)
  }
  // Les deux lampes rouges, poussées contre le mur : un pied, une tige, un abat-jour, et l'ampoule qui dépasse dessous.
  for (const side of [-1, 1]) pour(group, redDeskLamp(m, { name: side === 1 ? 'ordi 2' : 'ordi 1' }), 0.75 * side, 0.77, 0.26)
  // Le tapis clair part du coin de gauche, contre les deux murs.
  group.add(box(1.9, 0.015, 1.54, m.rug, corner - 0.95, 0.008, -0.38))
  const seat = facing(new THREE.Group(), 0, 1)
  seat.position.set(0, 0, -0.9)
  seat.add(cylinder(0.26, 0.24, 0.08, m.black, 0, 0.5, 0))
  seat.add(box(0.5, 0.45, 0.08, m.black, 0, 0.78, -0.22))
  seat.add(cylinder(0.03, 0.03, 0.4, m.metal, 0, 0.26, 0))
  group.add(seat)
  // La clim (un bloc blanc fixé au mur).
  // Marquée `acUnit` : un clic dessus l'allume ou l'éteint (`House3D.tsx`).
  // Centrée sur le mur du bureau (du mur des baies au mur qui prolonge le claustra).
  const acX = (ROOM.xMin + ENTRY.x - 0.06) / 2 - x
  const ac = acUnit({ body: m.white, bar: m.metal })
  ac.position.set(acX, 1.9, ROOM.zMax - z - 0.12)
  ac.rotation.y = Math.PI
  ac.children[0].userData.acUnit = 'salon'
  // Son voyant, en bas à droite de la façade : vert en marche, rouge à l'arrêt (`live.ts`).
  ac.children[2].userData.acLed = 'salon'
  group.add(ac)
  // Le plafonnier du bureau : le même modèle que celui du salon, en plus petit, à pétales en fil d'acier.
  const flower = petalLamp(m, true, 'salle à manger', 0.65, 5)
  flower.position.set(0, ROOM.height, -0.7)
  group.add(flower)
  return group
}
