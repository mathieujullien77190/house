import type { RangeId } from './types'

const MINUTE = 60
const HOUR = 3600
const DAY = 86400
/** Les raccourcis de fenêtre, en secondes. */
export const RANGES: { id: RangeId; label: string; seconds: number }[] = [
  { id: '10m', label: '10 min', seconds: 10 * MINUTE },
  { id: '1h', label: '1 h', seconds: HOUR },
  { id: '6h', label: '6 h', seconds: 6 * HOUR },
  { id: '24h', label: '24 h', seconds: DAY },
]
/** Bornes du zoom (molette ou clic sur un événement), en secondes. */
export const MIN_WINDOW = 20
export const MAX_WINDOW = 14 * DAY
/** Un cran de molette multiplie ou divise la fenêtre par ce facteur. */
export const WHEEL_FACTOR = 1.25
/** Au clic sur un événement, sa durée occupe cette part de l'axe. */
export const EVENT_FOCUS_SHARE = 0.9
/** Pas de graduation possibles ; on prend le plus petit qui donne au plus MAX_TICKS graduations. */
export const TICK_STEPS = [
  5,
  10,
  30,
  MINUTE,
  2 * MINUTE,
  5 * MINUTE,
  10 * MINUTE,
  15 * MINUTE,
  30 * MINUTE,
  HOUR,
  3 * HOUR,
  6 * HOUR,
  12 * HOUR,
  DAY,
  2 * DAY,
]
export const MAX_TICKS = 12
/** La place qu'un repère de l'axe demande (son étiquette, en pixels) : une frise étroite en porte moins. */
export const TICK_MIN_PX = 70
/** Sur la frise verticale (téléphone), un repère ne demande que la hauteur de son libellé. */
export const TICK_MIN_PX_VERTICAL = 48
export const MIN_TICKS = 2
/** Sans le début réel du clip, le bloc d'un événement commence ce nombre de secondes avant le mouvement : comme le clip, qui garde 5 s d'avant. */
export const MARKER_LEAD_SECONDS = 5
/** Le bloc d'un événement finit ce nombre de secondes après le mouvement : les 5 s d'après du clip et, en moyenne, une demi-tranche de 10 s (le clip finit sur un segment entier). */
export const MARKER_TAIL_SECONDS = 10
/** Largeur minimale d'un événement sur l'axe, en % : un événement court reste cliquable. */
export const MIN_WIDTH = 1.2
/** Deux images à moins de ce délai (secondes) forment une même plage de couverture. */
export const COVERAGE_GAP = 330
/** La fenêtre change vite (glisser, zoom, direct) : on attend ce calme (ms) avant de demander ses événements. */
export const EVENTS_DEBOUNCE_MS = 250
/** En direct, la fenêtre avance sans cesse : images gardées et événements ne sont redemandés que quand elle a avancé d'une dixième de sa durée (10 s au moins). */
export const REFETCH_DIVISOR = 10
export const MIN_REFETCH_SECONDS = 10
/** En deçà de ce déplacement (pixels), un glisser compte pour un clic. */
export const DRAG_THRESHOLD = 4
/** En direct, la fenêtre garde cette part de sa durée à droite de « maintenant » : le futur, vide. */
export const FUTURE_SHARE = 0.5
/** On peut faire glisser le futur jusqu'à centrer « maintenant » : au plus cette part de la fenêtre à droite. */
export const MAX_FUTURE_SHARE = 0.5
/** À moins de cette part de la fenêtre du bord en direct, la fenêtre s'y accroche et suit l'heure. */
export const SNAP_SHARE = 0.02
/** Après un clic sur l'axe, le curseur avance tout seul en temps réel (une seconde par seconde) ; l'image, elle, ne change qu'à chaque image gardée (une toutes les 10 s). */
export const PLAY_INTERVAL_MS = 1000
/** Sans liste d'images connue, l'image est redemandée au plus toutes les 10 secondes (le rythme des images de House Sync). */
export const FALLBACK_IMAGE_SECONDS = 10
/** Le curseur qui avance repousse la fenêtre quand il dépasse cette part de l'axe. */
export const FOLLOW_EDGE = 0.92
/** Le bouton « Direct » zoome sur cette fenêtre (secondes), « maintenant » au centre : on lit les secondes. */
export const NOW_ZOOM_SECONDS = 60
/** En direct, la fenêtre avance au plus à ce rythme (ms) ; une fenêtre courte avance plus souvent, pour que la ligne « maintenant » reste juste. */
export const MAX_REFRESH_MS = 60_000
export const MIN_REFRESH_MS = 1000
/** Plus vite que le temps réel, le curseur avance toutes les `FAST_TICK_MS` ms (au lieu de chaque seconde). */
export const FAST_TICK_MS = 250
/** Un rectangle d'image doit faire au moins ce nombre de pixels : en dessous (fenêtre trop large), pas de rectangles, et un clic zoome. */
export const MIN_FRAME_PX = 10
/** L'écart entre deux images quand on ne le connaît pas encore (une toutes les 10 s). */
export const DEFAULT_FRAME_SECONDS = 10
