// La liste des clips sauvegardés, écrite par House API (document `saved-clips` de la table `house_state`), et les clips repérés par Claude pas encore jugés
// (document `claude-clips`, `readClaudePendingIds`) : le ménage n'efface ni les uns ni les autres.
import type { DatabaseSync } from 'node:sqlite'
import { readState } from './houseState.ts'

/**
 * Les identifiants des clips à ne jamais effacer. null quand on ne peut pas en être sûr (base illisible, document abîmé) :
 * l'appelant n'efface alors rien. Un document absent veut dire « aucun clip sauvegardé ».
 */
export const readSavedIds = (db: DatabaseSync): Set<string> | null => {
  let text: string | null
  try {
    text = readState(db, 'saved-clips')
  } catch {
    return null
  }
  if (text === null) return new Set()
  try {
    const parsed = JSON.parse(text) as { ids?: unknown }
    return Array.isArray(parsed.ids) ? new Set(parsed.ids.filter((id): id is string => typeof id === 'string')) : null
  } catch {
    return null
  }
}

/**
 * Les clips repérés par le Claude du mini PC que l'utilisateur n'a pas encore jugés (`decision` null) : ils sont à l'abri du ménage jusqu'à ce qu'il les garde ou les jette.
 * null quand on ne peut pas en être sûr (base illisible, document abîmé) : l'appelant n'efface alors rien. Un document absent veut dire « aucun ».
 */
export const readClaudePendingIds = (db: DatabaseSync): Set<string> | null => {
  let text: string | null
  try {
    text = readState(db, 'claude-clips')
  } catch {
    return null
  }
  if (text === null) return new Set()
  try {
    const parsed = JSON.parse(text) as { clips?: unknown }
    if (typeof parsed.clips !== 'object' || parsed.clips === null) return null
    const pending = Object.entries(parsed.clips as Record<string, unknown>).filter(([, clip]) => typeof clip === 'object' && clip !== null && (clip as { decision?: unknown }).decision == null)
    return new Set(pending.map(([id]) => id))
  } catch {
    return null
  }
}

