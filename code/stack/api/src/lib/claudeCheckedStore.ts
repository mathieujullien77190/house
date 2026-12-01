// Les clips que le scan du mini PC (`remote/scan/`) a regardés, quel que soit ce qu'il y a vu (personne, animal, rien, doute) : le document `claude-checked` de
// `house_state`, `{ids}` (les MAX_CHECKED plus récents). La WebApp ne montre un clip qu'une fois regardé (`web/src/lib/clipShown.ts`), pas un clip qui va être supprimé vide.
// Un clip que le scan n'a pas pu lire (téléchargement, planches, pas de réponse) n'est pas marqué.
import type { DocStore } from './docStore.ts'

const ID = /^[\w.-]+$/

/** Le nombre de clips regardés gardés (les plus récents) : bien plus que les clips d'une journée. */
export const MAX_CHECKED = 5000

/** Les clips regardés du document ; null s'il existe mais n'a pas la bonne forme (on ne l'écrase jamais). */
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

export const createClaudeCheckedStore = (file: DocStore) => ({
  /** Les clips regardés (aucun si le document manque ou est illisible). */
  ids: (): Set<string> => new Set(readIds(file) ?? []),
  /** Le scan a regardé le clip. Déjà marqué : rien n'est réécrit. Refuse un identifiant invalide et d'écraser un document illisible. */
  add: (id: string): void => {
    if (!ID.test(id)) throw new Error('identifiant de clip invalide')
    const current = readIds(file)
    if (current === null) throw new Error('clips regardés illisibles : non modifiés')
    if (current.includes(id)) return
    file.write(JSON.stringify({ ids: [...current, id].slice(-MAX_CHECKED) }))
  },
})

export type ClaudeCheckedStore = ReturnType<typeof createClaudeCheckedStore>

/** Sans document (tests, anciens appels) : aucun clip regardé, rien n'est rangé. */
export const NO_CLAUDE_CHECKED: ClaudeCheckedStore = {
  ids: () => new Set(),
  add: () => {
    throw new Error('clips regardés non configurés')
  },
}
