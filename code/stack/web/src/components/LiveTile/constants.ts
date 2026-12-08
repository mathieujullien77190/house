import type { MotionKind } from '@/components/House3D/warnings'
/** Le nom sous la vignette : celui de la caméra, sans préfixe. */
export const NAME_PREFIX = ''
export const OFF_TEXT = 'Caméra éteinte'
export const STARTING_TEXT = 'Caméra en démarrage…'
export const NO_IMAGE_TEXT = 'Direct indisponible : go2rtc ne répond pas.'
export const CAPTION_OFF = 'Éteinte'
export const CAPTION_STARTING = 'Démarrage…'
export const LAST_EVENT_PREFIX = 'Dernier : '
export const NO_EVENT_TEXT = 'Aucun événement'
export const READ_TEXT = 'Lu ✓'
export const UNREAD_TEXT = 'Non lu'
export const READ_CLASS = 'ml-auto shrink-0 text-muted'
export const UNREAD_CLASS = 'ml-auto shrink-0 rounded-full px-2 py-0.5 text-[0.7rem] font-semibold'
/** La couleur du tag « Non lu » : celle du mouvement (les mêmes que les warnings de la vue 3D et les blocs de la frise) ; texte noir sur les couleurs claires. */
export const UNREAD_TONES: Record<MotionKind, string> = {
  person: 'bg-[#ef4444] text-white',
  bird: 'bg-[#22d3ee] text-black',
  cat: 'bg-[#facc15] text-black',
  animal: 'bg-[#8b5a2b] text-white',
  other: 'bg-[#e879f9] text-black',
  eyes: 'bg-[#a855f7] text-white',
  motion: 'bg-[#ff9a1f] text-black',
}
export const EVENT_TEXT_CLASS = 'min-w-0 truncate'
