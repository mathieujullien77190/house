import type { DocPage } from '@/docs'
import { HASH_PREFIX } from './constants'

/** La page demandée par l'adresse (`#doc/<id>`), sinon la première. */
export const pageFromHash = (hash: string, pages: DocPage[]): DocPage => {
  const id = hash.startsWith(HASH_PREFIX) ? decodeURIComponent(hash.slice(HASH_PREFIX.length)) : ''
  return pages.find((page) => page.id === id) ?? pages[0]
}

/** Les pages voisines dans l'ordre du sommaire. */
export const neighbours = (pages: DocPage[], id: string): { previous?: DocPage; next?: DocPage } => {
  const index = pages.findIndex((page) => page.id === id)
  return { previous: pages[index - 1], next: pages[index + 1] }
}
