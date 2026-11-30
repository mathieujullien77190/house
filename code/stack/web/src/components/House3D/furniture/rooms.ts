import * as THREE from 'three'
import { roomMaterials } from '@/components/House3D/materials'
import { bathroom } from './bathroom'
import { guestRoom } from './guestRoom'
import { matouRoom } from './matouRoom'
import { sas } from './sas'

/**
 * Les pièces meublées hors de l'espace de vie : la chambre d'invité, la salle de bain, le sas, et la clim de la chambre de Matou. `worktopWood` : le bois au ton du plan de travail
 * (celui du claustra, `furnitureMaterials`), repris tel quel pour ne pas ajouter de matériau.
 */
export const buildRooms = (worktopWood?: THREE.Material): THREE.Group => {
  const m = roomMaterials()
  const group = new THREE.Group()
  group.add(guestRoom(m), bathroom(m, worktopWood), sas(m, worktopWood), matouRoom(m))
  return group
}
