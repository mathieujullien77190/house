export const TITLE_TEXT = 'Claude'
export const INTRO_TEXT =
  'Pose n’importe quelle question sur la maison : le Claude du mini PC lit la doc, le code et la base, et peut lancer ses propres scripts pour trouver la réponse. Il ne modifie rien.'
export const PLACEHOLDER = 'Ta question… (Ctrl+Entrée pour envoyer)'
export const SEND_LABEL = 'Envoyer'
export const CANCEL_LABEL = 'Annuler'
export const LOADING_TEXT = 'Chargement de la conversation…'
export const EMPTY_TEXT = 'Aucun message pour l’instant.'
export const PENDING_TEXT = 'En attente du mini PC…'
export const WORKING_TEXT = 'Claude travaille'
export const RESET_TEXT = 'Nouvelle conversation'
export const SEND_ERROR = 'La question n’a pas pu être envoyée.'
export const BUSY_ERROR = 'Une question est déjà en cours.'
export const READ_ERROR = 'La conversation n’a pas pu être lue.'
export const NOT_CONFIGURED_ERROR = 'L’onglet IA n’est pas configuré sur l’API.'
/** Les dernières étapes montrées sous la question en cours. */
export const SHOWN_STEPS = 6
/** La conversation montre les derniers messages et récaps, par paquets de ce nombre (« Messages plus anciens » en montre d'autres). */
export const PAGE_SIZE = 20
export const MORE_LABEL = 'Messages plus anciens'
export const MORE_CLASS = 'self-center'

/** Relue toutes les 2 s pendant qu'une question est en cours, toutes les 20 s sinon (une question posée d'un autre appareil). */
export const FAST_POLL_MS = 2000
export const SLOW_POLL_MS = 20000

/** Les notes d'un point de récap : un clic note, un second clic sur la même retire la note. */
export const RATINGS = [
  { id: 'interesting', icon: '👍', label: 'Intéressant' },
  { id: 'boring', icon: '👎', label: 'Pas intéressant' },
] as const
/** Sous les points d'un récap : ceux que Claude juge pas intéressants, repliés. */
export const MORE_POINTS_LABEL = 'Voir plus'
export const LESS_POINTS_LABEL = 'Voir moins'
/** En tête d'un récap : sa période (jour ou nuit, date), puis l'heure où Claude l'a écrit. */
export const RECAP_WRITTEN_TEXT = 'Écrit :'
export const RECAP_DATE_CLASS = 'text-[1.05rem] font-semibold first-letter:uppercase'
export const RATE_ERROR = 'La note n’a pas pu être envoyée.'
export const RECAP_CLASS = 'mr-auto flex w-full max-w-full flex-col gap-2 rounded-lg border border-accent/40 bg-card px-3 py-2 text-fg [overflow-wrap:anywhere] lg:max-w-[85%]'
export const RECAP_POINTS_CLASS = 'flex flex-col gap-3'
export const RECAP_POINT_CLASS = 'flex flex-col gap-1 border-t border-line pt-2'
export const RATINGS_CLASS = 'flex flex-wrap gap-1'
export const RATING_CLASS = 'cursor-pointer rounded-full border border-line px-2 py-0.5 text-[0.75rem] text-muted'
export const RATING_ON_CLASS = 'cursor-pointer rounded-full border border-accent bg-accent/15 px-2 py-0.5 text-[0.75rem] text-fg'
/** La fenêtre du chat : le haut (titre, boutons), les messages qui défilent seuls, le champ en bas. */
export const SECTION_CLASS = 'flex h-full min-h-0 flex-col gap-2'
export const SCROLL_CLASS = 'min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1'
export const CLOSE_LABEL = 'Fermer'
export const HEAD_ACTIONS_CLASS = 'flex items-center gap-2'
export const INTRO_CLASS = 'text-[0.85rem] text-muted'
export const LIST_CLASS = 'flex flex-col gap-3'
export const USER_CLASS = 'ml-auto max-w-[85%] rounded-lg bg-accent/15 px-3 py-2 text-fg whitespace-pre-wrap [overflow-wrap:anywhere] lg:max-w-[70%]'
export const ASSISTANT_CLASS = 'mr-auto flex w-full max-w-full flex-col gap-2 rounded-lg border border-line bg-card px-3 py-2 text-fg [overflow-wrap:anywhere] lg:max-w-[85%]'
export const ERROR_BUBBLE_CLASS = 'mr-auto max-w-full rounded-lg border border-danger px-3 py-2 text-danger whitespace-pre-wrap [overflow-wrap:anywhere]'
export const META_CLASS = 'text-[0.72rem] text-muted'
export const META_USER_CLASS = 'ml-auto text-[0.72rem] text-muted'
export const RESET_CLASS = 'my-2 flex items-center gap-2 text-[0.75rem] text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line'
export const WORKING_CLASS = 'mr-auto flex max-w-full flex-col gap-1 rounded-lg border border-dashed border-line px-3 py-2 text-[0.85rem] text-muted'
export const WORKING_HEAD_CLASS = 'flex flex-wrap items-center gap-2'
export const STEP_CLASS = 'truncate text-[0.78rem]'
export const PARAGRAPH_CLASS = 'whitespace-pre-wrap'
export const HEADING_CLASS = 'font-semibold'
export const LIST_ITEMS_CLASS = 'flex list-disc flex-col gap-1 pl-5'
export const CODE_BLOCK_CLASS = 'overflow-x-auto rounded-md bg-bg p-2 font-mono text-[0.8rem] whitespace-pre'
/** Un lien d'une réponse (page, clip, image d'une caméra, page web). */
export const LINK_CLASS = 'cursor-pointer font-medium text-accent underline underline-offset-2'
export const CODE_CLASS = 'rounded bg-bg px-1 font-mono text-[0.85em]'
export const FORM_CLASS = 'flex flex-col gap-1 pt-1 pb-[env(safe-area-inset-bottom)]'
/** Le champ et « Envoyer » sur une ligne : le bouton reste au-dessus du clavier du téléphone, avec le champ. */
export const ROW_CLASS = 'flex items-end gap-2'
export const TEXTAREA_CLASS = 'max-h-40 min-w-0 flex-1 resize-none rounded-md border border-line bg-card p-2 text-fg'
export const HEAD_CLASS = 'flex flex-wrap items-center justify-between gap-2'
/** Le champ grandit avec la question, jusqu'à ce nombre de lignes (puis il défile). */
export const MAX_ROWS = 6
/** Pendant que le clavier du téléphone s'ouvre, la page redescend en bas à ces moments (ms après le focus). */
export const KEYBOARD_MS = [150, 350, 700]
export const ERROR_CLASS = 'text-[0.85rem] text-danger'
