import { ANIMALS } from './animals'
import { INDOOR } from './indoor'
import { OUTDOOR } from './outdoor'
import type { Entry } from './types'

/** Tous les objets de la galerie, par rayon. */
export const CATALOG: Entry[] = [...INDOOR, ...OUTDOOR, ...ANIMALS]
