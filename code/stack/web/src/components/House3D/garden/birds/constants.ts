import type { BirdKind } from './types'

// Les espèces (nom et longueur réelle) sont dans le paquet `@house/objects`.
export { SPECIES } from '@house/objects/birds/species'

/** Les oiseaux du jardin, dans l'ordre : deux moineaux, deux mésanges (charbonnière, huppée), un chardonneret, un pigeon ramier, et le renard. */
export const FLOCK: BirdKind[] = ['sparrow', 'sparrow', 'greatTit', 'crestedTit', 'goldfinch', 'pigeon', 'fox']

/** Une branche où se poser : au moins 18 cm à plat, pas trop raide (longueur / longueur à plat), ni trop fine (rayon moyen, m). */
export const PERCH = { flat: 0.18, slope: 1.7, thin: 0.011 }

/** L'écart entre les graines du hasard de deux oiseaux. */
export const SEED_STEP = 7919
