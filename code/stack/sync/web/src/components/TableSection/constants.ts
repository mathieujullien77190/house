import { AC_LINKY_RATIO } from '@/lib/energyTree'

export const PAGE_SIZE = 20
/** Les tables dont la ligne ne montre que les colonnes principales : le reste est dans le détail qui s'ouvre au clic. */
export const MAIN_COLUMNS: Record<string, string[]> = {
  camera_energy: ['camera', 'hour', 'wh_offpeak', 'wh_peak', 'cost'],
  lamp_energy: ['lamp', 'hour', 'wh_offpeak', 'wh_peak', 'cost'],
  machine_energy: ['device', 'hour', 'wh_offpeak', 'wh_peak', 'cost'],
  ac_energy: ['unit', 'hour', 'wh_offpeak', 'wh_peak', 'cost'],
  heating_log: ['id', 'started_at', 'origin', 'minutes', 'temperature'],
  claude_scans: ['scanned_at', 'camera', 'result', 'kind', 'clip_started_at'],
}
/** Les colonnes de la base que la page ne montre ni dans la ligne ni dans le détail. */
export const HIDDEN_COLUMNS: Record<string, string[]> = { heating_log: ['cost'] }
/** Une colonne calculée à l'affichage, ajoutée à droite de la ligne (absente de la base, donc ni filtrée ni triée) : `ac_energy.cost_estimated` = le coût brut ramené à ce que voit le compteur Linky. */
export const DERIVED_COLUMNS: Record<string, { name: string; from: string; factor: number }> = {
  ac_energy: { name: 'cost_estimated', from: 'cost', factor: AC_LINKY_RATIO },
}
/** `claude_scans.result` : positif (Claude a vu quelque chose), négatif (rien), doute. */
export const RESULT_LABELS: Record<string, string> = { positive: 'positif', negative: 'négatif', doubt: 'doute' }
export const RESULT_CLASSES: Record<string, string> = {
  positive: 'inline-block whitespace-nowrap rounded-full bg-green/15 px-2 font-semibold text-green',
  negative: 'inline-block whitespace-nowrap rounded-full bg-muted/15 px-2 text-muted',
  doubt: 'inline-block whitespace-nowrap rounded-full bg-orange/15 px-2 font-semibold text-orange',
}
/** `claude_scans.kind` : la catégorie vue, avec la même icône que dans la WebApp. */
export const KIND_LABELS: Record<string, string> = { person: '👤 humain', bird: '🐦 oiseau', cat: '🐈 chat', animal: '🦊 autre animal', other: '❓ autre' }
export const DETAILS_CLASS = 'm-0 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1 font-mono text-[0.78rem]'
export const DETAIL_LABEL_CLASS = 'm-0 text-muted'
export const DETAIL_VALUE_CLASS = 'm-0 [overflow-wrap:anywhere]'
export const OPEN_LABEL = 'voir'
export const NULL_TEXT = 'null'

export const LINK_CLASS = 'text-accent underline decoration-dotted underline-offset-2'
export const CAMERA_CLASS = 'whitespace-nowrap font-semibold text-accent'
export const BADGE_CLASS = 'inline-block whitespace-nowrap rounded-full bg-green/15 px-2 font-semibold text-green'
export const MUTED_CLASS = 'whitespace-normal text-muted lg:whitespace-nowrap'
/** Une adresse IP (même une IPv6 longue) ne passe jamais à la ligne : le tableau défile dans son bloc si besoin. */
/** Une adresse ou un identifiant (`id` des événements) : sur une seule ligne, jamais coupé. */
export const IP_CLASS = 'whitespace-nowrap font-mono'
export const MEDIA_CLASS = 'inline-flex flex-wrap items-center gap-2'

/** Ce que le filtre « valeur » choisit, selon la colonne de la table. */
export const MATCH_LABELS: Record<'camera' | 'name' | 'cle', string> = {
  camera: 'Caméra',
  name: 'Matériel Hue',
  cle: 'Clé',
}
export const MATCH_ALL: Record<'camera' | 'name' | 'cle', string> = { camera: 'Toutes', name: 'Tous', cle: 'Toutes' }
export const DATE_LABEL = 'Date'
export const CLEAR_LABEL = 'Effacer les filtres'

/** La courbe d'une ligne : `heating_log.watts` porte les puissances mesurées pendant la chauffe (une toutes les 10 s, séparées par des virgules), dessinées dans le détail. */
export const CURVE_COLUMNS: Record<string, { column: string; start: string; stepSeconds: number; label: string; unit: string }> = {
  heating_log: { column: 'watts', start: 'started_at', stepSeconds: 10, label: 'Puissance pendant la chauffe', unit: ' W' },
}
/** Sous ce seuil (W), le chauffage ne chauffe pas : ces valeurs (la descente à zéro) ne sont ni dessinées ni comptées dans la moyenne. */
export const CURVE_MIN_WATTS = 5
export const CURVE_CLASS = 'mt-2 flex flex-col gap-1'
export const CURVE_NOTE_CLASS = 'm-0 font-mono text-[0.78rem] text-muted'
export const CURVE_EMPTY_TEXT = 'Pas assez de mesures pour une courbe.'
