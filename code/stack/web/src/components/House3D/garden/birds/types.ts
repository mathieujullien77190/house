import type * as THREE from 'three'

import type { PerchTag, RoofMark } from '@/components/House3D/garden/perches'
import type { AnimatedKind } from './animated/types'

/** Les espèces du jardin : les oiseaux animés (`animated/`), et le pic épeiche (sur le corps commun, peint et coiffé d'après son allure). */
export type BirdKind = AnimatedKind | ModelKind
/** Les espèces bâties sur le corps commun (`model.ts`). */
export type ModelKind = 'woodpecker'

/**
 * L'allure d'une espèce : la couleur du corps et ses taches (des formes en pixels de l'image de profil, peintes dans l'ordre), un trait éventuel sous la face, l'œil
 * (son centre, puis [rayon x, rayon y, couleur] du tour et de la pupille), le bec (sa place, son rayon, celui de son bout arrondi (0 : pointu), sa longueur, son inclinaison, son aplatissement, le recul et la
 * hauteur de sa charnière), une huppe éventuelle (des formes extrudées sur la tête), les ailes (leur fond et leurs deux barres), la queue (sa couleur et ses plumes : [écart, ouverture, chute] de chacune, leur épaisseur, leur arrondi, leur longueur relative), les pattes.
 */
export interface Look {
  base: number
  patches: [number[][], number][]
  line: number | null
  eye: { at: number[]; rim: [number, number, number]; pupil: [number, number, number] }
  beak: { at: number[]; radius: number; blunt: number; length: number; tilt: number; flat: number; hinge: number; rise: number; color: number }
  crest: { color: number; shapes: { points: number[][]; depth: number; bevel: number; z: number }[] } | null
  wing: { base: number; stripes: number | null }
  tail: { color: number; feathers: number[][]; depth: number; bevel: number; long: number }
  leg: number
}

/** Un doigt : ses deux phalanges, sa demi-longueur, et sa part en travers d'une branche sous le pied. */
export interface Toe {
  p1: THREE.Group
  p2: THREE.Group
  len: number
  across: number
}

/** Une patte : le groupe qui pivote à la hanche, son pied (contre-tourné pour rester à plat), ses doigts, la hauteur de repos de la hanche. */
export interface Leg {
  hip: THREE.Group
  foot: THREE.Group
  toes: Toe[]
  y: number
}

/** Un oiseau et ses articulations. `turnHead` tord le cou (lacet, tangage) ; `setEye` ouvre ou ferme l'œil (1 grand ouvert, 0 fermé) ; `tip` : le bout du bec, dans le repère de la tête. */
export interface BirdModel {
  bird: THREE.Group
  body: THREE.Group
  head: THREE.Group
  tip: THREE.Vector3
  wings: THREE.Group[]
  tail: THREE.Group
  upper: THREE.Group
  jaw: THREE.Group
  legs: Leg[]
  turnHead: (yaw: number, pitch: number) => void
  setEye: (open: number) => void
}

/**
 * Ce que fait un oiseau à un instant : une horloge par geste (0 = au repos : marche, tête, queue, se pencher, picorer, chanter, ailes, clignement) et la pose demandée
 * par son plan (accroupi avant un saut, pattes repliées, ailes qui battent ou planent, virage, sommeil, œil entrouvert, rayon du perchoir serré, agrippé à un tronc,
 * coup de bec contre le bois).
 */
export interface Pose {
  walk: number
  head: number
  tail: number
  tilt: number
  peck: number
  sing: number
  wings: number
  blink: number
  crouch: number
  tuck: number
  flap: number
  glide: number
  bank: number
  sleep: number
  peek: number
  grip: number
  /** Agrippé à un tronc (0 à 1), et jusqu'où le bec est lancé contre le bois (0 à 1). */
  cling: number
  knock: number
  /** L'horloge des battements d'ailes. */
  t: number
}

/** Un vol : sa courbe (`s` de 0 à 1), sa durée, s'il est assez long pour planer, et le côté où il s'écarte (1 ou −1). */
export interface Arc {
  path: (s: number) => THREE.Vector3
  dur: number
  glide: boolean
  dir: number
}

/**
 * Un perchoir : un tronçon presque à plat (repère de la scène, en mètres), ses rayons, le cap d'un oiseau posé en travers, sa pente (longueur / longueur à plat).
 * `marked` : un endroit marqué du jardin (câble, pergola, table, poubelle, jardinière), pas une branche ; `wire` : le fil électrique ; `tag` : la pergola ou la table.
 */
export interface Perch {
  a: THREE.Vector3
  b: THREE.Vector3
  ra: number
  rb: number
  heading: number
  slope: number
  marked: boolean
  wire: boolean
  tag: PerchTag | null
}

/** Un tronc (ou un tronçon de tronc) : son pied, son haut (repère de la scène, en mètres) et ses rayons. */
export interface Trunk {
  a: THREE.Vector3
  b: THREE.Vector3
  ra: number
  rb: number
}

/** La mangeoire : la matrice de son plateau (centre du fond) dans le repère de la scène, son côté, sa hauteur au-dessus du sol, la hauteur de son rebord au-dessus du fond et son épaisseur. */
export interface Feeder {
  matrix: THREE.Matrix4
  side: number
  above: number
  rim: number
  wall: number
}

/** Les lieux du jardin où vivent les oiseaux : les perchoirs, les troncs, le toit de la cage (null s'il n'y en a pas), la mangeoire (null s'il n'y en a pas). */
export interface Places {
  perches: Perch[]
  roof: RoofMark | null
  trunks: Trunk[]
  feeder: Feeder | null
}

/** Où est un oiseau à un instant : sa place (ses pieds), son cap, et sa pose. */
export interface Moment {
  at: THREE.Vector3
  heading: number
  pose: Pose
}

/** Le plan d'un oiseau : `at(t)` dit où il est et ce qu'il fait à l'instant `t` (secondes, qui ne reculent pas). */
export interface Plan {
  at: (t: number) => Moment
}

/** Ce qu'il faut pour tirer le plan d'un oiseau : les lieux du jardin, sa taille (mètres par unité du modèle), la graine de son hasard. */
export interface PlanInput {
  places: Places
  scale: number
  seed: number
}

/** Le plan d'une espèce dans ce jardin ; null si le jardin n'a pas ce qu'il lui faut (des branches, des troncs, le fil, la mangeoire). */
export type PlanMaker = (input: PlanInput) => Plan | null

/** Un oiseau de la scène : son espèce, son groupe, où il est (repère de la scène, mis à jour par `update`), et `update(dt)` qui le fait vivre (`dt` en secondes). */
export interface LiveBird {
  kind: BirdKind
  group: THREE.Group
  position: THREE.Vector3
  update: (dt: number) => void
}

/** Les oiseaux du jardin : leur groupe (à ajouter à la scène), chacun d'eux, `update(dt)` qui les fait tous vivre, `show` qui les montre ou les cache. */
export interface Flock {
  group: THREE.Group
  birds: LiveBird[]
  update: (dt: number) => void
  show: (on: boolean) => void
}
