import * as THREE from 'three'
import { BASE, REST } from '@/components/Kitchen3D/constants'
import { box, cylinder, standard, woodTexture } from '@/components/Kitchen3D/primitives'
import { GRASS, POTAGER_SHIFT } from './constants'
import { SITE } from './layout'

/** Un bac du potager : son milieu (m, comptés depuis le coin nord-ouest de la maison : `north` vers le nord, `west` vers l'ouest), ses côtés, sa hauteur, et la couleur de sa bâche. */
interface Bed {
  north: number
  west: number
  alongX: number
  alongZ: number
  tall: number
  dark?: boolean
}

/**
 * Les bacs du potager, d'après photos, entre le cerisier du fond et la haie : cinq bacs bas (45 cm) et, contre le grillage du nord, deux bacs hauts.
 * Le second de la liste porte le treillis de fers à béton.
 */
const BEDS: Bed[] = [
  { north: 1.3, west: 4.2, alongX: 2, alongZ: 1, tall: 0.45, dark: true },
  { north: 3.9, west: 4.8, alongX: 1, alongZ: 3, tall: 0.4 },
  { north: 2.3, west: 5.9, alongX: 1, alongZ: 2, tall: 0.45 },
  { north: 1.8, west: 7.9, alongX: 1, alongZ: 2.2, tall: 0.45 },
  { north: 3.7, west: 7, alongX: 1, alongZ: 1, tall: 0.45 },
  { north: 5.6, west: 6.6, alongX: 0.9, alongZ: 2, tall: 0.85 },
  { north: 5.6, west: 4.3, alongX: 0.9, alongZ: 2.6, tall: 0.75, dark: true },
]
/** L'épaisseur des planches d'un bac, leur hauteur, et la largeur du plat qui le coiffe (m). */
const BOARD = { thick: 0.045, tall: 0.095, cap: 0.09 }

/** Un bac : des planches empilées sur ses quatre côtés, un plat de bois qui le coiffe, une bâche (grise ou blanche) qui dépasse en haut, et la terre dedans. */
const bed = (group: THREE.Group, { north, west, alongX, alongZ, tall, dark }: Bed, wood: THREE.Material, soil: THREE.Material, floor: number): void => {
  const [x, z] = [SITE.house[1] + north, SITE.house[2] - west + POTAGER_SHIFT]
  const { thick, cap } = BOARD
  const rows = Math.round(tall / BOARD.tall)
  const row = tall / rows
  for (let index = 0; index < rows; index += 1) {
    const y = floor + row * (index + 0.5)
    for (const side of [-1, 1]) {
      group.add(box(thick, row - 0.004, alongZ, wood, x + side * (alongX / 2 - thick / 2), y, z), box(alongX - thick * 2, row - 0.004, thick, wood, x, y, z + side * (alongZ / 2 - thick / 2)))
    }
  }
  const top = floor + tall
  const liner = standard(dark ? 0x3a3d42 : 0xe6e2d8, 0.9)
  for (const side of [-1, 1]) {
    group.add(box(cap, 0.025, alongZ + 0.03, wood, x + side * (alongX / 2 - 0.03), top + 0.0125, z), box(alongX - cap - 0.06, 0.025, cap, wood, x, top + 0.0125, z + side * (alongZ / 2 - 0.03)))
    group.add(box(0.004, 0.09, alongZ - thick * 2, liner, x + side * (alongX / 2 - thick - 0.002), top - 0.045, z), box(alongX - thick * 2, 0.09, 0.004, liner, x, top - 0.045, z + side * (alongZ / 2 - thick - 0.002)))
  }
  group.add(box(alongX - thick * 2 - 0.01, 0.02, alongZ - thick * 2 - 0.01, soil, x, top - 0.08, z))
}

/** Un panneau de grillage : des fils en long et en travers, debout dans le plan y-z, son bas à l'origine du groupe rendu (on le penche ensuite). */
const wirePanel = (long: number, tall: number, pitchLong: number, pitchTall: number, thick: number, material: THREE.Material): THREE.Group => {
  const panel = new THREE.Group()
  for (let y = 0; y <= tall + 0.001; y += pitchTall) panel.add(box(thick, thick, long, material, 0, y, 0))
  for (let z = -long / 2; z <= long / 2 + 0.001; z += pitchLong) panel.add(box(thick, tall, thick, material, 0, tall / 2, z))
  return panel
}

/** Un claustra : deux poteaux et des lattes horizontales ajourées, d'un point à l'autre (le long de x ou de z), haut de 1,80 m. */
const screen = (group: THREE.Group, from: [number, number], to: [number, number], wood: THREE.Material, floor: number = GRASS): void => {
  const tall = 1.8
  const [long, alongX] = [Math.hypot(to[0] - from[0], to[1] - from[1]), from[1] === to[1]]
  const [x, z] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
  for (const [postX, postZ] of [from, to]) group.add(box(0.07, tall, 0.07, wood, postX, floor + tall / 2, postZ))
  for (let y = 0.06; y < tall; y += 0.065) group.add(alongX ? box(long, 0.045, 0.02, wood, x, floor + y, z + 0.045) : box(0.02, 0.045, long, wood, x + 0.045, floor + y, z))
}

/** Une cuve à eau cubique de 1 m (un cubitainer) : un socle de palette, une cuve de plastique blanc laiteux dans une cage de tubes d'acier, un bouchon noir au milieu du dessus (pas d'ouverture en bas). */
const waterTank = (group: THREE.Group, x: number, z: number, floor: number): void => {
  const plastic = standard(0xe8edf0, 0.35)
  const steel = standard(0x8d9298, 0.5, 0.6)
  const black = standard(0x17181a, 0.6)
  group.add(box(1, 0.14, 1, standard(0x6b6a64, 0.9), x, floor + 0.07, z))
  group.add(box(0.94, 0.84, 0.94, plastic, x, floor + 0.56, z))
  // La cage : quatre montants aux coins, et des tubes qui ceinturent la cuve à quatre hauteurs.
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) group.add(box(0.02, 0.86, 0.02, steel, x + sx * 0.49, floor + 0.57, z + sz * 0.49))
  for (const height of [0.26, 0.5, 0.74, 0.99]) {
    for (const side of [-1, 1]) group.add(box(0.98, 0.014, 0.014, steel, x, floor + height, z + side * 0.49), box(0.014, 0.014, 0.98, steel, x + side * 0.49, floor + height, z))
  }
  group.add(cylinder(0.08, 0.08, 0.05, black, x, floor + 1.025, z, 16))
}

/** Le terrain surélevé du potager (m, axes de la scène) : le local des cuves au sud, les bacs et le paillis, jusqu'à 20 cm du cerisier à l'est. */
export const potagerZone = (): { x0: number; x1: number; z0: number; z1: number } => {
  const { house } = SITE
  return { x0: house[1] - 0.15 - 1.3, x1: house[1] + 6.5, z0: house[2] - 9.3 + POTAGER_SHIFT - 0.15, z1: house[2] - 3.4 + POTAGER_SHIFT + 0.2 }
}

/**
 * Le potager, dans le coin nord-ouest du jardin (la partie basse), entre le cerisier et la haie : un sol de paillis d'écorce, sept bacs de bois,
 * un treillis de fers à béton en chapelle sur le long bac du milieu, et le local des cuves à eau (un claustra en équerre et deux cuves cubiques d'un mètre).
 */
export const potager = (group: THREE.Group): void => {
  const { house } = SITE
  const wood = standard(woodTexture(0xc9a273, 211), 0.85)
  const soil = standard(0x3b2a20, 1)
  // Le paillis, sur toute la zone (l'herbe n'y pousse pas : voir `grassLevel`).
  const floor = SITE.raised
  const [south, north, east, west] = [house[1] + 0.6, house[1] + 6.2, house[2] - 3.4 + POTAGER_SHIFT, house[2] - 9.3 + POTAGER_SHIFT]
  // Tout ce terrain, accolé à la terrasse, est à la hauteur de la terrasse (plus haut que la pelouse) : un socle plein, en béton sur ses bords, qui le tient.
  const zone = potagerZone()
  group.add(box(zone.x1 - zone.x0, floor - GRASS + 0.1, zone.z1 - zone.z0, standard(0xcbc7bd, 0.95), (zone.x0 + zone.x1) / 2, (floor + GRASS - 0.1) / 2, (zone.z0 + zone.z1) / 2))
  group.add(box(north - south, 0.02, east - west, standard(0x6b4630, 1), (north + south) / 2, floor + 0.008, (east + west) / 2))
  for (const item of BEDS) bed(group, item, wood, soil, floor)
  // Le treillis : deux panneaux de fers rouillés penchés l'un vers l'autre, au-dessus du long bac.
  const trellis = BEDS[1]
  const rust = standard(0x7a4a32, 0.8, 0.3)
  for (const side of [-1, 1]) {
    const panel = wirePanel(2.4, 1.3, 0.15, 0.15, 0.007, rust)
    panel.position.set(house[1] + trellis.north + side * 0.45, floor + trellis.tall, house[2] - trellis.west + POTAGER_SHIFT)
    panel.rotation.z = side * 0.35
    group.add(panel)
  }
  // Le local des cuves à eau : un claustra en équerre (un grand pan le long de z, un retour le long de x), décalé de 1,5 m vers le cerisier (l'est) et de 1 m vers le garage (le sud) ; dans l'équerre, deux cuves
  // cubiques d'un mètre côte à côte. Le coin de l'équerre est (`cornerX`, `cornerZ`) ; les cuves sont dans le quart qui va vers la maison et vers le portail.
  const [cornerX, cornerZ] = [house[1] - 0.15, house[2] - 7.3 + POTAGER_SHIFT + 1.5]
  const slats = standard(woodTexture(0xcda878, 223), 0.85)
  // Le local est sur ce même terrain surélevé : le claustra et les cuves sont à la hauteur de la terrasse.
  screen(group, [cornerX, cornerZ - 2.2], [cornerX, cornerZ], slats, floor)
  screen(group, [cornerX - 1.2, cornerZ], [cornerX, cornerZ], slats, floor)
  for (const side of [0, 1]) waterTank(group, cornerX - 0.55, cornerZ - 0.6 - side * 1.05, floor)
}

/**
 * La fenêtre enterrée de la cave, sous la chambre d'invité, dans la façade nord (celle de la fenêtre de la salle de bain) : une fenêtre blanche à lames dans le
 * soubassement, une cour anglaise bordée de béton devant elle, un grillage vert posé en biais dessus, et la dalle de béton qui la couvrait, couchée à côté.
 */
export const lightWell = (group: THREE.Group): void => {
  const face = SITE.house[1] - BASE.setback
  const z = (REST.west + REST.guestEast) / 2
  const well = { wide: 1.5, deep: 0.5, wall: 0.08 }
  const concrete = standard(0xb9b6ad, 0.95)
  const white = standard(0xf1efe8, 0.6)
  // La bordure (trois côtés, le quatrième est le mur) et le fond clair de la cour.
  group.add(box(well.wall, 0.07, well.wide + well.wall * 2, concrete, face + well.deep + well.wall / 2, GRASS + 0.03, z), box(well.deep, 0.006, well.wide, standard(0xdad8d2, 0.9), face + well.deep / 2, GRASS + 0.004, z))
  for (const side of [-1, 1]) group.add(box(well.deep, 0.07, well.wall, concrete, face + well.deep / 2, GRASS + 0.03, z + side * (well.wide / 2 + well.wall / 2)))
  // La fenêtre : un cadre blanc et ses lames.
  group.add(box(0.03, 0.34, 1.1, white, face + 0.015, GRASS + 0.2, z))
  for (let slat = 0; slat < 8; slat += 1) group.add(box(0.012, 0.028, 1, standard(0xdedcd5, 0.6), face + 0.034, GRASS + 0.06 + slat * 0.04, z))
  // Le grillage vert, du fond de la cour au mur.
  const mesh = wirePanel(1.3, 0.62, 0.05, 0.1, 0.004, standard(0x2f6b4f, 0.6, 0.3))
  mesh.position.set(face + 0.3, GRASS + 0.01, z)
  mesh.rotation.z = 0.45
  group.add(mesh)
  // La dalle qui couvrait la cour, posée par terre le long de la bordure.
  group.add(box(0.4, 0.05, 2, standard(0xcfcdc6, 0.95), face + well.deep + well.wall + 0.3, GRASS + 0.025, z + 0.2))
}
