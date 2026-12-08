import type { AnimatedPlan } from './script'
import type { Spots } from './spots'

/** Les oiseaux animés : leurs modèles viennent des données générées (`data.ts`). */
export type AnimatedKind = 'sparrow' | 'greatTit' | 'crestedTit' | 'goldfinch' | 'pigeon' | 'fox'

/** Les animations d'un animal, par leur rôle (`sing` : le chardonneret ; `takeoff` : le pigeon ; `turn` : le renard). */
export type ClipName = 'idle' | 'lean' | 'peck' | 'sing' | 'walk' | 'takeoff' | 'fly' | 'glide' | 'land' | 'turn'

export interface MeshData {
  name: string
  position: string
  normal: string
  uv: string
  skinIndex: string
  skinWeight: string
  index: string
}

/** Les données générées : les palettes, chaque oiseau (ses os : parent −1 à la racine, `rest` : position, quaternion, échelle au repos ; ses maillages ; le nom de l'animation de chaque rôle) et les animations. */
export interface BirdData {
  textures: Record<string, { width: number; height: number; data: string }>
  birds: Record<AnimatedKind, { palette: string; bones: { name: string; parent: number; rest: number[] }[]; meshes: MeshData[]; clips: Partial<Record<ClipName, string>> }>
  /** `tracks` : les pistes (`from` : 0 position, 3 quaternion, 7 échelle ; une seule valeur si elle ne change pas) ; `visible` : les maillages montrés, image par image. */
  clips: Record<string, { length: number; tracks: { bone: string; from: number; data: string }[]; visible: Record<string, string> }>
}

export type Posture = 'sit' | 'lie'

/** Un instant d'une animation : son rôle et son temps (s). */
export interface Frame {
  clip: ClipName
  t: number
}

/** La pose d'un oiseau : une animation, mêlée à une autre de la part `mix` (0 à 1), et le tassement du repos (0 à 1). */
export interface AnimatedPose {
  from: Frame
  to: Frame
  mix: number
  rest: number
  /** Penché en avant en plus de l'animation (0 à 1) : un petit oiseau qui picore. */
  stoop?: number
  /** Le coup de bec : devant à droite (−1), droit devant (0) ou devant à gauche (1). */
  aside?: number
  /** En vol : le corps incliné selon la trajectoire (rad, positif : le nez vers le bas). */
  pitch?: number
  /** Une posture ajoutée à l'animation (le renard : assis, couché), et sa part (0 à 1). */
  posture?: { kind: Posture; share: number }
}

/** La vie d'un oiseau dans ce jardin, tirée avec `draw` ; null si le jardin n'a pas ce qu'il lui faut. */
export type Planner = (spots: Spots, draw: () => number) => AnimatedPlan | null
