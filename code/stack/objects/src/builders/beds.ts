import { lib } from './tag'
import * as THREE from 'three'
import { box, noShadow, standard, woodTexture } from './primitives'

// Les bacs du potager, deux modèles : le bac ordinaire (`raisedBed`, à la taille voulue) et le grand bac à treille (`trellisBed`), plus le treillis de fers en
// chapelle (`rebarTunnel`). L'origine est au sol, au milieu du bac.

/** L'épaisseur des planches d'un bac, leur hauteur, et la largeur du plat qui le coiffe (m). */
const BOARD = { thick: 0.045, tall: 0.095, cap: 0.14 }

/** La taille et les teintes d'un bac : `alongX` et `alongZ` ses côtés, `tall` sa hauteur (m), `dark` une bâche grise (sinon blanche). */
export interface BedOptions {
  alongX?: number
  alongZ?: number
  tall?: number
  dark?: boolean
  color?: number
  /** Les matériaux de la scène, quand plusieurs bacs les partagent. */
  wood?: THREE.Material
  top?: THREE.Material
  soil?: THREE.Material
}

/**
 * Un bac : des planches empilées sur ses quatre côtés, un large plat de bois qui le coiffe (il déborde un peu), une bâche qui dépasse en haut, et la terre dedans.
 * Un grand bac (`big`, d'après photos) : ses planches se croisent aux angles (un rang sur deux s'arrête avant l'angle et laisse voir le montant sombre), deux
 * teintes de bois alternent, et sa bâche descend le long des parois jusqu'à la terre, 12 cm sous le bord.
 */
const bed = (big: boolean, { alongX, alongZ, tall, dark, wood, top: cover, soil }: { alongX: number; alongZ: number; tall: number; dark: boolean; wood: THREE.Material; top: THREE.Material; soil: THREE.Material }): THREE.Group => {
  const group = new THREE.Group()
  const { thick, cap } = BOARD
  const rows = Math.round(tall / BOARD.tall)
  const row = tall / rows
  const other = big ? standard(woodTexture(0xb98c58, 213), 0.85) : wood
  for (let index = 0; index < rows; index += 1) {
    const y = row * (index + 0.5)
    const short = big && index % 2 === 1 ? thick * 2 : 0
    const plank = index % 3 === 1 ? other : wood
    for (const side of [-1, 1]) {
      group.add(box(thick, row - 0.004, alongZ - short, plank, side * (alongX / 2 - thick / 2), y, 0), box(alongX - thick * 2, row - 0.004, thick, plank, 0, y, side * (alongZ / 2 - thick / 2)))
    }
  }
  const liner = standard(dark ? 0x3a3d42 : 0xe6e2d8, 0.9)
  if (big) {
    const post = standard(0x2b2019, 0.95)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) group.add(box(thick - 0.006, tall - 0.01, thick - 0.006, post, sx * (alongX / 2 - thick / 2), tall / 2, sz * (alongZ / 2 - thick / 2)))
  }
  // Où la bâche tombe (au nu du plat pour un grand bac, sinon contre les planches), de combien, et la terre.
  const inset = big ? cap - 0.025 + 0.003 : thick + 0.002
  const sunk = big ? 0.12 : 0.08
  const [linerTall, linerMid] = big ? [sunk + 0.036, tall + 0.036 - (sunk + 0.036) / 2] : [0.09, tall - 0.04]
  for (const side of [-1, 1]) {
    group.add(box(cap, 0.03, alongZ + 0.05, cover, side * (alongX / 2 + 0.025 - cap / 2), tall + 0.015, 0), box(alongX + 0.05 - cap * 2, 0.03, cap, cover, 0, tall + 0.015, side * (alongZ / 2 + 0.025 - cap / 2)))
    group.add(box(0.004, linerTall, alongZ - inset * 2, liner, side * (alongX / 2 - inset), linerMid, 0), box(alongX - inset * 2, linerTall, 0.004, liner, 0, linerMid, side * (alongZ / 2 - inset)))
  }
  group.add(box(alongX - inset * 2 - 0.006, 0.02, alongZ - inset * 2 - 0.006, soil, 0, tall - sunk, 0))
  return group
}

const plankWood = (color: number): THREE.MeshStandardMaterial => standard(woodTexture(color, 211), 0.85)
const earth = (): THREE.MeshStandardMaterial => standard(0x3b2a20, 1)

/** Le bac ordinaire du potager, coiffé de bois grisé par le temps. */
export const raisedBed = lib(({
  alongX = 1.8,
  alongZ = 1,
  tall = 0.45,
  dark = false,
  color = 0xc9a273,
  wood = plankWood(color),
  top = standard(woodTexture(0xd9d4c8, 229), 0.9),
  soil = earth(),
}: BedOptions = {}): THREE.Group => bed(false, { alongX, alongZ, tall, dark, wood, top, soil }))

/** Le grand bac à treille : sa taille, et sa treille (m, depuis le fond du bac). */
export const TRELLIS_BED = {
  alongX: 0.9,
  alongZ: 2,
  tall: 0.85,
  /** De combien les poteaux et les bouts des fers sont en dedans des bords. */
  postInset: BOARD.cap - 0.025 + 0.055,
  /** Les deux hauteurs des bras, et les deux distances des fers aux poteaux. */
  levels: [1.4, 1.93],
  outs: [0.3, 0.62],
}

/**
 * Le grand bac à treille (la maison en a deux, identiques) : le grand bac, deux poteaux plantés aux coins du côté +x, chacun avec deux bras (une paire de lames qui
 * le prend en sandwich) qui avancent au-dessus du bac, soutenus par des jambes de force, et des fers à béton gris d'un bras à l'autre.
 */
export const trellisBed = lib(({
  color = 0xc9a273,
  wood = plankWood(color),
  soil = earth(),
  frame = standard(woodTexture(0xa9773f, 251), 0.8),
  rebar = standard(0x8d9298, 0.5, 0.6),
}: { color?: number; wood?: THREE.Material; soil?: THREE.Material; frame?: THREE.Material; rebar?: THREE.Material } = {}): THREE.Group => {
  const { alongX, alongZ, tall, postInset, levels, outs } = TRELLIS_BED
  const group = bed(true, { alongX, alongZ, tall, dark: true, wood, top: wood, soil })
  const soilTop = tall - 0.12
  const postX = alongX / 2 - postInset
  const [zA, zB] = [-(alongZ / 2 - postInset), alongZ / 2 - postInset]
  for (const z of [zA, zB]) {
    group.add(box(0.09, 2.04 - soilTop, 0.09, frame, postX, (2.04 + soilTop) / 2, z))
    for (const y of levels) {
      for (const lame of [-1, 1]) group.add(box(0.72, 0.07, 0.025, frame, postX - 0.3, y, z + lame * 0.058))
      const brace = box(0.54, 0.07, 0.045, frame, postX - 0.045 - 0.1775, y - 0.035 - 0.2025, z)
      brace.rotation.z = Math.atan2(0.405, -0.355)
      group.add(brace)
    }
  }
  for (const y of levels) for (const out of outs) group.add(noShadow(box(0.012, 0.012, zB - zA + 0.1, rebar, postX - out, y + 0.011, (zA + zB) / 2)))
  return group
})

/** Un panneau de grillage : des fils en long et en travers, debout dans le plan y-z, son bas à l'origine du groupe rendu (on le penche ensuite). */
export const wirePanel = lib((long: number, tall: number, pitchLong: number, pitchTall: number, thick: number, material: THREE.Material): THREE.Group => {
  const panel = new THREE.Group()
  for (let y = 0; y <= tall + 0.001; y += pitchTall) panel.add(box(thick, thick, long, material, 0, y, 0))
  for (let z = -long / 2; z <= long / 2 + 0.001; z += pitchLong) panel.add(box(thick, tall, thick, material, 0, tall / 2, z))
  return panel
})

/** Le treillis en chapelle : deux panneaux de fers rouillés penchés l'un vers l'autre, au-dessus d'un long bac. L'origine est le dessus du bac. */
export const rebarTunnel = lib(({ long = 2.4, tall = 1.3, color = 0x7a4a32 }: { long?: number; tall?: number; color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const rust = standard(color, 0.8, 0.3)
  for (const side of [-1, 1]) {
    const panel = wirePanel(long, tall, 0.15, 0.15, 0.007, rust)
    panel.position.set(side * 0.45, 0, 0)
    panel.rotation.z = side * 0.35
    group.add(panel)
  }
  return group
})
