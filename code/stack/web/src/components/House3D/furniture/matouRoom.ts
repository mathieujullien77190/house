import * as THREE from 'three'
import { boxNightstand, plainBed, writingDesk } from '@house/objects/bedroom'
import { bellPendant } from '@house/objects/lamps'
import { spread } from '@/components/House3D/place'
import { MATOU_WINDOW, REST, ROOM } from '@/components/House3D/constants'
import type { RoomMaterials } from '@/components/House3D/materials'
import { box, standard } from '@/components/House3D/primitives'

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
  spread(group, bellPendant(m, { ceiling: ROOM.height, name: 'hue ambiance lamp 1' }), lampX, 0, lampZ)
  // Le mobilier est un projet (`userData.project`, bouton « Projets ») : on peut le cacher ; la suspension et la clim restent.
  const project = new THREE.Group()
  project.userData.project = true
  // Le lit double, la tête contre le mur du couloir (celui de la porte), juste à côté d'elle (côté ouest), le pied vers la fenêtre.
  const north = REST.corridorSouth - 0.06
  const doorFrom = REST.middle + 0.08
  const bed = { wide: 1.4 }
  const head = north - 0.03
  const bedZ = doorFrom - 0.18 - bed.wide / 2
  spread(project, plainBed(m), head, 0, bedZ)
  // Une table de chevet, côté ouest (de l'autre côté, la porte), et sa petite lampe.
  const tableZ = bedZ - bed.wide / 2 - 0.3
  spread(project, boxNightstand(m), head - 0.2, 0, tableZ)
  // Le bureau, contre le mur ouest, centré sous la clim : un plateau d'acacia de
  // 1,40 × 0,60 m sur quatre pieds noirs, contre le mur ouest ; une lampe d'architecte noire et la chaise, tournée vers lui.
  // Centré sous la clim (la pompe à chaleur du mur ouest).
  const desk = { deep: 0.6 }
  spread(project, writingDesk(m), acX, 0, wall + 0.002 + desk.deep / 2)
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
