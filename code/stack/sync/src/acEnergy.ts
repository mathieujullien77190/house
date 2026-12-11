// L'énergie consommée par les pompes à chaleur Mitsubishi : chaque minute, House Sync lit chez House API (`GET /ac`) la puissance que chaque unité dit consommer
// (`watts`, trame 0x06 du module : `api/src/lib/mitsubishiClient.ts`) et compte « dernière puissance connue × temps écoulé », rangée par unité (son identifiant) et par heure
// dans la table `ac_energy` (onglet Base), avec le coût au tarif heures creuses / pleines (constantes de `cameraEnergy.ts`).
// Attention : un seul groupe extérieur pour les trois unités. L'unité « chambre-matou » porte la puissance du GROUPE ENTIER (même éteinte) ; les autres, seulement leur
// ventilateur intérieur. L'échelle est bien en watts, mais le module SURESTIME d'environ 30 % : comparé au Linky le 7 décembre 2026 (part de la clim : 419 VA au compteur pour 539 W lus, puis 300 VA pour 391 W ; rapport 0,78 les deux fois ; puis, frigo et VMC coupés, 323 VA pour 423 W : 0,76 ; mesuré entre 300 et 550 W seulement). Valeur gardée brute dans la base (choix de l'utilisateur) ; tout ce que la page reçoit est multiplié par `AC_LINKY_RATIO` ci-dessous. Elle redescend aussi lentement après l'arrêt (4 min).
// Rien n'est inventé : si l'API ne répond pas, le tour est sauté ; une unité qui ne répond pas n'est pas comptée ; un trou de plus de 5 minutes n'est pas rattrapé.
import type { DatabaseSync } from 'node:sqlite'
import { HOUR_MS, MAX_GAP_MS, OFF_PEAK_PRICE_KWH, PEAK_PRICE_KWH, slicesOf } from './cameraEnergy.ts'
import { messageOf, type Context } from './context.ts'
import { ON_SECONDS_UPDATE } from './onTime.ts'
import { fetchAcPower, type AcPower, type ApiTarget } from './power.ts'

const AC_ENERGY_TABLE = 'ac_energy'
/**
 * Le rapport appliqué à tout ce que la page lit des pompes à chaleur (puissance, énergie, coût, séries) ; la base garde la valeur brute. Mesuré à 0,77 le 7 décembre 2026
 * entre 300 et 550 W (Linky en VA), mais faux à pleine puissance : le 11 décembre, 556 W annoncés pour la pompe, soit 875 W mesurés ou estimés au total pour 1 080 VA au
 * compteur (facteur de puissance de la maison 0,81 : 1 080 × 0,81 = 875). Le module est donc juste à cette puissance : rapport remis à 1 (aucune correction).
 */
export const AC_LINKY_RATIO = 1
/** Le début du suivi (ISO), dans app_settings : posé au premier relevé. */
const AC_SINCE_KEY = 'ac_energy_since'

export const createAcEnergyTable = (db: DatabaseSync): void => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ${AC_ENERGY_TABLE} (
      unit TEXT NOT NULL,
      hour TEXT NOT NULL,
      wh_offpeak REAL NOT NULL DEFAULT 0,
      wh_peak REAL NOT NULL DEFAULT 0,
      cost REAL NOT NULL DEFAULT 0,
      seconds_on REAL,
      PRIMARY KEY (unit, hour)
    );
  `)
}

export interface AcEnergyTotals {
  /** Le début du suivi (ISO) ; null tant qu'aucun relevé n'a réussi. */
  since: string | null
  /** Les unités de la plus gourmande à la moins gourmande. `onSeconds` : le temps allumée (commandée en marche) ; nul si jamais relevé ; `onSince` : depuis quand ce temps est suivi (le début du suivi des pompes à chaleur). */
  units: { unit: string; kwh: number; cost: number; onSeconds: number | null; onSince: string | null }[]
  total: { kwh: number; cost: number }
}

/** Les totaux depuis le début, par unité et en tout. */
export const readAcEnergy = (db: DatabaseSync): AcEnergyTotals => {
  const since = (db.prepare('SELECT value FROM app_settings WHERE key = ?').get(AC_SINCE_KEY) as { value: string } | undefined)?.value ?? null
  const rows = db
    .prepare(`SELECT unit, SUM(wh_offpeak + wh_peak) AS wh, SUM(cost) AS cost, SUM(seconds_on) AS seconds FROM ${AC_ENERGY_TABLE} GROUP BY unit ORDER BY wh DESC, unit`)
    .all() as { unit: string; wh: number; cost: number; seconds: number | null }[]
  const units = rows.map((row) => ({ unit: row.unit, kwh: (row.wh / 1000) * AC_LINKY_RATIO, cost: row.cost * AC_LINKY_RATIO, onSeconds: row.seconds, onSince: row.seconds === null ? null : since }))
  return { since, units, total: { kwh: units.reduce((sum, u) => sum + u.kwh, 0), cost: units.reduce((sum, u) => sum + u.cost, 0) } }
}

export type AcFetcher = (target: ApiTarget) => Promise<AcPower[]>

/** Le relevé de chaque minute : `targetOf` rend la cible de l'API (null : non configurée, on ne fait rien). */
export const createAcEnergy = (ctx: Context, targetOf: () => ApiTarget | null, fetchAc: AcFetcher = fetchAcPower) => {
  const { db } = ctx
  const upsert = db.prepare(
    `INSERT INTO ${AC_ENERGY_TABLE} (unit, hour, wh_offpeak, wh_peak, cost, seconds_on) VALUES (:unit, :hour, :off, :peak, :cost, :sec)
     ON CONFLICT (unit, hour) DO UPDATE SET wh_offpeak = wh_offpeak + :off, wh_peak = wh_peak + :peak, cost = cost + :cost, ${ON_SECONDS_UPDATE}`,
  )
  let previous: { at: number; watts: Map<string, number>; on: Map<string, boolean>; names: Map<string, string> } | null = null

  const record = (watts: Map<string, number>, on: Map<string, boolean>, from: number, to: number): void => {
    const slices = slicesOf(from, to)
    db.exec('BEGIN')
    try {
      for (const [unit, power] of watts) {
        for (const slice of slices) {
          const wh = (power * slice.ms) / HOUR_MS
          const off = slice.offPeak ? wh : 0
          const peak = slice.offPeak ? 0 : wh
          upsert.run({ unit, hour: slice.hour, off, peak, cost: ((off * OFF_PEAK_PRICE_KWH) + (peak * PEAK_PRICE_KWH)) / 1000, sec: on.get(unit) ? slice.ms / 1000 : 0 })
        }
      }
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  /** Un relevé ; rend vrai s'il a été fait. */
  const sample = async (): Promise<boolean> => {
    const target = targetOf()
    if (!target) return false
    let units: AcPower[]
    try {
      units = await fetchAc(target)
    } catch (error) {
      ctx.log(`Énergie des pompes à chaleur : relevé sauté (${messageOf(error)})`)
      return false
    }
    const at = ctx.now()
    try {
      if (previous) record(previous.watts, previous.on, previous.at, Math.min(at, previous.at + MAX_GAP_MS))
      else db.prepare('INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)').run(AC_SINCE_KEY, new Date(at).toISOString())
    } catch (error) {
      ctx.log(`Énergie des pompes à chaleur : ${messageOf(error)}`)
    }
    previous = {
      at,
      watts: new Map(units.map((unit) => [unit.unit, unit.watts])),
      on: new Map(units.map((unit) => [unit.unit, unit.on])),
      names: new Map([...(previous?.names ?? []), ...units.map((unit): [string, string] => [unit.unit, unit.name])]),
    }
    return true
  }
  /** La dernière puissance connue (W) de chaque unité, à l'échelle du compteur (× `AC_LINKY_RATIO`) ; vide tant qu'aucun relevé n'a réussi. */
  const current = (): Map<string, number> => new Map([...(previous?.watts ?? [])].map(([unit, watts]): [string, number] => [unit, watts * AC_LINKY_RATIO]))
  /** Chaque unité est-elle allumée en ce moment ? */
  const currentOn = (): Map<string, boolean> => new Map(previous?.on ?? [])
  /** Le nom affiché de chaque unité vue depuis le démarrage. */
  const names = (): Map<string, string> => new Map(previous?.names ?? [])
  return { sample, current, currentOn, names }
}
