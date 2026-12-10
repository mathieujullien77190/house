import type { TabId } from '@/types'

export const TITLE = 'House'
export const TABS_LABEL = 'Pages'
/** L'icône de Claude (bouton de la barre, bouton des caméras) : sa couleur. */
export const CLAUDE_ICON_CLASS = 'size-[1.1em] text-[#d97757]'
/** Le bouton de Claude dans la barre (à côté du thème) : l'icône, et le nombre de messages pas vus. */
export const CLAUDE_TITLE = 'Claude'
export const CLAUDE_BUTTON_CLASS = 'inline-flex items-center gap-1'
/** Sur téléphone, le bouton de Claude est dans la barre ; sur grand écran, il flotte en bas à droite (`CLAUDE_FAB_CLASS`), la fenêtre s'ouvre juste au-dessus. */
export const CLAUDE_BAR_CLASS = 'lg:hidden'
export const CLAUDE_FAB_CLASS =
  'fixed right-4 bottom-4 z-50 hidden size-14 cursor-pointer items-center justify-center rounded-full border border-line bg-card shadow-xl lg:flex'
export const CLAUDE_FAB_OPEN_CLASS =
  'fixed right-4 bottom-4 z-50 hidden size-14 cursor-pointer items-center justify-center rounded-full border border-accent bg-card shadow-xl lg:flex'
export const CLAUDE_FAB_ICON_CLASS = 'size-7 text-[#d97757]'
export const FAB_UNREAD_CLASS = 'absolute -top-1 -right-1 min-w-5 rounded-full bg-danger px-1 text-center text-[0.75rem] leading-5 text-white'
export const UNREAD_CLASS = 'min-w-4 rounded-full bg-danger px-1 text-[0.7rem] leading-4 text-white'
/** La fenêtre du chat : tout l'écran sur téléphone, une fenêtre en bas à droite, par-dessus la page, sur grand écran. */
export const AI_PANEL_CLASS =
  'fixed inset-0 z-50 flex flex-col bg-bg p-3 lg:inset-auto lg:right-4 lg:bottom-22 lg:h-[min(44rem,calc(100dvh-8rem))] lg:w-[27rem] lg:rounded-xl lg:border lg:border-line lg:shadow-2xl'
export const DEFAULT_TAB: TabId = 'home'
export const TABS: { id: TabId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'cameras', label: 'Caméras' },
  { id: 'lights', label: 'Lumière' },
  { id: 'shutters', label: 'Volet' },
  { id: 'ac', label: 'Clim' },
  { id: 'plug', label: 'Volière' },
  { id: 'box', label: 'Box' },
  { id: 'guest', label: 'Invité' },
  { id: 'automations', label: 'Automatisations' },
  { id: 'alarms', label: 'Alarmes' },
]
/** Les pages de la démo : celles qui parlent à la maison simulée ; la Box et Invité n'y sont pas. */
export const DEMO_TABS: TabId[] = ['home', 'cameras', 'lights', 'shutters', 'ac', 'plug', 'automations']
/** Le fil d'Ariane de la page d'une caméra (grand écran) : « Caméras › portail », le premier maillon ramène à la liste. */
export const CRUMB_LABEL = 'Fil d’Ariane'
export const CRUMB_ROOT = 'Caméras'
export const CRUMB_SEPARATOR = '›'
export const LOCKED_TEXT = 'Entrez votre clé.'
export const CHECKING_TEXT = 'Vérification de la clé…'
export const NO_CAMERA_TEXT = 'Aucune caméra : House Sync n’a encore rien écrit.'

export const BACK_CLASS = 'mt-4 flex items-center gap-2 text-[0.95rem]'
export const CRUMB_LINK_CLASS = 'cursor-pointer border-0 bg-transparent p-0 text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent'
export const CRUMB_SEPARATOR_CLASS = 'text-muted'
export const CRUMB_CURRENT_CLASS = 'font-semibold text-fg'
/** Le bouton du thème montre celui où il mène : 🌙 en clair, ☀️ en sombre. */
export const THEME_LABEL = { light: '🌙', dark: '☀️' } as const
export const THEME_TITLE = { light: 'Passer en thème sombre', dark: 'Passer en thème clair' } as const
/** Le bandeau de la démo (GitHub Pages ou « Voir la démo ») : les données sont fictives et rien ne part vers une vraie maison. */
export const DEMO_TEXT = 'Démo : données fictives, rien n’est commandé ni envoyé.'
export const DEMO_LINK_TEXT = 'Le projet sur GitHub'
export const DEMO_QUIT_LABEL = 'Quitter la démo'
export const DEMO_CLASS = 'mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-line bg-card px-3 py-2 text-sm text-muted'
export const DEMO_LINK_CLASS = 'text-fg underline'
