export const TITLE_TEXT = 'Automatisations'
export const LOADING_TEXT = 'Lecture des automatisations…'
export const EMPTY_TEXT = 'Aucune automatisation.'
export const TOGGLE_ERROR = 'Le changement n’a pas pu être envoyé.'
export const ON_TEXT = 'ON'
export const OFF_TEXT = 'OFF'
export const ABSENCE_NAME = 'Absence'
export const ABSENCE_LEAVE_TEXT = 'Je pars'
export const ABSENCE_BACK_TEXT = 'Je reviens'
export const ABSENCE_HOME_DETAIL = '« Je pars » garde ce qui est allumé puis éteint les lumières et les clims (jamais la volière). « Je reviens » remet ce qui était allumé au départ.'
export const ABSENCE_AWAY_DETAIL = 'Parti : lumières et clims éteintes. « Je reviens » les remet comme au départ.'
export const CAR_NAME = 'Départ en voiture'
export const CAR_DETAIL = (parked: boolean | null): string =>
  `La caméra du portail voit la voiture quitter l’allée (Je pars), par comparaison d’image, sans IA. Au retour, « Je reviens » se fait à la main. ${parked === null ? 'État de l’allée pas encore appris.' : parked ? 'Voiture dans l’allée.' : 'Voiture absente de l’allée.'}`
export const VACATION_NAME = 'Mode vacances'
export const VACATION_DETAIL = 'Coupe les alarmes de l’enceinte et les automatisations des clims (programmées, selon le dehors), des lumières et des volets (ouverture et fermeture automatiques), sans rien éteindre ni fermer. À la coupure : rallume seulement ce qui était activé avant. La volière n’est jamais touchée.'
export const ANTI_THEFT_NAME = 'Anti-voleur'
export const ANTI_THEFT_DETAIL = 'Simule une présence avec des lumières : 1 h après le coucher du soleil, la cuisine 2 h, puis la salle de bain 1 h ; le matin, la salle de bain 1 h avant le lever du soleil. Indépendant du mode vacances.'
export const NIGHT_CLUB_NAME = 'Night club'
export const NIGHT_CLUB_DETAIL = 'Juste une couleur : quand la lampe de dehors s’allume, elle est rose. OFF : blanche.'
export const FRIDGE_NAME = 'Frigo (prise)'
export const FRIDGE_DETAIL = 'ON : la prise du frigo est alimentée. OFF : elle est coupée et le frigo ne refroidit plus : à ne faire que frigo vidé, pour les vacances. Un geste direct, jamais automatique.'
export const MOTION_INTRUSION_NAME = 'Détection d\'intrusion'
export const MOTION_INTRUSION_CHOICES = [
  { id: 'siren', label: 'Sirène' },
  { id: 'silent', label: 'Muet' },
  { id: 'off', label: OFF_TEXT },
]
export const MOTION_INTRUSION_DETAIL = 'Muet : tout comme avec la sirène, mais sans le son, pour repérer les fausses alertes. Un mouvement vu par la caméra du salon lance l\'alerte intrusion, comme le bouton rouge de Home : l\'alarme sonne sur l\'enceinte et les lumières s\'allument à fond, en rouge pour les lampes en couleur (jamais la volière). Elle s\'arrête par le bouton de Home ou au bout de 20 minutes. La détection du salon tourne en permanence : chez toi, ton passage la déclenche aussi.'
export const WIFI_GUARD_NAME = 'Bloquer les nouveaux appareils'
export const WIFI_GUARD_DETAIL = 'Tout appareil WiFi qui n’est pas de la maison est exclu, quel que soit le mot de passe. Dans l’onglet Box, « Réadmettre » l’autorise, « Exclure » le rebloque.'
export const GROUP_TITLES = { wifi: 'WiFi', absence: 'Absence', vacation: 'Vacances', lights: 'Lumières', ac: 'Clim', heating: 'Chauffage', shutters: 'Volets', claude: 'Claude' } as const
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
export const ALERTS_DETAIL = 'Un humain (seulement si absent ou en vacances), un autre animal ou quelque chose d’inhabituel vu par Claude : un message dans le chat (pas pour un chat ni un oiseau).'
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
