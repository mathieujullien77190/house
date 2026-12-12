// Les alertes du chat IA : un clip où le scan du mini PC (`remote/scan/`) voit un humain, un autre animal (renard, hérisson, chien…) ou quelque chose
// d'inhabituel (`other`) devient un message de la conversation (`aiChatStore.notify`), avec un lien vers le clip. Les chats et les oiseaux passent
// tous les jours : ils sont seulement gardés et colorés sur la frise, sans alerte.
import type { ClaudeKind } from './claudeClipsStore.ts'

/** Un chat (ou un chaton), d'après la note courte du scan (« chat roux », « deux chats »). */
export const isCatNote = (note: string): boolean => /\b(chat|chats|chatte|chattes|chaton|chatons)\b/i.test(note)

// Les oiseaux qu'on voit au jardin (et le mot « oiseau ») ; mots entiers, accents compris (`\p{L}` : `\b` ne connaît pas les lettres accentuées).
const BIRDS =
  /(?<!\p{L})(oiseaux?|pies?|merles?|pigeons?|moineaux?|mésanges?|rouges?-gorges?|corneilles?|corbeaux?|choucas|tourterelles?|étourneaux?|geais?|perruches?|pinsons?|grives?|fauvettes?|rouges?-queues?|bergeronnettes?|sittelles?|verdiers?|chardonnerets?|pics?|hérons?|canards?|poules?|coqs?|faisans?|buses?|rapaces?|faucons?|chouettes?|hiboux?|mouettes?|goélands?)(?!\p{L})/iu

/** Un oiseau, d'après la note courte du scan (« 2 merles », « pie », « oiseau »). */
export const isBirdNote = (note: string): boolean => BIRDS.test(note)

/**
 * La catégorie d'un clip repéré : un « animal » dont la note dit un chat devient `cat`, un oiseau `bird` (les repérés d'avant les catégories,
 * 1er déc 2026, et l'ancien scan qui n'envoie que `person` ou `animal`) ; les autres catégories ne changent pas.
 */
export const kindOfNote = (kind: ClaudeKind, note: string): ClaudeKind => (kind !== 'animal' ? kind : isCatNote(note) ? 'cat' : isBirdNote(note) ? 'bird' : 'animal')

/** L'instant et la caméra d'un clip, tirés de son identifiant (`1796114472.615-potager`) ; null s'il n'a pas cette forme. */
export const clipOfId = (id: string): { at: number; camera: string } | null => {
  const match = /^(\d+)(?:\.\d+)?-([a-z0-9-]+)$/.exec(id)
  return match ? { at: Number(match[1]), camera: match[2] } : null
}

/**
 * Un humain filmé quand la maison est « présent » (ni « Je pars », ni mode vacances) : quelqu'un de la maison, pas d'alerte. De même pour un clip
 * d'avant le départ, repéré après. `states` : ces deux états ; vide (inconnus), rien n'est tu.
 */
export const isHouseholdClip = (id: string, kind: ClaudeKind, states: { active: boolean; since: number | null }[]): boolean => {
  const clip = clipOfId(id)
  if (kind !== 'person' || !clip || states.length === 0) return false
  return !states.some((state) => state.active && (state.since === null || clip.at >= state.since))
}

/** L'icône et le nom de chaque catégorie dans l'alerte (les mêmes que la WebApp). */
const KIND_TEXT: Record<ClaudeKind, string> = { person: '👤 Humain', bird: '🐦 Oiseau', cat: '🐈 Chat', animal: '🦊 Autre animal', other: '❓ Autre' }
const KIND_DEFAULT: Record<ClaudeKind, string> = { person: 'une personne', bird: 'un oiseau', cat: 'un chat', animal: 'un animal', other: 'quelque chose d’inhabituel' }
/** Pas d'alerte pour ces catégories : ils passent tous les jours. */
const QUIET: ReadonlySet<ClaudeKind> = new Set<ClaudeKind>(['cat', 'bird'])

/** Le message d'alerte, ou null pour un chat, un oiseau (ou un identifiant inattendu). */
export const alertOf = (id: string, kind: ClaudeKind, note: string, timeZone = 'Europe/Paris'): string | null => {
  const clip = clipOfId(id)
  const category = kindOfNote(kind, note)
  if (!clip || QUIET.has(category)) return null
  // La date et l'heure du clip (« 02/12/2026 21:30 ») : l'alerte reste lisible des jours après.
  const time = new Date(clip.at * 1000).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone })
  const seen = note.trim() || KIND_DEFAULT[category]
  return `🚨 **${KIND_TEXT[category]} · ${clip.camera} · ${time}** : ${seen}. [Voir le clip](house:clip/${clip.camera}/${id}?at=${clip.at})`
}
