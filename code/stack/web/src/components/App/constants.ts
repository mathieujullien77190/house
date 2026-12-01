import type { TabId } from '@/types'

export const TITLE = 'House'
export const TABS_LABEL = 'Pages'
export const DEFAULT_TAB: TabId = 'home'
export const TABS: { id: TabId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'cameras', label: 'Caméras' },
  { id: 'lights', label: 'Lumière' },
  { id: 'shutters', label: 'Volet' },
  { id: 'ac', label: 'Clim' },
  { id: 'plug', label: 'Prise' },
  { id: 'box', label: 'Box' },
  { id: 'tv', label: 'Box TV' },
  { id: 'guest', label: 'Page invité' },
  { id: 'ai', label: 'IA' },
]
/** Les pages de la démo (GitHub Pages) : celles qui parlent à la maison simulée ; la Box, la Box TV et la page invité n'y sont pas. */
export const DEMO_TABS: TabId[] = ['home', 'cameras', 'lights', 'shutters', 'ac', 'plug']
export const BACK_LABEL = '← Toutes les caméras'
export const LOCKED_TEXT = 'Entrez votre clé.'
export const CHECKING_TEXT = 'Vérification de la clé…'
export const NO_CAMERA_TEXT = 'Aucune caméra : House Sync n’a encore rien écrit.'

export const BACK_CLASS = 'mt-4'
/** Le bouton des notifications n'affiche que l'icône (🔕 quand le navigateur les bloque) ; le texte est dans l'infobulle et pour les lecteurs d'écran. */
export const NOTIFY_LABEL = { unsupported: '', denied: '🔕', off: '🔔', on: '🔔' } as const
/** Le bouton du thème montre celui où il mène : 🌙 en clair, ☀️ en sombre. */
export const THEME_LABEL = { light: '🌙', dark: '☀️' } as const
export const THEME_TITLE = { light: 'Passer en thème sombre', dark: 'Passer en thème clair' } as const
export const NOTIFY_TITLE = {
  unsupported: '',
  denied: 'Notifications bloquées par le navigateur',
  off: 'Activer les notifications de mouvement',
  on: 'Notifications de mouvement activées',
} as const
/** Le bandeau de la démo (GitHub Pages) : les données sont fictives et rien ne part vers une vraie maison. */
export const DEMO_TEXT = 'Démo : données fictives, rien n’est commandé ni envoyé.'
export const DEMO_LINK_TEXT = 'Le projet sur GitHub'
export const DEMO_CLASS = 'mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-line bg-card px-3 py-2 text-sm text-muted'
export const DEMO_LINK_CLASS = 'text-fg underline'
