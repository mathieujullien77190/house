/**
 * Peut-on déplacer les icônes de caméra (glisser) et les retirer (clic droit) ? **Non pour l'instant** : les places sont figées, un clic ouvre seulement la caméra. Passer à `true` pour pouvoir
 * de nouveau les placer.
 */
export const MARKERS_EDITABLE = false
export const OPEN_PREFIX = 'Ouvrir la caméra '
/** Le glisser ne commence qu'au-delà de cette distance (pixels) : en dessous, c'est un clic. */
export const DRAG_DISTANCE = 5
/** La couche qui couvre l'image : ses repères sont placés en parts de sa taille. */
export const LAYER_CLASS = 'absolute inset-0'
/** Un repère : juste le dessin d'un appareil photo (sans cadre), centré sur sa place, avec une ombre pour rester lisible sur l'image ; on l'attrape au doigt comme à la souris (sans que la page défile). */
export const MARKER_CLASS =
  'pointer-events-auto absolute left-[var(--x)] top-[var(--y)] max-lg:left-[clamp(1rem,var(--x),calc(100%-1rem))] max-lg:top-[clamp(1rem,var(--y),calc(100%-1rem))] -translate-x-1/2 -translate-y-1/2 touch-none select-none leading-none drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]'
/** Le curseur d'un repère : la main qui attrape quand on peut le déplacer, la main qui clique sinon. */
export const MARKER_MOVABLE_CLASS = 'cursor-grab active:cursor-grabbing'
export const MARKER_FIXED_CLASS = 'cursor-pointer'
/** Un repère de caméra inactive (éteinte) : grisé mais cliquable (on l'ouvre pour la rallumer). */
export const MARKER_INACTIVE_CLASS = 'cursor-pointer opacity-40'
/**
 * L'orientation (degrés, sens horaire) du dessin de chaque autre caméra, vue depuis une caméra : l'icône de base regarde à droite, donc 90 la fait regarder vers le bas, 270 vers le haut, 180 vers la gauche.
 * Clé : la caméra qu'on regarde, puis la caméra du repère. Un repère absent n'est pas tourné.
 */
export const MARKER_ROTATIONS: Record<string, Record<string, number>> = {
  'voliere-toit': { 'salon-de-jardin': 180, 'voliere-exterieur': 90, 'voliere-interieur': 270 },
  'voliere-interieur': { 'salon-de-jardin': 180, 'voliere-exterieur': 90 },
  'voliere-exterieur': { 'voliere-toit': 90, 'voliere-interieur': 90 },
  'salon-de-jardin': { 'voliere-exterieur': 270, 'voliere-toit': 90, 'voliere-interieur': 90, potager: 45 },
  pommier: { 'voliere-toit': 180, 'pommier-inverse': 90 },
  'pommier-inverse': { pommier: 90 },
  potager: { 'salon-de-jardin': 180 },
  portail: { 'pommier-inverse': 180, pommier: 90 },
}
