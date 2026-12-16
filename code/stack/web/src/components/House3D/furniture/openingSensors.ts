import * as THREE from 'three'
import { BATH_WINDOW, ENTRY, GUEST_WINDOW, LAYOUT, LIBRARY_WINDOW, MATOU_WINDOW, NOOK_WINDOW, PATIO_DOOR, REST, ROOM, SAS, WINDOWS } from '@/components/House3D/constants'
import { contactSensorAt } from '@/components/House3D/contactSensor'

/** La fenêtre qui reçoit un détecteur : son mur (l'axe qui le traverse, la face intérieure du cadre, le sens vers la pièce), son milieu le long du mur, sa largeur et son haut. */
interface Opening {
  axis: 'x' | 'z'
  face: number
  into: 1 | -1
  along: number
  width: number
  top: number
  /** Le nombre de vitres : il place le détecteur. */
  panes: 1 | 2 | 3
  /** Du côté du début du mur (la serrure d'une porte), au lieu de la fin. */
  start?: boolean
}

const opening = (axis: 'x' | 'z', face: number, into: 1 | -1, { z, width, bottom, height }: { z: number; width: number; bottom: number; height: number }, panes: Opening['panes'] = 1): Opening => ({ axis, face, into, along: z, width, top: bottom + height, panes })

/** Les identifiants des emplacements, dans l'ordre d'`openings` : les mêmes que dans l'API (`GET /zigbee`). */
const IDS = ['porte-fenetre', 'fenetre-bureau', 'fenetre-salon', 'fenetre-matou', 'fenetre-cuisine-1', 'fenetre-cuisine-2', 'fenetre-coin-repas', 'fenetre-sdb', 'fenetre-amis', 'fenetre-sas', 'porte-entree', 'porte-sas']

/** Toutes les fenêtres de la maison : porte-fenêtre, salon, bureau, chambre de Matou, les deux petites de la cuisine, coin repas, salle de bain, chambre d'invité, sas. */
const openings = (): Opening[] => [
  // La grande baie du salon et la fenêtre de Matou ont trois vitres, les petites de la cuisine une seule : les autres ont deux battants.
  ...[PATIO_DOOR, LIBRARY_WINDOW].map((bay) => opening('x', ROOM.xMin + 0.01, 1, bay, 2)),
  ...[LAYOUT.bays.window, MATOU_WINDOW].map((bay) => opening('x', ROOM.xMin + 0.01, 1, bay, 3)),
  ...WINDOWS.z.map((z) => opening('x', ROOM.xMax - 0.01, -1, { ...WINDOWS, z })),
  opening('x', ROOM.xMax - 0.01, -1, NOOK_WINDOW, 2),
  // Celle de la salle de bain est au fond de l'épaisseur du mur.
  opening('x', ROOM.xMax + 0.07, -1, BATH_WINDOW, 2),
  opening('z', REST.west + 0.01, 1, GUEST_WINDOW, 2),
  opening('z', SAS.east - 0.01, -1, SAS.window, 2),
  // Les deux portes d'entrée, côté intérieur, près de leur serrure : la porte dehors du sas, au fond de son embrasure, et celle de la maison.
  { axis: 'x', face: SAS.south - 0.1975, into: 1, along: (SAS.door[0] + SAS.door[1]) / 2, width: SAS.door[1] - SAS.door[0] - 0.07, top: 2.01, panes: 1, start: true },
  { axis: 'z', face: ENTRY.doorZ - 0.059, into: -1, along: ENTRY.doorX, width: ENTRY.doorWidth, top: ENTRY.doorHeight, panes: 1, start: true },
]

/**
 * Les détecteurs d'ouverture (à venir, `userData.openingSensor`) : à l'intérieur de chaque fenêtre et des deux portes d'entrée, en haut, le boîtier et, à côté, son aimant (au milieu quand il y a deux battants ;
 * à trois vitres, sur celle du milieu, du côté gauche vu de l'intérieur).
 */
export const openingSensors = (): THREE.Group => {
  const group = new THREE.Group()
  for (const [index, { axis, face, into, along, width, top, panes, start }] of openings().entries()) {
    // À trois vitres (mur des baies, vu de l'intérieur : la gauche est vers +z), la jonction de gauche de la vitre du milieu.
    const way = start ? -1 : 1
    const edge = along + way * { 1: width / 2 - 0.013, 2: 0.014, 3: width / 6 + 0.014 }[panes]
    const [x, z, nx, nz] = axis === 'x' ? [face, edge, into, 0] : [edge, face, 0, into]
    // L'aimant vers le milieu de l'ouverture ; le x du détecteur va le long du mur dans un sens ou l'autre selon la face.
    const magnet = (-way * (axis === 'x' ? -into : into)) as 1 | -1
    group.add(contactSensorAt(IDS[index], new THREE.Vector3(x, top - 0.13, z), nx, nz, magnet))
  }
  return group
}
