import * as THREE from 'three'
import { MATOU_WINDOW, REST, ROOM } from '@/components/House3D/constants'
import type { RoomMaterials } from '@/components/House3D/materials'
import { box, bulbBall, cylinder, fixtureBulb, standard } from '@/components/House3D/primitives'

/**
 * La chambre de Matou : sa suspension au milieu de la pièce (reliée à sa lampe Hue), et sa clim, en haut du mur ouest (le mur de la maison le plus près du portail). La même qu'au salon (un bloc blanc,
 * une barre en bas, un voyant en bas à droite), reliée à la vraie clim de la chambre : un clic l'allume ou l'éteint, le voyant dit son
 * état (`live.ts`). Meublée : un lit double (1,40 × 2 m) la tête contre le mur du couloir, à côté de la porte (cadre d'acacia, drap blanc,
 * couette vert sauge, deux oreillers), une table de chevet côté ouest (pas de tapis) ; un bureau contre le mur ouest, sous la clim ; à la fenêtre du mur des baies, un rideau
 * terracotta ouvert en deux pans (pas le bleu nuit de la chambre d'invité).
 */
export const matouRoom = (m: RoomMaterials): THREE.Group => {
  const group = new THREE.Group()
  const wall = REST.west
  const acX = (ROOM.xMin + REST.corridorSouth) / 2
  const acBody = box(0.95, 0.3, 0.22, m.white, acX, 2.05, wall + 0.12)
  acBody.userData.acUnit = 'chambre-matou'
  const led = box(0.03, 0.015, 0.006, new THREE.MeshBasicMaterial({ color: 0x8a8f96 }), acX - 0.445, 1.94, wall + 0.233)
  led.userData.acLed = 'chambre-matou'
  group.add(acBody, led, box(0.8, 0.02, 0.02, m.metal, acX, 1.95, wall + 0.24))
  // La suspension, en plein milieu de la pièce : une rosace, un fil, un abat-jour en cloche et son ampoule. C'est la lampe Hue de la
  // chambre (elle s'appelle « Hue ambiance lamp 1 » sur le pont) : elle s'allume avec elle, et un clic la commande.
  const lampX = (ROOM.xMin + REST.corridorSouth) / 2
  const lampZ = (REST.west + REST.matouEast) / 2
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.9, side: THREE.DoubleSide }))
  shade.position.set(lampX, ROOM.height - 0.48, lampZ)
  group.add(cylinder(0.05, 0.05, 0.02, m.black, lampX, ROOM.height - 0.01, lampZ), box(0.006, 0.4, 0.006, m.black, lampX, ROOM.height - 0.22, lampZ), shade, fixtureBulb(bulbBall(0.045, lampX, ROOM.height - 0.52, lampZ), 'hue ambiance lamp 1'))
  // Le mobilier est un projet (`userData.project`, bouton « Projets ») : on peut le cacher ; la suspension et la clim restent.
  const project = new THREE.Group()
  project.userData.project = true
  // Le lit double, la tête contre le mur du couloir (celui de la porte), juste à côté d'elle (côté ouest), le pied vers la fenêtre.
  const north = REST.corridorSouth - 0.06
  const doorFrom = REST.middle + 0.08
  const bed = { wide: 1.4, long: 2.0 }
  const head = north - 0.03
  const bedZ = doorFrom - 0.18 - bed.wide / 2
  const bedX = head - bed.long / 2
  const duvet = standard(0x7d9478, 0.95)
  project.add(box(bed.long + 0.04, 0.28, bed.wide + 0.08, m.acacia, bedX - 0.01, 0.14, bedZ))
  project.add(box(0.05, 1.0, bed.wide + 0.08, m.acacia, head - 0.005, 0.5, bedZ))
  project.add(box(bed.long, 0.2, bed.wide, m.white, bedX - 0.02, 0.38, bedZ))
  project.add(box(bed.long * 0.72, 0.06, bed.wide + 0.02, duvet, bedX - bed.long * 0.15, 0.5, bedZ))
  // La couette retombe sur les deux côtés et au pied.
  for (const side of [-1, 1]) project.add(box(bed.long * 0.72, 0.22, 0.02, duvet, bedX - bed.long * 0.15, 0.4, bedZ + side * (bed.wide / 2 + 0.01)))
  project.add(box(0.02, 0.22, bed.wide + 0.02, duvet, bedX - bed.long / 2 - 0.03, 0.4, bedZ))
  for (const side of [-1, 1]) project.add(box(0.4, 0.12, 0.55, m.white, head - 0.28, 0.54, bedZ + side * 0.33))
  // Une table de chevet, côté ouest (de l'autre côté, la porte), et sa petite lampe (pied noir, abat-jour clair).
  const tableZ = bedZ - bed.wide / 2 - 0.3
  project.add(box(0.36, 0.5, 0.42, m.acacia, head - 0.2, 0.25, tableZ))
  project.add(cylinder(0.05, 0.06, 0.03, m.black, head - 0.2, 0.515, tableZ), box(0.012, 0.22, 0.012, m.black, head - 0.2, 0.64, tableZ))
  project.add(cylinder(0.08, 0.11, 0.14, m.white, head - 0.2, 0.78, tableZ))
  // Le bureau, contre le mur ouest, centré sous la clim : un plateau d'acacia de
  // 1,40 × 0,60 m sur quatre pieds noirs, contre le mur ouest ; une lampe d'architecte noire et la chaise, tournée vers lui.
  // Centré sous la clim (la pompe à chaleur du mur ouest).
  const desk = { from: acX - 0.7, long: 1.4, deep: 0.6, top: 0.74 }
  const deskX = desk.from + desk.long / 2
  const deskZ = wall + 0.002 + desk.deep / 2
  project.add(box(desk.long, 0.03, desk.deep, m.acacia, deskX, desk.top - 0.015, deskZ))
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) project.add(box(0.035, desk.top - 0.03, 0.035, m.black, deskX + dx * (desk.long / 2 - 0.05), (desk.top - 0.03) / 2, deskZ + dz * (desk.deep / 2 - 0.05)))
  const deskLampX = desk.from + desk.long - 0.18
  project.add(cylinder(0.07, 0.07, 0.02, m.black, deskLampX, desk.top + 0.01, wall + 0.12))
  project.add(box(0.012, 0.38, 0.012, m.black, deskLampX, desk.top + 0.2, wall + 0.12).rotateX(0.35), box(0.012, 0.3, 0.012, m.black, deskLampX, desk.top + 0.42, wall + 0.25).rotateX(-0.9))
  project.add(cylinder(0.03, 0.07, 0.1, m.black, deskLampX, desk.top + 0.44, wall + 0.38))
  const chair = new THREE.Group()
  chair.position.set(deskX, 0, deskZ + desk.deep / 2 + 0.12)
  chair.add(cylinder(0.22, 0.22, 0.06, m.black, 0, 0.47, 0), box(0.42, 0.42, 0.05, m.black, 0, 0.72, 0.2), cylinder(0.025, 0.025, 0.42, m.metal, 0, 0.23, 0))
  project.add(chair)
  // Le rideau de la fenêtre (mur des baies), terracotta : deux pans ouverts de part et d'autre, plis sombres, tringle de métal.
  const curtain = standard(0xa65434, 0.95)
  const panel = 0.5
  const curtainX = ROOM.xMin + 0.12
  for (const side of [-1, 1]) {
    const panelZ = MATOU_WINDOW.z + side * (MATOU_WINDOW.width / 2 + 0.1 - panel / 2)
    project.add(box(0.1, 2.24, panel, curtain, curtainX, 1.13, panelZ))
    for (let fold = 0; fold < 5; fold += 1) project.add(box(0.02, 2.24, 0.03, m.black, curtainX + 0.06, 1.13, panelZ - panel / 2 + 0.05 + fold * 0.1))
  }
  project.add(box(0.03, 0.03, MATOU_WINDOW.width + 0.5, m.metal, curtainX + 0.02, 2.27, MATOU_WINDOW.z))
  group.add(project)
  return group
}
