// La liste des clips sauvegardés, écrite par House API (document `saved-clips` de la table `house_state`), et les clips repérés par Claude (sans ancien jugement « jeter »)
// (document `claude-clips`, `readClaudePendingIds`) : le ménage n'efface ni les uns ni les autres. Et les clips où le scan de Claude n'a rien vu (document
// `claude-empty-clips`, `readClaudeEmptyIds`), que House Sync supprime au tour suivant (`purgeEmptyClips` de clips.ts), sauf les sauvegardés et les repérés (`readClaudeSpottedIds`).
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

/** L'objet `clips` d'un document de `house_state` : {} s'il manque, null s'il est illisible ou mal formé. */
const readClipsDocument = (db: DatabaseSync, key: string): Record<string, unknown> | null => {
  let text: string | null
  try {
    text = readState(db, key)
  } catch {
    return null
  }
  if (text === null) return {}
  try {
    const parsed = JSON.parse(text) as { clips?: unknown }
    return typeof parsed.clips === 'object' && parsed.clips !== null && !Array.isArray(parsed.clips) ? (parsed.clips as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/**
 * Les clips repérés par le Claude du mini PC sans jugement (`decision` null : tous les nouveaux, la WebApp ne les juge plus) : ils sont à l'abri du ménage, gardés.
 * Un ancien `drop` (jeté avant la suppression de la section « Repérés par Claude ») suit le ménage habituel.
 * null quand on ne peut pas en être sûr (base illisible, document abîmé) : l'appelant n'efface alors rien. Un document absent veut dire « aucun ».
 */
export const readClaudePendingIds = (db: DatabaseSync): Set<string> | null => {
  const clips = readClipsDocument(db, 'claude-clips')
  if (!clips) return null
  const pending = Object.entries(clips).filter(([, clip]) => typeof clip === 'object' && clip !== null && (clip as { decision?: unknown }).decision == null)
  return new Set(pending.map(([id]) => id))
}

/** Tous les clips repérés par Claude (une personne ou un animal), même les anciens jetés : jamais supprimés comme « vides ». null si on ne peut pas en être sûr. */
export const readClaudeSpottedIds = (db: DatabaseSync): Set<string> | null => {
  const clips = readClipsDocument(db, 'claude-clips')
  return clips && new Set(Object.keys(clips))
}

/**
 * Les clips où le scan de Claude est sûr de ne rien voir (document `claude-empty-clips`, écrit par House API, `{clips: {<id>: {at, model}}}`) : House Sync les
 * supprime (`purgeEmptyClips`) et ne les recopie plus de l'enregistreur. null si le document est illisible (rien n'est supprimé) ; absent : aucun.
 */
export const readClaudeEmptyIds = (db: DatabaseSync): Set<string> | null => {
  const clips = readClipsDocument(db, 'claude-empty-clips')
  return clips && new Set(Object.keys(clips).filter((id) => /^[\w.-]+$/.test(id)))
}
