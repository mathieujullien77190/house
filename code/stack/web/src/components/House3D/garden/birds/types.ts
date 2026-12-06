import type * as THREE from 'three'

import type { PerchTag, RoofMark } from '@/components/House3D/garden/perches'
import type { AnimatedKind } from './animated/types'

/** Les espèces du jardin : les oiseaux animés (`animated/`) et le renard. */
export type BirdKind = AnimatedKind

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

/** La mangeoire : la matrice de son plateau (centre du fond) dans le repère de la scène, son côté, sa hauteur au-dessus du sol, la hauteur de son rebord au-dessus du fond et son épaisseur. */
export interface Feeder {
  matrix: THREE.Matrix4
  side: number
  above: number
  rim: number
  wall: number
}

/** Les lieux du jardin où vivent les oiseaux : les perchoirs, le toit de la cage (null s'il n'y en a pas), la mangeoire (null s'il n'y en a pas). */
export interface Places {
  perches: Perch[]
  roof: RoofMark | null
  feeder: Feeder | null
}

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
