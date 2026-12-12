import type { SliceTone } from '@house/ui'
import type { EnergySource } from '@/types'

/** Les sources mesurées ou estimées, dans l'ordre des boutons ; chacune garde sa couleur. */
export const SOURCES: { id: EnergySource; label: string; tone: SliceTone }[] = [
  { id: 'ac', label: 'Pompes à chaleur', tone: 'danger' },
  { id: 'heating', label: 'Chauffage volière', tone: 'orange' },
  { id: 'rack', label: 'Baie réseau (mesurée)', tone: 'accent' },
  { id: 'fridge', label: 'Frigo', tone: 'green' },
  { id: 'desk', label: 'Bureau (PC fixe)', tone: 'purple' },
  { id: 'washer', label: 'Machine à laver', tone: 'pink' },
  { id: 'tv', label: 'Box TV + télé (estimées)', tone: 'orange' },
  { id: 'cameras', label: 'Caméras', tone: 'cyan' },
  { id: 'machine', label: 'Mini PC (processeur)', tone: 'muted' },
  { id: 'lamps', label: 'Lampes Hue', tone: 'line' },
]
/** Au départ : tout sauf les caméras et le processeur, déjà contenus dans la baie mesurée. */
export const DEFAULT_SOURCES: EnergySource[] = ['ac', 'heating', 'rack', 'fridge', 'desk', 'washer', 'lamps']

export type RangeId = 'instant' | 'day' | 'week' | 'month' | 'all' | 'custom'
export const RANGES: { id: RangeId; label: string }[] = [
  { id: 'instant', label: 'Instant' },
  { id: 'day', label: '24 h' },
  { id: 'week', label: '7 jours' },
  { id: 'month', label: '30 jours' },
  { id: 'all', label: 'Tout' },
  { id: 'custom', label: 'Dates…' },
]
/** Les jours de chaque période fixe ; « Tout » : la fenêtre la plus longue servie. */
export const RANGE_DAYS: Record<Exclude<RangeId, 'custom'>, number> = { instant: 1 / 24, day: 1, week: 7, month: 30, all: 400 }
export const DEFAULT_RANGE: RangeId = 'week'

/** La phrase sous le graphique en vue « Instant ». */
export const INSTANT_NOTE = 'Dernière heure : une mesure par minute.'

/** Le graphique ne montre que la puissance. */
export const WATTS_SUFFIX = 'W'
export const DEGREES_SUFFIX = '°C'

/**
 * Les températures montrées avec une source (échelle de droite) : la colonne de `temperature_log`, son nom, sa couleur.
 * `fallback` : la colonne à prendre quand la première ne remonte pas au début de la période (la sonde du groupe extérieur est relevée depuis peu).
 */
export const TEMPERATURES: { source: EnergySource; column: string; label: string; tone: SliceTone; fallback?: { column: string; label: string } }[] = [
  { source: 'ac', column: 'clim_exterieur', label: 'Dehors (sonde)', tone: 'accent', fallback: { column: 'meteo', label: 'Dehors (météo)' } },
  { source: 'ac', column: 'clim_salon', label: 'Salon', tone: 'danger' },
  { source: 'heating', column: 'hue_motion_exterieur', label: 'Volière extérieur', tone: 'muted' },
  { source: 'heating', column: 'hue_motion_interieur', label: 'Volière intérieur', tone: 'orange' },
]
export const TEMPERATURE_NOTE = 'Pointillés : températures (un relevé par heure).'
/** Le serveur ne rend pas plus de jours de températures. */
export const TEMPERATURE_MAX_DAYS = 366

export const DAY_SECONDS = 86_400
export const HOUR_SECONDS = 3_600
/** Jusqu'à cette durée, un point par heure ; au-delà, un point par jour. */
/**
 * L'intervalle sur lequel la puissance est moyennée, selon la longueur de la période : jusqu'à `maxDays` jours, des tranches de `hours` heures (la dernière ligne vaut au-delà).
 * 24 h : par heure ; 7 jours : par 3 h ; 30 jours : par 12 h ; au-delà : par jour.
 */
export const STEPS: { maxDays: number; hours: number; note: string }[] = [
  { maxDays: 3, hours: 1, note: 'Moyenne par heure.' },
  { maxDays: 10, hours: 3, note: 'Moyenne par tranche de 3 heures.' },
  { maxDays: 45, hours: 12, note: 'Moyenne par tranche de 12 heures.' },
  { maxDays: Infinity, hours: 24, note: 'Moyenne par jour.' },
]
/** Les chauffes une à une (pics) ne sont dessinées que sur une période courte ; au-delà, le chauffage est moyenné comme les autres. */
export const RUNS_MAX_DAYS = 2
export const RUNS_NOTE = 'Chauffage : chaque chauffe.'
/** Le nombre de repères de temps sous le graphique. */
export const TIME_MARKS = 5

export const TITLE = 'Consommation dans le temps'
export const RANGES_LABEL = 'Période du graphique'
export const SOURCES_LABEL = 'Sources affichées'
export const FROM_LABEL = 'Du'
export const TO_LABEL = 'au'
export const CHART_LABEL = 'Consommation électrique dans le temps, une courbe par source'
export const EMPTY_TEXT = 'Pas assez de relevés sur cette période.'
export const NONE_TEXT = 'Aucune source choisie.'
/** L'en-tête de la colonne « période » du tableau, selon la période choisie. */
export const PERIOD_LABELS: Record<RangeId, string> = { instant: 'Heure en cours', day: 'Sur 24 h', week: 'Sur 7 jours', month: 'Sur 30 jours', all: 'Sur tout le suivi', custom: 'Sur la période' }

export const BAR_CLASS = 'my-2 flex flex-wrap items-center gap-2'
export const DATES_CLASS = 'flex flex-wrap items-center gap-2 text-[0.85rem] text-muted'
export const INPUT_CLASS = 'h-10 rounded-md border border-line bg-card px-2 text-[0.9rem] text-fg [color-scheme:light] focus-visible:outline-2 focus-visible:outline-accent lg:h-8 dark:[color-scheme:dark]'
export const NOTE_CLASS = 'mt-2 text-[0.8rem] text-muted'

/** La puissance d'une chauffe qui n'a pas été mesurée (W) : celle que tire le radiateur. */
export const HEATER_WATTS = 1800
/** Le pas des mesures d'une chauffe (secondes). */
export const RUN_STEP_SECONDS = 10
