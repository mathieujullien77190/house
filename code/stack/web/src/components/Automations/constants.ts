export const TITLE_TEXT = 'Automatisations'
export const INTRO_TEXT = 'Ce que la maison fait toute seule. Chaque interrupteur l’active ou le coupe, sans rien changer d’autre à son réglage.'
export const LOADING_TEXT = 'Lecture des automatisations…'
export const EMPTY_TEXT = 'Aucune automatisation.'
export const TOGGLE_ERROR = 'Le changement n’a pas pu être envoyé.'
export const ON_TEXT = 'ON'
export const OFF_TEXT = 'OFF'
export const GROUP_TITLES = { lights: 'Lumières', ac: 'Clim', heating: 'Chauffage', shutters: 'Volets', claude: 'Claude' } as const
export const OUTDOOR_NAME = 'Pompe à chaleur du salon selon le dehors'
/** Les quatre paliers de la règle (les réglages envoyés sont ceux de `api/src/services/acOutdoorService.ts`). */
export const OUTDOOR_STEPS = [
  { id: 'freezing', range: '0 °C ou moins', action: 'chaud 22,5 °C, ventilateur 3, ailette en va-et-vient' },
  { id: 'cold', range: 'Entre 0 et 5 °C', action: 'chaud 22,5 °C, ventilateur 2, ailette en va-et-vient' },
  { id: 'mild', range: 'De 5 à 15 °C', action: 'chaud 22 °C, ventilateur silencieux, ailette en auto' },
  { id: 'off', range: 'Plus de 15 °C', action: 'éteinte' },
] as const
export const OUTDOOR_NOTE = 'Un ordre seulement quand le palier change (marge de 0,5 °C) : un réglage fait à la main reste jusque-là.'
export const OUTDOOR_UNKNOWN_TEXT = 'Dehors : température inconnue, aucun ordre envoyé.'
export const OUTDOOR_PENDING_TEXT = 'aucun ordre envoyé pour l’instant'
export const OUTDOOR_DISABLED_TEXT = 'règle coupée'
export const SHUTTER_OPEN_TEXT = 'ouvrir au lever du soleil'
export const SHUTTER_CLOSE_TEXT = 'fermer au coucher du soleil'
export const RECAPS_NAME = 'Récaps de la nuit et de la journée'
export const RECAPS_DETAIL = 'À 8 h et à 20 h, dans le chat de Claude.'
export const ALERTS_NAME = 'Alertes des caméras'
export const ALERTS_DETAIL = 'Un humain, un autre animal ou quelque chose d’inhabituel vu par Claude : un message dans le chat (pas pour un chat ni un oiseau).'
export const SCAN_NAME = 'Scan des clips'
export const SCAN_DETAIL = 'Claude regarde chaque nouveau clip pour dire ce qu’il voit (personne, oiseau, chat…) et nomme les clips sauvegardés. Coupé : plus aucun appel automatique à Claude pour les caméras.'
export const EMPTY_CLIPS_NAME = 'Supprimer les clips vides'
export const EMPTY_CLIPS_DETAIL = 'Un clip où Claude est sûr de ne voir ni personne ni animal (ou, orange ou vert, un doute) est supprimé, avec son événement. Jamais un clip sauvegardé, repéré ou en cours.'
export const HEATING_NAME = 'Chauffage de la volière'
/** Relue toutes les 30 s (page visible) : un réglage changé ailleurs se voit. */
export const POLL_MS = 30000

export const SECTION_CLASS = 'mt-4 flex flex-col gap-5'
export const INTRO_CLASS = 'text-[0.85rem] text-muted'
export const GROUP_CLASS = 'flex flex-col gap-2'
export const LIST_CLASS = 'flex flex-col divide-y divide-line rounded-lg border border-line bg-card'
export const ROW_CLASS = 'flex items-center justify-between gap-3 px-3 py-2'
export const TEXT_CLASS = 'flex min-w-0 flex-1 flex-col'
/** L'interrupteur garde sa largeur : sur téléphone, le texte se replie à côté au lieu de l'écraser. */
export const TOGGLE_BOX_CLASS = 'shrink-0'
export const NAME_CLASS = 'text-[0.95rem] text-fg [overflow-wrap:anywhere]'
export const DETAIL_CLASS = 'text-[0.8rem] text-muted [overflow-wrap:anywhere]'
export const STEPS_CLASS = 'my-1 flex flex-col'
export const STEP_CLASS = 'text-[0.8rem] text-muted [overflow-wrap:anywhere]'
export const ACTIVE_STEP_CLASS = 'text-[0.8rem] font-bold text-fg [overflow-wrap:anywhere]'
export const ERROR_CLASS = 'text-[0.85rem] text-danger'
