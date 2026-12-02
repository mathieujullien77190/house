// Les noms des clips sauvegardés (« chat noir et blanc ») : un document de `house_state` (`clip-names`), à part des notes et de la liste des clips sauvegardés. Un nom court par clip, que l'utilisateur
// change quand il veut ; Claude en propose un tant que le clip n'en a pas, remplace seulement le sien, jamais celui de l'utilisateur. Les anciens emoji (`clip-emojis`) ne sont plus lus ni touchés.
import type { DocStore } from './docStore.ts'

const ID = /^[\w.-]+$/

/** La longueur maximale d'un nom, en caractères. */
export const MAX_NAME_LENGTH = 60

/** Un nom propre : sans caractère de contrôle, espaces simples, 60 caractères au plus ; vide s'il n'y a rien. */
export const cleanName = (value: string): string => value.replace(/\p{Cc}/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH).trim()

interface NameEntry {
  text: string
  by: 'user' | 'claude'
}

/** Les noms du fichier ; null s'il existe mais n'a pas la bonne forme (on ne l'écrase jamais : ils seraient perdus). */
const readNames = (file: DocStore): Record<string, NameEntry> | null => {
  let text: string
  try {
    text = file.read()
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? {} : null
  }
  try {
    const parsed = JSON.parse(text) as { names?: unknown }
    if (typeof parsed.names !== 'object' || parsed.names === null || Array.isArray(parsed.names)) return null
    const entries: [string, NameEntry][] = []
    for (const [id, entry] of Object.entries(parsed.names)) {
      const { text: name, by } = (entry ?? {}) as { text?: unknown; by?: unknown }
      if (ID.test(id) && typeof name === 'string' && cleanName(name) !== '') entries.push([id, { text: cleanName(name), by: by === 'claude' ? 'claude' : 'user' }])
    }
    return Object.fromEntries(entries)
  } catch {
    return null
  }
}

export const createClipNamesStore = (file: DocStore) => {
  const write = (names: Record<string, NameEntry>): void => file.write(JSON.stringify({ names }, null, 2))
  return {
    /** Les noms par identifiant de clip (vide si le fichier manque ou est illisible : l'affichage n'en dépend pas). */
    all: (): Record<string, string> => Object.fromEntries(Object.entries(readNames(file) ?? {}).map(([id, entry]) => [id, entry.text])),
    /** L'utilisateur pose le nom d'un clip (il gagne toujours) ; vide ou `null` le retire. Refuse d'écraser un fichier illisible. Rend le nom gardé. */
    set: (id: string, name: string | null): string => {
      if (!ID.test(id)) throw new Error('identifiant de clip invalide')
      const current = readNames(file)
      if (current === null) throw new Error('noms des clips illisibles : non modifiés')
      const text = cleanName(name ?? '')
      const next = { ...current }
      if (text !== '') next[id] = { text, by: 'user' }
      else delete next[id]
      write(next)
      return text
    },
    /** Claude propose un nom : posé si le clip n'en a pas, ou remplace un nom posé par Claude (jamais celui de l'utilisateur ; le même nom ne compte pas). Rend le nom du clip après coup et si celui de Claude a été posé. */
    propose: (id: string, name: string): { name: string; stored: boolean } => {
      if (!ID.test(id)) throw new Error('identifiant de clip invalide')
      const current = readNames(file)
      if (current === null) throw new Error('noms des clips illisibles : non modifiés')
      const text = cleanName(name)
      if (text === '') throw new Error('nom vide')
      if (current[id] && (current[id].by === 'user' || current[id].text === text)) return { name: current[id].text, stored: false }
      write({ ...current, [id]: { text, by: 'claude' } })
      return { name: text, stored: true }
    },
  }
}

export type ClipNamesStore = ReturnType<typeof createClipNamesStore>
