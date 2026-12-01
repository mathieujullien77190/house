import { FOLDER_TITLES } from './constants'
import { buildCatalog } from './helpers'

/** Les pages, lues une fois au chargement (le texte est compilé dans la page). */
const FILES = import.meta.glob<string>('./pages/**/*.md', { query: '?raw', import: 'default', eager: true })

/** La documentation du système : le sommaire et ses pages. */
export const CATALOG = buildCatalog(FILES, FOLDER_TITLES)

export { filterSections } from './helpers'
export type * from './types'
