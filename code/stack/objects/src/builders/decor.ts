import { lib } from './tag'
import * as THREE from 'three'
import { decorMaterials, type DecorMaterials } from './materials'
import { box, cylinder, seeded, standard } from './primitives'

// Le décor : les cadres et les étagères garnies.

export interface FramedPictureOptions {
  wide: number
  tall: number
  /** La matière du cadre ; `null` : l'image seule, sans cadre. */
  frame?: THREE.Material | null
  /** L'épaisseur du cadre, et la place de son milieu devant le mur (l'origine). */
  depth?: number
  at?: number
  /** La place de l'image devant le mur, et sa taille. */
  imageAt?: number
  image?: [number, number]
  /** Le fond clair entre le cadre et l'image, à la taille de l'image, et sa place devant le mur. */
  mat?: THREE.Material | null
  matAt?: number
}

/** Un tableau accroché, tourné vers +z : l'origine est sur le mur, au milieu de l'image. `picture` : la matière de l'image. */
export const framedPicture = lib((picture: THREE.Material, { wide, tall, frame = null, depth = 0.02, at = depth / 2, imageAt = 0.022, image = [wide, tall], mat = null, matAt = 0.021 }: FramedPictureOptions): THREE.Group => {
  const group = new THREE.Group()
  if (frame) group.add(box(wide, tall, depth, frame, 0, 0, at))
  if (mat) group.add(box(image[0], image[1], 0.004, mat, 0, 0, matAt))
  const face = new THREE.Mesh(new THREE.PlaneGeometry(image[0], image[1]), picture)
  face.position.set(0, 0, imageAt)
  group.add(face)
  return group
})

/**
 * L'étagère au thé : un ficus dans son pot blanc à bande bleue, puis le service japonais (une théière crème à anse noire et quatre gobelets, deux rouges
 * et deux crème). Origine sur l'étagère.
 */
export const teaShelf = lib((m: Pick<DecorMaterials, 'white' | 'plant' | 'black' | 'red'> = decorMaterials(), { seed = 19 }: { seed?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const cream = standard(0xeee6d2, 0.6)
  group.add(cylinder(0.075, 0.06, 0.13, m.white, -0.3, 0.065, 0), cylinder(0.077, 0.066, 0.04, standard(0x3f7fb5, 0.7), -0.3, 0.03, 0))
  const leaves = seeded(seed)
  for (let leaf = 0; leaf < 14; leaf += 1) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05 + leaves() * 0.03, 8, 6), m.plant)
    ball.position.set(-0.3 + (leaves() - 0.5) * 0.24, 0.2 + leaves() * 0.2, (leaves() - 0.5) * 0.12)
    group.add(ball)
  }
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), cream)
  pot.scale.y = 0.85
  pot.position.set(0.2, 0.065, 0)
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.005, 6, 20, Math.PI), m.black)
  handle.position.set(0.2, 0.1, 0)
  group.add(pot, handle, cylinder(0.012, 0.016, 0.05, cream, 0.12, 0.09, 0), cylinder(0.02, 0.02, 0.015, cream, 0.2, 0.135, 0))
  const cups: [number, number, THREE.Material][] = [
    [0.03, -0.02, cream],
    [0.08, 0.04, m.red],
    [0.33, 0.04, m.red],
    [0.39, -0.02, cream],
  ]
  for (const [x, z, material] of cups) group.add(cylinder(0.03, 0.026, 0.07, material, x, 0.035, z))
  return group
})

/** L'étagère aux grès : une coupe en bois à anse (deux citrons dedans), des gobelets et de petits godets, un grand plat appuyé au mur et un pichet. Origine sur l'étagère. */
export const potteryShelf = lib((m: Pick<DecorMaterials, 'woodOld' | 'woodDark'> = decorMaterials()): THREE.Group => {
  const group = new THREE.Group()
  const stone = standard(0xd9c9a8, 0.8)
  const glaze = standard(0xc98a4a, 0.8)
  group.add(cylinder(0.15, 0.11, 0.07, m.woodOld, -0.36, 0.035, 0), box(0.04, 0.2, 0.04, m.woodDark, -0.36, 0.14, 0))
  for (const side of [-1, 1]) {
    const lemon = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), standard(0xe8c63a, 0.7))
    lemon.position.set(-0.36 + 0.08 * side, 0.08, 0.01)
    group.add(lemon)
  }
  for (const [index, x] of [-0.12, -0.02, 0.06, 0.16, 0.27].entries()) {
    group.add(cylinder(0.035, 0.022, 0.07, index % 2 === 0 ? stone : glaze, x, 0.055, -0.02), cylinder(0.02, 0.025, 0.02, stone, x, 0.01, -0.02))
  }
  for (const x of [-0.13, -0.04, 0, 0.04]) group.add(cylinder(0.018, 0.014, 0.035, glaze, x, 0.018, 0.05))
  const plate = cylinder(0.13, 0.13, 0.012, stone, 0.34, 0.135, -0.07, 24)
  plate.rotation.x = Math.PI / 2 - 0.15
  const ring = cylinder(0.07, 0.07, 0.014, glaze, 0.34, 0.135, -0.069, 24)
  ring.rotation.x = Math.PI / 2 - 0.15
  const jug = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), stone)
  jug.position.set(0.46, 0.06, 0)
  group.add(plate, ring, jug, cylinder(0.03, 0.04, 0.07, stone, 0.46, 0.13, 0), cylinder(0.061, 0.061, 0.02, glaze, 0.46, 0.05, 0))
  return group
})

/**
 * Un puzzle accroché sans cadre : son image, quatre équerres de bois aux coins et quatre baguettes au milieu des bords. Origine au milieu, contre le mur,
 * tourné vers +z.
 */
export const pinnedPuzzle = lib((picture: THREE.Material, { wide = 0.5, tall = 0.7, wood = standard(0x8a5434, 0.7) }: { wide?: number; tall?: number; wood?: THREE.Material } = {}): THREE.Group => {
  const group = new THREE.Group()
  const face = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), picture)
  face.position.z = 0.003
  group.add(face)
  // Une équerre aux bouts en biais, dessinée pour le coin haut gauche : les trois autres sont tournées d'un quart de tour.
  const [arm, band] = [0.074, 0.02]
  const shape = new THREE.Shape(
    [
      [0, 0],
      [arm, 0],
      [arm - band, -band],
      [band, -band],
      [band, band - arm],
      [0, -arm],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  )
  const corner = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false })
  const [right, up] = [wide / 2 + 0.012, tall / 2 + 0.012]
  for (const [x, y, turn] of [[-right, up, 0], [-right, -up, 1], [right, -up, 2], [right, up, 3]]) {
    const piece = new THREE.Mesh(corner, wood)
    piece.position.set(x, y, 0)
    piece.rotation.z = (turn * Math.PI) / 2
    group.add(piece)
  }
  for (const side of [-1, 1]) group.add(box(0.104, band, 0.006, wood, 0, side * (up - band / 2), 0.003), box(band, 0.104, 0.006, wood, side * (right - band / 2), 0, 0.003))
  return group
})
