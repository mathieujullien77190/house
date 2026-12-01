import { ARCH_VIEWS } from './architecture'
import { SHUTTER_VIEWS } from './shutters'
import { WIRING } from './wiring'

/** Les schémas en blocs (architecture, volets, volet + clim), par id. */
export const BLOCK_DIAGRAMS = { ...ARCH_VIEWS, ...SHUTTER_VIEWS }

/** Les schémas de câblage, par id. */
export { WIRING }
