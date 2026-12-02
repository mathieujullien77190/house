// L'énergie consommée par les caméras (estimation) : chaque minute, House Sync lit la puissance PoE de chaque caméra chez House API
// (`GET /poe`, comme la page Machine) et compte « dernière puissance connue × temps écoulé », rangée par caméra et par heure dans la table
// `camera_energy` (onglet Base), avec le coût au tarif heures creuses / pleines (constantes).
// Rien n'est inventé : si l'API ne répond pas, le tour est sauté ; un trou de plus de 5 minutes n'est pas rattrapé.
import type { DatabaseSync } from 'node:sqlite'
import { cameraOrderSql } from './cameraOrder.ts'
import { messageOf, type Context } from './context.ts'
import { addOnSecondsColumn, markOnTimeSince, ON_SECONDS_UPDATE, onTimeOf } from './onTime.ts'
import { fetchCameraPower, type ApiTarget, type CameraPower } from './power.ts'

export const CAMERA_ENERGY_TABLE = 'camera_energy'
/** Le début du suivi (ISO), dans app_settings : posé au premier relevé. */
export const SINCE_KEY = 'camera_energy_since'
/** Un relevé vaut au plus 5 minutes : après une panne, on ne compte pas de consommation que personne n'a mesurée. */
export const MAX_GAP_MS = 300_000
const MINUTE_MS = 60_000
export const HOUR_MS = 3_600_000

/** €/kWh en heures creuses et en heures pleines : des constantes, les mêmes que `api/src/lib/heatingSettings.ts` (tarif TotalEnergies du 8 novembre 2026) ; si l'un change, changer l'autre. */
export const OFF_PEAK_PRICE_KWH = 0.1589
export const PEAK_PRICE_KWH = 0.2142

/** Les heures creuses (heure de Paris, la plage passe minuit) : des constantes, les mêmes que `api/src/lib/heatingSettings.ts` (Enedis, été comme hiver) ; si l'un change, changer l'autre. */
export const OFF_PEAK_START = '23:10'
export const OFF_PEAK_END = '07:10'

/**
 * Les caméras que le switch lu par l'API ne voit pas (potager et portail sont sur le second switch, dont la lecture PoE est en attente : il parle HTTPS avec un certificat auto-signé) : une puissance **estimée** (W), celle
 * mesurée sur une caméra du même modèle (potager : RLC-810A comme pommier-inverse, 5,1 W ; portail : RLC-811A comme pommier, 7,1 W). Elle ne sert que tant que `GET /poe` ne rend pas la caméra : la vraie mesure la remplace.
 */
export const ESTIMATED_WATTS: Record<string, number> = { potager: 5.1, portail: 7.1 }

export const createCameraEnergyTable = (db: DatabaseSync): void => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ${CAMERA_ENERGY_TABLE} (
      camera TEXT NOT NULL,
      hour TEXT NOT NULL,
      wh_offpeak REAL NOT NULL DEFAULT 0,
      wh_peak REAL NOT NULL DEFAULT 0,
      cost REAL NOT NULL DEFAULT 0,
      seconds_on REAL,
      PRIMARY KEY (camera, hour)
    );
  `)
  addOnSecondsColumn(db, CAMERA_ENERGY_TABLE)
}

const parisClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const toMinutes = (clock: string): number => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5))

/** L'instant (millisecondes) est-il en heures creuses ? La plage passe minuit (23:10 → 07:10). */
export const isOffPeak = (ms: number): boolean => {
  const minute = toMinutes(parisClock.format(new Date(ms)))
  const from = toMinutes(OFF_PEAK_START)
  const to = toMinutes(OFF_PEAK_END)
  return minute >= from || minute < to
}

export interface Slice {
  /** Début de l'heure (ISO, UTC : Paris est décalé d'heures entières, c'est aussi son heure pleine). */
  hour: string
  ms: number
  offPeak: boolean
}

/** [from, to[ découpé à chaque minute entière : une tranche ne passe jamais d'une heure, ni du creux au plein. */
export const slicesOf = (from: number, to: number): Slice[] => {
  const slices: Slice[] = []
  for (let start = from; start < to; ) {
    const end = Math.min(to, (Math.floor(start / MINUTE_MS) + 1) * MINUTE_MS)
    slices.push({ hour: new Date(Math.floor(start / HOUR_MS) * HOUR_MS).toISOString(), ms: end - start, offPeak: isOffPeak(start) })
    start = end
  }
  return slices
}

export interface CameraEnergyTotals {
  /** Le début du suivi (ISO) ; null tant qu'aucun relevé n'a réussi. */
  since: string | null
  /** `onSeconds` : le temps allumée (alimentée par le PoE, puissance > 0) ; nul si jamais relevé ; `onSince` : depuis quand ce temps est suivi. */
  cameras: { camera: string; kwh: number; cost: number; onSeconds: number | null; onSince: string | null }[]
  total: { kwh: number; cost: number }
}

/** Les totaux depuis le début, par caméra et en tout. */
export const readCameraEnergy = (db: DatabaseSync): CameraEnergyTotals => {
  const since = (db.prepare('SELECT value FROM app_settings WHERE key = ?').get(SINCE_KEY) as { value: string } | undefined)?.value ?? null
  const rows = db
    .prepare(`SELECT camera, SUM(wh_offpeak + wh_peak) AS wh, SUM(cost) AS cost, SUM(seconds_on) AS seconds FROM ${CAMERA_ENERGY_TABLE} GROUP BY camera ORDER BY ${cameraOrderSql()}`)
    .all() as { camera: string; wh: number; cost: number; seconds: number | null }[]
  const cameras = rows.map((row) => ({ camera: row.camera, kwh: row.wh / 1000, cost: row.cost, ...onTimeOf(db, row.seconds) }))
  return { since, cameras, total: { kwh: cameras.reduce((sum, c) => sum + c.kwh, 0), cost: cameras.reduce((sum, c) => sum + c.cost, 0) } }
}

export type PowerFetcher = (target: ApiTarget) => Promise<CameraPower[]>

/** Le relevé de chaque minute : `targetOf` rend la cible de l'API (null : non configurée, on ne fait rien). */
export const createCameraEnergy = (ctx: Context, targetOf: () => ApiTarget | null, fetchPower: PowerFetcher = fetchCameraPower) => {
  const { db } = ctx
  const upsert = db.prepare(
    `INSERT INTO ${CAMERA_ENERGY_TABLE} (camera, hour, wh_offpeak, wh_peak, cost, seconds_on) VALUES (:camera, :hour, :off, :peak, :cost, :sec)
     ON CONFLICT (camera, hour) DO UPDATE SET wh_offpeak = wh_offpeak + :off, wh_peak = wh_peak + :peak, cost = cost + :cost, ${ON_SECONDS_UPDATE}`,
  )
  /** `on` : allumée (alimentée par le PoE et puissance > 0) ; absente d'`on` (puissance estimée, pas mesurée) : état inconnu, aucune durée comptée. */
  let previous: { at: number; watts: Map<string, number>; on: Map<string, boolean> } | null = null

  const record = (watts: Map<string, number>, on: Map<string, boolean>, from: number, to: number): void => {
    const slices = slicesOf(from, to)
    db.exec('BEGIN')
    try {
      for (const [camera, power] of watts) {
        for (const slice of slices) {
          const wh = (power * slice.ms) / HOUR_MS
          const off = slice.offPeak ? wh : 0
          const peak = slice.offPeak ? 0 : wh
          const lit = on.get(camera)
          upsert.run({ camera, hour: slice.hour, off, peak, cost: ((off * OFF_PEAK_PRICE_KWH) + (peak * PEAK_PRICE_KWH)) / 1000, sec: lit === undefined ? null : lit ? slice.ms / 1000 : 0 })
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
    let cameras: CameraPower[]
    try {
      cameras = await fetchPower(target)
    } catch (error) {
      ctx.log(`Énergie des caméras : relevé sauté (${messageOf(error)})`)
      return false
    }
    const at = ctx.now()
    try {
      if (previous) record(previous.watts, previous.on, previous.at, Math.min(at, previous.at + MAX_GAP_MS))
      else {
        db.prepare('INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)').run(SINCE_KEY, new Date(at).toISOString())
        markOnTimeSince(db, at)
      }
    } catch (error) {
      ctx.log(`Énergie des caméras : ${messageOf(error)}`)
    }
    const watts = new Map(cameras.map((camera) => [camera.camera, camera.watts]))
    for (const [camera, estimate] of Object.entries(ESTIMATED_WATTS)) if (!watts.has(camera)) watts.set(camera, estimate)
    previous = { at, watts, on: new Map(cameras.map((camera) => [camera.camera, camera.powered && camera.watts > 0])) }
    return true
  }
  /** La dernière puissance connue (W) de chaque caméra ; vide tant qu'aucun relevé n'a réussi. */
  const current = (): Map<string, number> => new Map(previous?.watts ?? [])
  /** Chaque caméra mesurée est-elle allumée en ce moment ? Les estimées n'y sont pas (état inconnu). */
  const currentOn = (): Map<string, boolean> => new Map(previous?.on ?? [])
  return { sample, current, currentOn }
}
