import type { Entry } from '@/gallery/catalog'
import type { Category } from './types'

/** Les objets rangés par rayon, dans l'ordre où ils viennent. */
export const categoriesOf = (entries: Entry[]): Category[] => {
  const categories: Category[] = []
  for (const { id, name, category } of entries) {
    let found = categories.find((item) => item.name === category)
    if (!found) categories.push((found = { name: category, items: [] }))
    found.items.push({ id, name })
  }
  return categories
}
