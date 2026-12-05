import { CLIP_WAIT_SECONDS } from '@/components/CameraCard/constants'
import type { EventRow } from '@/types'

/**
 * Les caméras que le scan de Claude ne regarde jamais (les perruches : `--skip` de `remote/scan/house-claude-live.service`, à changer des deux côtés) :
 * leurs clips sont montrés tout de suite, même en cours.
 */
export const CLAUDE_SKIPPED_CAMERAS: readonly string[] = ['voliere-interieur', 'voliere-exterieur']
/**
 * Un clip fini depuis plus longtemps est montré même pas regardé : les clips d'avant la marque (1er déc 2026), et tous les clips quand le scan est en panne ou coupé
 * (sinon ils resteraient cachés pour toujours). En temps normal, un clip est regardé 1 à 3 min après sa fin, un peu plus quand plusieurs arrivent ensemble.
 */
export const CLAUDE_WAIT_SECONDS = 15 * 60

/**
 * Le clip se montre dans la WebApp (frise, mosaïque, warnings de la vue 3D, compteurs) : une fois **regardé par Claude** (`checked` de House API ; jamais un clip qu'il dit
 * vide, qui va être supprimé), repéré, sauvegardé (dont les clips enregistrés à la main) ou si le scan ne le regardera jamais (caméra des perruches ; depuis le 1er déc 2026
 * il regarde toutes les couleurs : orange, violet, bleu, vert, `IGNORED` vide de `remote/scan/claude-scan.py`), ou fini depuis plus de `CLAUDE_WAIT_SECONDS`. **Jamais** montré : un événement fini depuis plus de `CLIP_WAIT_SECONDS` sans clip (il n'en aura jamais). Un mouvement **en cours** ne se montre pas (sauf sur les caméras des perruches) :
 * le direct le montre déjà, et son clip peut encore devenir bleu, vert ou vide. `now` : secondes depuis 1970.
 */
export const isClipShown = (event: EventRow, now: number): boolean => {
  // Fini depuis plus de `CLIP_WAIT_SECONDS` et toujours sans clip : il n'en aura jamais (mode pluie ou brouillard, réglage de la caméra), rien à voir derrière le bloc.
  if (!event.clip && event.ended_at !== null && now - event.ended_at > CLIP_WAIT_SECONDS) return false
  if (CLAUDE_SKIPPED_CAMERAS.includes(event.camera)) return true
  // De la pluie (bleu) que Claude n'a rien repéré dedans : sans intérêt, jamais montrée (une personne ou un animal sous la pluie, eux, sont repérés).
  if (event.label === 'rain' && !event.claude && !event.saved) return false
  if (event.checked === true || !!event.claude || event.saved) return true
  if (event.ended_at === null) return false
  return now - event.ended_at >= CLAUDE_WAIT_SECONDS
}

/** Les événements montrés (`isClipShown`), dans le même ordre ; la même liste quand rien n'est caché (pas de rendu de plus). */
export const shownClips = (events: EventRow[], now: number): EventRow[] => {
  const shown = events.filter((event) => isClipShown(event, now))
  return shown.length === events.length ? events : shown
}
