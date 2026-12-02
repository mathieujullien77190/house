import { buildCatalog } from './helpers'

/**
 * Les `README.md` du dossier `docs/` de la racine du dépôt, lus à la compilation : la documentation de House Sync n'a pas d'autre source.
 * En Docker, `docs/` est copié au même endroit relatif (voir `sync/Dockerfile`).
 */
const FILES = import.meta.glob('../../../../../../docs/**/README.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>

export const CATALOG = buildCatalog(FILES)
export type * from './types'
