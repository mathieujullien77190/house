import { ANIMALS } from './animals'
import { CONNECTED } from './connected'
import { FURNITURE, HOUSE, KITCHEN, LANTERN } from './indoor'
import { OUTDOOR } from './outdoor'
import { BEDROOMS, LAMPS, LIVING, PICTURE_ENTRIES, SHELVES } from './rooms'
import type { Entry } from './types'

/** Tous les objets de la galerie, par rayon, dans l'ordre de la liste : le premier est montré à l'ouverture. */
export const CATALOG: Entry[] = [...ANIMALS, ...KITCHEN, ...SHELVES, ...FURNITURE, ...LIVING, ...BEDROOMS, ...LAMPS, LANTERN, ...PICTURE_ENTRIES, ...CONNECTED, ...HOUSE, ...OUTDOOR]
