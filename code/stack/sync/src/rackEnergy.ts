// L'énergie MESURÉE par les trois prises Tapo P110 de la maison, lues chez House API chaque minute :
// - le frigo (`GET /fridge`, lecture seule), appareil `frigo` ;
// - le bureau (`GET /desk`, lecture seule : PC fixe, écrans, deux ESP32), appareil `bureau` ;
// - la machine à laver (`GET /washer`, lecture seule), appareil `lave-linge` ;
// - la baie réseau (`GET /rack`, lecture seule : cette prise n'est jamais commandée) : elle alimente le mini PC, les deux switchs (donc les caméras PoE),
//   la box et le pont Hue. Cette mesure CONTIENT déjà les caméras et le mini PC, suivis ailleurs : la page la montre à part, hors du total ;
// - le chauffage de la volière (`GET /plug`, `watts`) : la mesure remplace, à partir de son premier relevé, l'estimation « minutes × puissance du radiateur ».
// Même méthode que les autres énergies : « dernière puissance connue × temps écoulé », rangée par heure dans la table `machine_energy` sous l'appareil
// `baie` ou `chauffage` (onglet Base), avec le coût au tarif heures creuses / pleines (constantes de `cameraEnergy.ts`).
// Rien n'est inventé : si l'API ou la prise ne répond pas, le tour est sauté ; un trou de plus de 5 minutes n'est pas rattrapé.
import type { DatabaseSync } from 'node:sqlite'
import { HOUR_MS, MAX_GAP_MS, OFF_PEAK_PRICE_KWH, PEAK_PRICE_KWH, slicesOf } from './cameraEnergy.ts'
import { messageOf, type Context } from './context.ts'
import { fetchDeskPower, fetchFridgePower, fetchHeatingPower, fetchRackPower, fetchTvPower, fetchWasherPower, type ApiTarget, type RackPower } from './power.ts'

/** La table du mini PC, partagée : la colonne `device` distingue les appareils. */
const PLUG_ENERGY_TABLE = 'machine_energy'
export const RACK_DEVICE = 'baie'
export const HEATING_DEVICE = 'chauffage'
export const FRIDGE_DEVICE = 'frigo'
const FRIDGE_SINCE_KEY = 'fridge_energy_since'
export const DESK_DEVICE = 'bureau'
const DESK_SINCE_KEY = 'desk_energy_since'
export const WASHER_DEVICE = 'lave-linge'
const WASHER_SINCE_KEY = 'washer_energy_since'
export const TV_DEVICE = 'television'
const TV_SINCE_KEY = 'tv_energy_since'
/** Le début de chaque suivi (ISO), dans app_settings : posé au premier relevé. */
const RACK_SINCE_KEY = 'rack_energy_since'
export const HEATING_MEASURED_SINCE_KEY = 'heating_measured_since'

export interface RackEnergyTotals {
  /** Le début du suivi (ISO) ; null tant qu'aucun relevé n'a réussi. */
  since: string | null
  kwh: number
  cost: number
  /** Le temps allumé relevé ; nul si jamais relevé ; `onSince` : le début du suivi. */
  onSeconds: number | null
  onSince: string | null
}

const readPlugEnergy = (db: DatabaseSync, device: string, sinceKey: string): RackEnergyTotals => {
  const since = (db.prepare('SELECT value FROM app_settings WHERE key = ?').get(sinceKey) as { value: string } | undefined)?.value ?? null
  const row = db.prepare(`SELECT SUM(wh_offpeak + wh_peak) AS wh, SUM(cost) AS cost, SUM(seconds_on) AS seconds FROM ${PLUG_ENERGY_TABLE} WHERE device = ?`).get(device) as { wh: number | null; cost: number | null; seconds: number | null }
  return { since, kwh: (row.wh ?? 0) / 1000, cost: row.cost ?? 0, onSeconds: row.seconds, onSince: row.seconds === null ? null : since }
}

/** Les totaux de la baie réseau depuis le début. */
export const readRackEnergy = (db: DatabaseSync): RackEnergyTotals => readPlugEnergy(db, RACK_DEVICE, RACK_SINCE_KEY)

/** Ce que le mini PC (processeur) et les caméras, contenus dans la baie, ont consommé depuis l'heure du premier relevé de la baie (0 avant tout relevé). */
export const readRackInside = (db: DatabaseSync): { kwh: number; cost: number } => {
  const since = readRackEnergy(db).since
  if (since === null) return { kwh: 0, cost: 0 }
  const hour = new Date(Math.floor(Date.parse(since) / HOUR_MS) * HOUR_MS).toISOString()
  const cameras = db.prepare('SELECT SUM(wh_offpeak + wh_peak) AS wh, SUM(cost) AS cost FROM camera_energy WHERE hour >= ?').get(hour) as { wh: number | null; cost: number | null }
  const machine = db.prepare(`SELECT SUM(wh_offpeak + wh_peak) AS wh, SUM(cost) AS cost FROM ${PLUG_ENERGY_TABLE} WHERE device NOT IN (?, ?, ?, ?, ?, ?) AND hour >= ?`).get(RACK_DEVICE, HEATING_DEVICE, FRIDGE_DEVICE, DESK_DEVICE, WASHER_DEVICE, TV_DEVICE, hour) as { wh: number | null; cost: number | null }
  return { kwh: ((cameras.wh ?? 0) + (machine.wh ?? 0)) / 1000, cost: (cameras.cost ?? 0) + (machine.cost ?? 0) }
}

/** Les totaux mesurés du chauffage depuis son premier relevé (`since` null : jamais mesuré). */
export const readMeasuredHeating = (db: DatabaseSync): RackEnergyTotals => readPlugEnergy(db, HEATING_DEVICE, HEATING_MEASURED_SINCE_KEY)

/** Les totaux du bureau depuis son premier relevé. */
export const readDeskEnergy = (db: DatabaseSync): RackEnergyTotals => readPlugEnergy(db, DESK_DEVICE, DESK_SINCE_KEY)

/** Les totaux de la machine à laver depuis son premier relevé. */
export const readWasherEnergy = (db: DatabaseSync): RackEnergyTotals => readPlugEnergy(db, WASHER_DEVICE, WASHER_SINCE_KEY)

/** Les totaux estimés de la box télé et de la télé depuis le premier relevé. */
export const readTvEnergy = (db: DatabaseSync): RackEnergyTotals => readPlugEnergy(db, TV_DEVICE, TV_SINCE_KEY)

/** Les totaux du frigo depuis son premier relevé. */
export const readFridgeEnergy = (db: DatabaseSync): RackEnergyTotals => readPlugEnergy(db, FRIDGE_DEVICE, FRIDGE_SINCE_KEY)

export type RackFetcher = (target: ApiTarget) => Promise<RackPower>

/** Le relevé de chaque minute d'une prise : `targetOf` rend la cible de l'API (null : non configurée, on ne fait rien). */
const createPlugEnergy = (ctx: Context, targetOf: () => ApiTarget | null, spec: { device: string; sinceKey: string; name: string; fetch: RackFetcher; minus?: () => number }) => {
  const { db } = ctx
  const upsert = db.prepare(
    `INSERT INTO ${PLUG_ENERGY_TABLE} (device, hour, wh_offpeak, wh_peak, cost, seconds_on) VALUES (:device, :hour, :off, :peak, :cost, :sec)
     ON CONFLICT (device, hour) DO UPDATE SET wh_offpeak = wh_offpeak + :off, wh_peak = wh_peak + :peak, cost = cost + :cost, seconds_on = COALESCE(seconds_on, 0) + :sec`,
  )
  let previous: { at: number; watts: number; on: boolean } | null = null

  const record = (watts: number, on: boolean, from: number, to: number): void => {
    const slices = slicesOf(from, to)
    db.exec('BEGIN')
    try {
      for (const slice of slices) {
        const wh = (watts * slice.ms) / HOUR_MS
        const off = slice.offPeak ? wh : 0
        const peak = slice.offPeak ? 0 : wh
        upsert.run({ device: spec.device, hour: slice.hour, off, peak, cost: ((off * OFF_PEAK_PRICE_KWH) + (peak * PEAK_PRICE_KWH)) / 1000, sec: on ? slice.ms / 1000 : 0 })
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
    let plug: RackPower
    try {
      plug = await spec.fetch(target)
    } catch (error) {
      // La prise n'est pas forcément configurée (503) ni mesurée (Kasa) : pas de ligne de journal à chaque minute, la dernière puissance est oubliée.
      if (previous) ctx.log(`Énergie ${spec.name} : relevé sauté (${messageOf(error)})`)
      previous = null
      return false
    }
    const at = ctx.now()
    try {
      if (previous) record(previous.watts, previous.on, previous.at, Math.min(at, previous.at + MAX_GAP_MS))
      else db.prepare('INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)').run(spec.sinceKey, new Date(at).toISOString())
    } catch (error) {
      ctx.log(`Énergie ${spec.name} : ${messageOf(error)}`)
    }
    // Ce que la prise porte et qui est compté ailleurs (`minus`) est retiré, jamais sous zéro.
    previous = { at, watts: spec.minus ? Math.max(0, plug.watts - spec.minus()) : plug.watts, on: plug.on ?? true }
    return true
  }
  /** La dernière puissance connue (W) ; null tant qu'aucun relevé n'a réussi. */
  const current = (): number | null => previous?.watts ?? null
  return { sample, current }
}

/** La baie réseau : toujours alimentée tant qu'elle répond. */
export const createRackEnergy = (ctx: Context, targetOf: () => ApiTarget | null, fetchRack: RackFetcher = fetchRackPower) =>
  createPlugEnergy(ctx, targetOf, { device: RACK_DEVICE, sinceKey: RACK_SINCE_KEY, name: 'de la baie réseau', fetch: fetchRack })

/** Le frigo : toujours alimenté tant que sa prise répond. */
export const createFridgeEnergy = (ctx: Context, targetOf: () => ApiTarget | null, fetchFridge: RackFetcher = fetchFridgePower) =>
  createPlugEnergy(ctx, targetOf, { device: FRIDGE_DEVICE, sinceKey: FRIDGE_SINCE_KEY, name: 'du frigo', fetch: fetchFridge })

/** Les deux lampes Hue du bureau (`ordi 1`, `ordi 2`) sont branchées sur la prise du bureau, mais comptées dans les lampes Hue : leur puissance est retirée de la mesure du bureau. */
export const DESK_LAMPS = ['ordi 1', 'ordi 2']

/** Le bureau (PC fixe, écrans, ESP32) : toujours alimenté tant que sa prise répond ; `lamps` rend la puissance (estimée) de chaque lampe, pour retirer celles du bureau. */
export const createDeskEnergy = (ctx: Context, targetOf: () => ApiTarget | null, lamps: () => Map<string, number> = () => new Map(), fetchDesk: RackFetcher = fetchDeskPower) =>
  createPlugEnergy(ctx, targetOf, {
    device: DESK_DEVICE,
    sinceKey: DESK_SINCE_KEY,
    name: 'du bureau',
    fetch: fetchDesk,
    minus: () => DESK_LAMPS.reduce((sum, lamp) => sum + (lamps().get(lamp) ?? 0), 0),
  })

/** La machine à laver : toujours alimentée tant que sa prise répond (au repos, quelques dixièmes de watt). */
export const createWasherEnergy = (ctx: Context, targetOf: () => ApiTarget | null, fetchWasher: RackFetcher = fetchWasherPower) =>
  createPlugEnergy(ctx, targetOf, { device: WASHER_DEVICE, sinceKey: WASHER_SINCE_KEY, name: 'de la machine à laver', fetch: fetchWasher })

/** La box télé et la télé : pas de prise, la puissance est estimée d'après l'état de la box dans la Freebox (allumée : télé et box ; éteinte : veille) ; le temps allumé est celui où la box l'est. */
export const createTvEnergy = (ctx: Context, targetOf: () => ApiTarget | null, fetchTv: RackFetcher = fetchTvPower) =>
  createPlugEnergy(ctx, targetOf, { device: TV_DEVICE, sinceKey: TV_SINCE_KEY, name: 'de la box télé', fetch: fetchTv })

/** Le chauffage de la volière, quand sa prise mesure (Tapo) : le temps allumé ne compte que prise allumée. */
export const createHeatingMeter = (ctx: Context, targetOf: () => ApiTarget | null, fetchHeating: RackFetcher = fetchHeatingPower) =>
  createPlugEnergy(ctx, targetOf, { device: HEATING_DEVICE, sinceKey: HEATING_MEASURED_SINCE_KEY, name: 'du chauffage', fetch: fetchHeating })
