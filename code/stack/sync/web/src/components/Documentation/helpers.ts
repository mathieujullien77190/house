import type { DocTarget } from '@/docs'
import { HASH_PREFIX } from './constants'

/** L'adresse d'une page (et d'une ancre) : `#doc/<page>` ou `#doc/<page>#<ancre>`. */
export const hashOf = (id: string, anchor: string): string => `${HASH_PREFIX}${id}${anchor === '' ? '' : `#${anchor}`}`

/** La page et l'ancre d'une adresse `#doc/…` ; toute autre adresse donne l'accueil. */
export const parseHash = (hash: string): DocTarget => {
  if (!hash.startsWith(HASH_PREFIX)) return { id: '', anchor: '' }
  const [id, anchor = ''] = hash.slice(HASH_PREFIX.length).split('#')
  return { id: decodeURIComponent(id), anchor: decodeURIComponent(anchor) }
}
