// Les alertes du chat IA : un clip où le scan du mini PC (`remote/scan/`) voit une personne ou un animal qui n'est pas un chat devient un
// message de la conversation (`aiChatStore.notify`), avec un lien vers le clip. Les chats passent tous les jours : ils restent dans
// « Repérés par Claude » (onglet Caméras), sans alerte.
import type { ClaudeKind } from './claudeClipsStore.ts'

/** Un chat (ou un chaton), d'après la note courte du scan (« chat roux », « deux chats »). */
export const isCatNote = (note: string): boolean => /\b(chat|chats|chatte|chattes|chaton|chatons)\b/i.test(note)

/** L'instant et la caméra d'un clip, tirés de son identifiant (`1796114472.615-potager`) ; null s'il n'a pas cette forme. */
export const clipOfId = (id: string): { at: number; camera: string } | null => {
  const match = /^(\d+)(?:\.\d+)?-([a-z0-9-]+)$/.exec(id)
  return match ? { at: Number(match[1]), camera: match[2] } : null
}

const KIND_TEXT: Record<ClaudeKind, string> = { person: '👤 Personne', animal: '🐾 Animal' }

/** Le message d'alerte, ou null pour un chat (ou un identifiant inattendu). */
export const alertOf = (id: string, kind: ClaudeKind, note: string, timeZone = 'Europe/Paris'): string | null => {
  const clip = clipOfId(id)
  if (!clip || (kind === 'animal' && isCatNote(note))) return null
  const time = new Date(clip.at * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone })
  const seen = note.trim() || (kind === 'person' ? 'une personne' : 'un animal')
  return `🚨 **${KIND_TEXT[kind]} · ${clip.camera} · ${time}** : ${seen}. [Voir le clip](house:clip/${clip.camera}/${id}?at=${clip.at})`
}
