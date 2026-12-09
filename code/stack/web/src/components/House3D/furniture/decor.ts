import * as THREE from 'three'
import { framedPicture, potteryShelf as potteryThings, teaShelf as teaThings } from '@house/objects/decor'
import { hung } from '@/components/House3D/place'
import { COUNTER_TOP, KITCHEN, LAYOUT, NOOK_WINDOW, PARTITION, ROOM, SHELL } from '@/components/House3D/constants'
import type { FurnitureMaterials } from '@/components/House3D/materials'
import { box, cylinder, standard, wallSocket } from '@/components/House3D/primitives'
import { photoTexture } from '@/components/House3D/textures'

/** Sur l'étagère à gauche de la hotte : le ficus et le service à thé japonais (`teaShelf`). */
export const teaShelf = (m: FurnitureMaterials): THREE.Group => {
  const group = teaThings(m)
  group.position.set(-0.85, 1.735, KITCHEN.zMin + 0.1)
  return group
}

/** Sur l'étagère à droite de la hotte : la coupe aux citrons et les grès (`potteryShelf`). */
export const potteryShelf = (m: FurnitureMaterials): THREE.Group => {
  const group = potteryThings(m)
  group.position.set(0.75, 1.735, KITCHEN.zMin + 0.1)
  return group
}

/** La gravure encadrée au-dessus du buffet, et le puzzle encadré de chêne (une boutique de fleurs) sur le mur plein du bar, côté cuisine. */
export const frames = (m: FurnitureMaterials): THREE.Group => {
  const group = new THREE.Group()
  const { x, y, z, width, height } = LAYOUT.puzzle
  // L'image du puzzle : sa photo (`public/house3d/puzzle.jpg`), collée sur un plan qui regarde la cuisine.
  const picture = photoTexture('puzzle.jpg')
  const puzzle = new THREE.MeshStandardMaterial({ map: picture, roughness: 0.75 })
  hung(group, framedPicture(puzzle, { wide: width, tall: height, frame: m.woodLight, image: [width - 0.08, height - 0.08] }), x, y, z, Math.PI / 2)
  // Sur le mur plein du bar, côté salon : un puzzle sans bords collé à même le mur (la mer : ciel rose, vagues bleues, fonds sombres, coraux),
  // au contour en dents irrégulières.
  const seaX = SHELL.salonX - 0.003
  // Sa photo détourée (`public/house3d/sea.png`, le mur rendu transparent) sur un plan qui regarde le salon.
  const sea = { y: 1.38, z: -0.7, width: 0.9, height: 0.66 }
  const seaPicture = photoTexture('sea.png')
  const seaFace = new THREE.MeshStandardMaterial({ map: seaPicture, roughness: 0.8, alphaTest: 0.5 })
  hung(group, framedPicture(seaFace, { wide: sea.width, tall: sea.height, imageAt: 0 }), seaX, sea.y, sea.z, -Math.PI / 2)
  // Sur le petit bout de mur de l'entrée (le dos du retour de mur du frigo) : une affiche ancienne sur fond vert, dans un cadre de bois sombre.
  const letterX = SHELL.salonX
  const letterZ = SHELL.entryBack - 0.3
  group.add(box(0.02, 0.58, 0.44, m.woodDark, letterX - 0.01, 1.5, letterZ))
  group.add(box(0.004, 0.53, 0.39, standard(0x9fae8a, 0.8), letterX - 0.022, 1.5, letterZ))
  group.add(box(0.004, 0.47, 0.33, standard(0xe6dcc0, 0.9), letterX - 0.025, 1.5, letterZ))
  for (const side of [-1, 1]) group.add(box(0.002, 0.3, 0.13, standard(0x6f6a5c, 0.9), letterX - 0.028, 1.5, letterZ + 0.075 * side))
  // Dans la cuisine, à droite de la grande fenêtre : une petite aquarelle de bord de mer, passe-partout blanc et large cadre gris.
  const shoreZ = (NOOK_WINDOW.z + NOOK_WINDOW.width / 2 + KITCHEN.zMax) / 2
  // Sa photo, cadre compris (`public/house3d/shore.jpg`), sur la face du cadre.
  const shore = photoTexture('shore.jpg')
  const shoreFace = new THREE.MeshStandardMaterial({ map: shore, roughness: 0.7 })
  hung(group, framedPicture(shoreFace, { wide: 0.4, tall: 0.33, frame: m.frame, imageAt: 0.0205 }), ROOM.xMax, 1.6, shoreZ, -Math.PI / 2)
  // Sur la bande de bois du rebord, devant le mur plein côté cuisine : la rangée de pots à épices en inox. Et sur le bout du mur plein,
  // face au bar : le petit cadre de bois clair aux vaches.
  const spiceX = KITCHEN.xMin + PARTITION.ledge / 2
  const steel = standard(0xb9bcc0, 0.35, 0.7)
  for (let jar = 0; jar < 17; jar += 1) group.add(cylinder(0.022, 0.022, 0.09, steel, spiceX, PARTITION.height + 0.085, KITCHEN.zMin + 0.12 + jar * 0.055, 10))
  // Sur le rebord côté cuisine, entre le plan de travail et sa tablette (d'après photos) : une prise sous les pots à épices, et une près du bout du bar.
  const ledgeFace = KITCHEN.xMin + PARTITION.ledge + 0.001
  const socketY = (COUNTER_TOP + PARTITION.height) / 2
  const kitchenward = new THREE.Vector3(1, 0, 0)
  group.add(wallSocket(ledgeFace, socketY, KITCHEN.zMin + 0.55, kitchenward), wallSocket(ledgeFace, socketY, SHELL.barStart + PARTITION.bar - 0.18, kitchenward))
  const endZ = SHELL.barStart
  const cowX = SHELL.wallX
  // Sa planche des races de vaches : la photo redressée (`public/house3d/cows.jpg`).
  const cows = photoTexture('cows.jpg')
  const cowFace = new THREE.MeshStandardMaterial({ map: cows, roughness: 0.7 })
  hung(group, framedPicture(cowFace, { wide: 0.16, tall: 0.21, frame: m.woodLight, depth: 0.015, at: 0.008, imageAt: 0.0165, image: [0.115, 0.161] }), cowX, 1.5, endZ, 0)
  // Au-dessus du buffet : un cadre de chêne, un grand passe-partout blanc et la gravure d'une ville vue du ciel, en touches violettes et roses.
  const wallX = ROOM.xMin
  const print = { y: 1.55, z: LAYOUT.sideboard.z, width: 0.9, height: 0.6 }
  // Sa photo (`public/house3d/city.jpg`) : le passe-partout et la gravure, dans le cadre.
  const city = photoTexture('city.jpg')
  const cityFace = new THREE.MeshStandardMaterial({ map: city, roughness: 0.7 })
  hung(group, framedPicture(cityFace, { wide: print.width, tall: print.height, frame: m.woodLight, imageAt: 0.021, image: [print.width - 0.05, print.height - 0.05] }), wallX, print.y, print.z, Math.PI / 2)
  return group
}
