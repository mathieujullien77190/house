import type { BirdKind } from './types'

/** Chaque espèce : son nom et sa longueur réelle (m), bec à queue ; l'échelle de l'oiseau est son rapport à la longueur de son modèle. */
export const SPECIES: Record<BirdKind, { name: string; length: number }> = {
  sparrow: { name: 'Moineau', length: 0.15 },
  greatTit: { name: 'Mésange charbonnière', length: 0.14 },
  crestedTit: { name: 'Mésange huppée', length: 0.12 },
  goldfinch: { name: 'Chardonneret', length: 0.13 },
  pigeon: { name: 'Pigeon ramier', length: 0.4 },
  fox: { name: 'Renard', length: 0.85 },
}

/** Les oiseaux du jardin, dans l'ordre : deux moineaux, deux mésanges (charbonnière, huppée), un chardonneret, un pigeon ramier, et le renard. */
export const FLOCK: BirdKind[] = ['sparrow', 'sparrow', 'greatTit', 'crestedTit', 'goldfinch', 'pigeon', 'fox']

/** Une branche où se poser : au moins 18 cm à plat, pas trop raide (longueur / longueur à plat), ni trop fine (rayon moyen, m). */
export const PERCH = { flat: 0.18, slope: 1.7, thin: 0.011 }

/** L'écart entre les graines du hasard de deux oiseaux. */
export const SEED_STEP = 7919
