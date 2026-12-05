export const SECTION_CLASS = 'mt-6'
/** Les actions au-dessus de la vidéo (grand écran) ; la ligne disparaît quand il n'y en a pas (le nom de la caméra est dans le fil d'Ariane). */
export const HEAD_CLASS = 'flex flex-wrap items-center gap-x-4 gap-y-1 empty:hidden'
export const FIGURE_CLASS = 'relative mt-2 max-w-[720px]'
export const WARNING_CLASS = 'my-2 text-[0.85rem] text-danger'

export const EXPAND_LABEL = '⛶ Afficher en grand'
/** Le nom du bouton qui quitte la vue en grand (pour les lecteurs d'écran et l'info-bulle) ; le bouton n'affiche que son icône. */
export const COLLAPSE_LABEL = 'Réduire'
export const COLLAPSE_ICON = '✕'

/**
 * Plein écran : tout l'écran, fond noir. Si l'écran reste en portrait (verrouillage du paysage refusé, iPhone), la
 * vue est posée à plat : largeur et hauteur échangées, tournée d'un quart de tour. `--big-w` et `--big-h` donnent la
 * place réelle au média.
 */
export const EXPANDED_CLASS =
  'fixed inset-0 z-50 m-0 flex overflow-hidden max-w-none items-center justify-center bg-black p-0 [--big-h:100dvh] [--big-w:100dvw] portrait:inset-auto portrait:top-0 portrait:left-0 portrait:h-[100dvw] portrait:w-[100dvh] portrait:origin-top-left portrait:translate-x-[100dvw] portrait:rotate-90 portrait:[--big-h:100dvw] portrait:[--big-w:100dvh]'
/** Plein écran d'un média en portrait (caméra posée de côté) : il reste droit, l'écran n'est pas tourné. */
export const EXPANDED_UPRIGHT_CLASS =
  'fixed inset-0 z-50 m-0 flex overflow-hidden max-w-none items-center justify-center bg-black p-0 [--big-h:100dvh] [--big-w:100dvw]'
/** Le plus grand cadre 16/9 qui tient dans l'écran. */
export const BIG_MEDIA_CLASS = 'w-[min(var(--big-w),calc(var(--big-h)*16/9))]'
/** La zone du média en grand reçoit les gestes : le navigateur ne doit ni défiler ni zoomer la page à sa place. */
export const ZOOM_AREA_CLASS = 'touch-none select-none'
/** Tous les boutons posés sur une vidéo sont des carrés de 32 px (`size-8`, coins `rounded-md`) : réduire, agrandir, retour, son, repères, et « L / 4K » (`Tabs` `tiny`). */
export const COLLAPSE_CLASS =
  'absolute top-3 right-3 z-10 flex size-8 cursor-pointer items-center justify-center rounded-md border border-line bg-card text-[1rem] leading-none text-fg focus-visible:outline-2 focus-visible:outline-accent'

/**
 * L'écran du téléphone (sous 1024 px, vue d'une caméra) : un écran fixe sans défilement, la vidéo sur la moitié du haut,
 * la frise sur la moitié du bas. Les commandes sont posées sur la vidéo ; le bouton retour est fixe en haut à gauche.
 * Le média est le plus grand cadre 16/9 qui tient dans la moitié de l'écran.
 */
export const SCREEN_CLASS = 'fixed inset-0 z-40 flex flex-col bg-bg'
export const SCREEN_VIDEO_CLASS = 'relative m-0 flex h-[50dvh] shrink-0 items-center justify-center overflow-hidden bg-black'
export const SCREEN_MEDIA_CLASS = 'w-[min(100%,calc(50dvh*16/9))]'
/** Média en paysage : la vidéo prend toute la largeur, la boîte a sa hauteur (16/9), sans bande noire ; la frise reprend le reste. */
export const SCREEN_VIDEO_WIDE_CLASS = 'relative m-0 flex aspect-video w-full shrink-0 items-center justify-center overflow-hidden bg-black'
export const SCREEN_MEDIA_WIDE_CLASS = 'w-full'
export const SCREEN_TIMELINE_CLASS = 'min-h-0 flex-1 overflow-hidden px-3 pb-3'
/** Le bouton retour : un petit carré de la taille du bouton du son (32 px) avec un petit triangle centré dedans ; le nom de la caméra reste son étiquette pour les lecteurs d'écran. */
export const BACK_CLASS =
  'fixed left-2 top-2 z-50 flex size-8 cursor-pointer items-center justify-center rounded-md border border-line bg-card text-fg focus-visible:outline-2 focus-visible:outline-accent'
/** Le triangle du bouton retour (pointe à gauche) : un dessin, pas un caractère, pour qu'il soit exactement centré. */
/** Le bouton qui quitte la vue de la caméra (téléphone) : une croix. */
export const BACK_ICON_CLASS = 'size-3 fill-none stroke-current stroke-[1.6] [stroke-linecap:round]'
export const BACK_ICON_PATH = 'M2 2 L8 8 M8 2 L2 8'
/** En haut à droite de la vidéo : qualité du direct ou du clip, alimentation. */
/** Téléphone : les actions (partage, « L / 4K », Claude, caméra suivante) sur une seule ligne en haut à droite, alignées. */
export const OVERLAY_TOP_PHONE_CLASS = 'absolute right-2 top-2 z-10 flex flex-wrap items-start justify-end gap-2'
export const OVERLAY_TOP_CLASS = 'absolute right-2 top-2 z-10 flex flex-col items-end gap-2'
/** En haut à gauche de la vidéo (grand écran) : le rond d'enregistrement. */
export const OVERLAY_TOP_LEFT_CLASS = 'absolute left-2 top-2 z-10'
/** Sur téléphone, à droite du bouton retour (fixe en haut à gauche, 32 px). */
export const OVERLAY_TOP_LEFT_PHONE_CLASS = 'absolute left-12 top-2 z-10'
/** En bas à gauche : les mesures (température), des blocs qui ont chacun leur fond. */
export const OVERLAY_DETAILS_CLASS = 'absolute bottom-2 left-2 z-10'
/** L'heure de la vue en grand : en bas à droite de la vidéo, sans gêner les gestes. */
export const CLOCK_CLASS = 'pointer-events-none absolute right-3 bottom-3 z-10'
/** La couche posée sur toute la vidéo : elle laisse passer les clics (ses enfants se déclarent cliquables). */
export const LAYER_CLASS = 'pointer-events-none absolute inset-0 z-10'
/** Le bouton du son, en bas à droite de la vidéo, à gauche du bouton « Afficher en grand » (grand écran comme téléphone) ; en vue en grand, au-dessus de l'heure. */
export const SOUND_CLASS = 'absolute bottom-2 right-12 z-10'
export const SOUND_SCREEN_CLASS = 'absolute bottom-2 right-12 z-10'
export const SOUND_EXPANDED_CLASS = 'absolute bottom-12 right-3 z-10'
/** En bas à droite : « Afficher en grand ». */
export const SCREEN_EXPAND_CLASS =
  'absolute bottom-2 right-2 z-10 flex size-8 cursor-pointer items-center justify-center rounded-md border border-line bg-card text-[1rem] leading-none text-fg focus-visible:outline-2 focus-visible:outline-accent'
/** « Afficher en grand » sur grand écran : posé sur la vidéo, **en bas à droite** comme sur téléphone. */
export const EXPAND_OVERLAY_CLASS =
  'absolute bottom-2 right-2 z-10 flex size-8 cursor-pointer items-center justify-center rounded-md border border-line bg-card text-[1rem] leading-none text-fg hover:border-accent focus-visible:outline-2 focus-visible:outline-accent'
/** Le bloc de la vidéo (bouton et indicateurs posés dessus) ; un média en portrait est un bloc étroit centré. */
export const MEDIA_BLOCK_CLASS = 'relative'
export const MEDIA_BLOCK_PORTRAIT_CLASS = 'relative mx-auto w-[min(100%,298px)]'
export const SCREEN_EXPAND_ICON = '⛶'
export const SCREEN_WARNING_CLASS = 'absolute inset-x-2 bottom-10 z-10 rounded-md bg-card px-2 py-1 text-center text-[0.8rem] text-danger'
