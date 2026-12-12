// Les séries de consommation de l'onglet Consommation : pour chaque source suivie, l'énergie (Wh) et le coût (€) par heure entre deux instants.
// Lecture seule des tables d'énergie (cumul par heure) et du journal du chauffage (chaque activation comptée à l'heure de son début, seulement avant que
// la prise du chauffage ne mesure : ensuite ses heures viennent de la mesure).
import type { DatabaseSync } from 'node:sqlite'
import { AC_LINKY_RATIO } from './acEnergy.ts'
import { HEATER_WATTS } from './heatingEnergy.ts'
import { DESK_DEVICE, FRIDGE_DEVICE, HEATING_DEVICE, HEATING_MEASURED_SINCE_KEY, RACK_DEVICE, TV_DEVICE, WASHER_DEVICE } from './rackEnergy.ts'

export type EnergySource = 'cameras' | 'lamps' | 'machine' | 'ac' | 'heating' | 'rack' | 'fridge' | 'desk' | 'washer' | 'tv'

/** Un point : la source, le début de l'heure (secondes depuis 1970), l'énergie (Wh) et le coût (€) de cette heure. */
export interface EnergyPoint {
  source: EnergySource
  at: number
  wh: number
  cost: number
}

const HOUR_SECONDS = 3600
/** La fenêtre la plus longue servie (jours). */
export const MAX_SERIES_DAYS = 400
/** Le détail des mesures de chaque chauffe (une toutes les 10 s) n'est servi que jusqu'à 8 jours ; au-delà, chaque chauffe n'a que sa moyenne. */
export const HEATING_RUNS_MAX_SECONDS = 8 * 24 * HOUR_SECONDS + HOUR_SECONDS

/** Les tables cumulées par heure : la source, la table et son filtre. */
const HOURLY: { source: EnergySource; table: string; where: string }[] = [
  { source: 'cameras', table: 'camera_energy', where: '1 = 1' },
  { source: 'lamps', table: 'lamp_energy', where: '1 = 1' },
  { source: 'machine', table: 'machine_energy', where: `device NOT IN ('${RACK_DEVICE}', '${HEATING_DEVICE}', '${FRIDGE_DEVICE}', '${DESK_DEVICE}', '${WASHER_DEVICE}', '${TV_DEVICE}')` },
  { source: 'fridge', table: 'machine_energy', where: `device = '${FRIDGE_DEVICE}'` },
  { source: 'desk', table: 'machine_energy', where: `device = '${DESK_DEVICE}'` },
  { source: 'washer', table: 'machine_energy', where: `device = '${WASHER_DEVICE}'` },
  { source: 'tv', table: 'machine_energy', where: `device = '${TV_DEVICE}'` },
  { source: 'heating', table: 'machine_energy', where: `device = '${HEATING_DEVICE}'` },
  { source: 'rack', table: 'machine_energy', where: `device = '${RACK_DEVICE}'` },
  { source: 'ac', table: 'ac_energy', where: '1 = 1' },
]

/** Les points de `from` à `to` (secondes), du plus ancien au plus récent ; la fenêtre est ramenée à `MAX_SERIES_DAYS` jours avant `to`. */
export const readEnergySeries = (db: DatabaseSync, from: number, to: number): EnergyPoint[] => {
  const start = Math.max(from, to - MAX_SERIES_DAYS * 24 * HOUR_SECONDS)
  const first = new Date(Math.floor(start / HOUR_SECONDS) * HOUR_SECONDS * 1000).toISOString()
  const last = new Date(to * 1000).toISOString()
  const points: EnergyPoint[] = []
  for (const { source, table, where } of HOURLY) {
    const rows = db.prepare(`SELECT hour, SUM(wh_offpeak + wh_peak) AS wh, SUM(cost) AS cost FROM ${table} WHERE ${where} AND hour >= ? AND hour <= ? GROUP BY hour ORDER BY hour`).all(first, last) as { hour: string; wh: number; cost: number }[]
    // Les pompes à chaleur : la base garde la valeur brute des unités, la page la voit à l'échelle du compteur.
    const scale = source === 'ac' ? AC_LINKY_RATIO : 1
    for (const row of rows) points.push({ source, at: Math.floor(Date.parse(row.hour) / 1000), wh: row.wh * scale, cost: row.cost * scale })
  }
  const since = (db.prepare('SELECT value FROM app_settings WHERE key = ?').get(HEATING_MEASURED_SINCE_KEY) as { value: string } | undefined)?.value
  const measuredFrom = since ? Math.floor(Date.parse(since) / 1000) : Number.MAX_SAFE_INTEGER
  const heating = db
    .prepare('SELECT (started_at / 3600) * 3600 AS at, SUM(minutes) AS minutes, SUM(cost) AS cost FROM heating_log WHERE started_at >= ? AND started_at <= ? GROUP BY at ORDER BY at')
    .all(Math.floor(start / HOUR_SECONDS) * HOUR_SECONDS, Math.min(to, measuredFrom - 1)) as { at: number; minutes: number; cost: number | null }[]
  for (const row of heating) points.push({ source: 'heating', at: row.at, wh: (row.minutes / 60) * HEATER_WATTS, cost: row.cost ?? 0 })
  return points.sort((a, b) => a.at - b.at)
}

/** Une chauffe du journal : son début (secondes), sa durée programmée (secondes) et les puissances mesurées toutes les 10 s (vide si elle n'a pas été mesurée). */
export interface HeatingRun {
  at: number
  seconds: number
  watts: number[]
  /** La puissance moyenne mesurée pendant la chauffe (W, valeurs au-dessus de 5 W) ; null : pas mesurée. */
  mean: number | null
}

/** Les chauffes de `from` à `to` (secondes), de la plus ancienne à la plus récente : le graphique y dessine les vrais pics du chauffage, pas sa moyenne par heure. */
export const readHeatingRuns = (db: DatabaseSync, from: number, to: number, detailed = true): HeatingRun[] => {
  const rows = db.prepare('SELECT started_at, minutes, watts FROM heating_log WHERE started_at >= ? AND started_at <= ? ORDER BY started_at').all(from - HOUR_SECONDS, to) as { started_at: number; minutes: number; watts: string | null }[]
  return rows.map((row) => {
    const watts = row.watts ? row.watts.split(',').map((text) => Number(text)).filter((value) => Number.isFinite(value)) : []
    const heating = watts.filter((value) => value > 5)
    // Sur une longue fenêtre, le détail des mesures n'est pas envoyé : la chauffe est un palier à sa moyenne.
    return { at: row.started_at, seconds: row.minutes * 60, watts: detailed ? watts : [], mean: heating.length > 0 ? heating.reduce((sum, value) => sum + value, 0) / heating.length : null }
  })
}
