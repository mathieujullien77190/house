// Les clips déjà lus (ouverts dans la WebApp) : un document de `house_state`, partagé entre tous les appareils (un clip lu sur le téléphone l'est aussi sur le PC).
// Les plus anciens sont oubliés au-delà de MAX_READ.
import type { DocStore } from './docStore.ts'

const ID = /^[\w.-]+$/

/** Le nombre de clips lus gardés (les plus récents). */
export const MAX_READ = 5000

/** Les clips lus du document ; null s'il existe mais n'a pas la bonne forme (on ne l'écrase jamais). */
const readIds = (file: DocStore): string[] | null => {
  let text: string
  try {
    text = file.read()
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? [] : null
  }
  try {
    const parsed = JSON.parse(text) as { ids?: unknown }
    if (!Array.isArray(parsed.ids)) return null
    return parsed.ids.filter((id): id is string => typeof id === 'string' && ID.test(id))
  } catch {
    return null
  }
}

export const createClipReadStore = (file: DocStore) => ({
  /** Les clips lus (vide si le document manque ou est illisible : l'affichage n'en dépend pas). */
  ids: (): Set<string> => new Set(readIds(file) ?? []),
  /** Marque un clip lu, ou non lu. Refuse un identifiant invalide et d'écraser un document illisible. */
  set: (id: string, read: boolean): void => {
    if (!ID.test(id)) throw new Error('identifiant de clip invalide')
    const current = readIds(file)
    if (current === null) throw new Error('clips lus illisibles : non modifiés')
    const others = current.filter((item) => item !== id)
    if (!read && others.length === current.length) return
    if (read && others.length < current.length) return
    file.write(JSON.stringify({ ids: (read ? [...others, id] : others).slice(-MAX_READ) }))
  },
})

export type ClipReadStore = ReturnType<typeof createClipReadStore>
