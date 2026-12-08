import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAX_SERIES_DAYS, readEnergySeries, readHeatingRuns } from './energySeries.ts'
import { HEATER_WATTS } from './heatingEnergy.ts'
import { HEATING_MEASURED_SINCE_KEY } from './rackEnergy.ts'
import { testContext } from './testing.ts'

const seconds = (iso: string) => Math.floor(Date.parse(iso) / 1000)
const H10 = '2026-12-07T10:00:00.000Z'
const H11 = '2026-12-07T11:00:00.000Z'

test('sans donnée, aucune série ni chauffe', () => {
  const { db } = testContext()
  assert.deepEqual(readEnergySeries(db, seconds(H10), seconds(H11)), [])
  assert.deepEqual(readHeatingRuns(db, seconds(H10), seconds(H11)), [])
})

test('un point par source et par heure, du plus ancien au plus récent ; le journal du chauffage compte à l’heure du début', () => {
  const { db } = testContext()
  db.exec(`INSERT INTO camera_energy (camera, hour, wh_offpeak, wh_peak, cost) VALUES ('a', '${H10}', 1, 2, 0.1), ('b', '${H10}', 3, 0, 0.2), ('a', '2026-12-07T08:00:00.000Z', 9, 9, 9)`)
  db.exec(`INSERT INTO lamp_energy (lamp, hour, wh_offpeak, wh_peak, cost) VALUES ('Spot', '${H11}', 4, 0, 0.5)`)
  db.exec(`INSERT INTO ac_energy (unit, hour, wh_offpeak, wh_peak, cost) VALUES ('salon', '${H11}', 0, 300, 3)`)
  db.exec(`INSERT INTO machine_energy (device, hour, wh_offpeak, wh_peak, cost) VALUES ('mini-pc', '${H10}', 7, 0, 0.7), ('baie', '${H10}', 40, 0, 4), ('chauffage', '${H11}', 500, 0, 5)`)
  db.exec(`INSERT INTO heating_log (started_at, origin, minutes, cost) VALUES (${seconds(H10) + 60}, 'auto', 6, 0.03), (${seconds(H10) + 1800}, 'manuel', 3, NULL), (${seconds(H11) + 3600}, 'auto', 5, 1)`)
  // Le début demandé au milieu de l'heure garde toute l'heure.
  const points = readEnergySeries(db, seconds(H10) + 900, seconds(H11) + 1800)
  assert.deepEqual(points, [
    { source: 'cameras', at: seconds(H10), wh: 6, cost: 0.30000000000000004 },
    { source: 'machine', at: seconds(H10), wh: 7, cost: 0.7 },
    { source: 'rack', at: seconds(H10), wh: 40, cost: 4 },
    { source: 'heating', at: seconds(H10), wh: (9 / 60) * HEATER_WATTS, cost: 0.03 },
    { source: 'lamps', at: seconds(H11), wh: 4, cost: 0.5 },
    { source: 'heating', at: seconds(H11), wh: 500, cost: 5 },
    { source: 'ac', at: seconds(H11), wh: 300, cost: 3 },
  ])
})

test('dès que la prise du chauffage mesure, le journal ne compte plus que les activations d’avant', () => {
  const { db } = testContext()
  db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?)').run(HEATING_MEASURED_SINCE_KEY, new Date((seconds(H10) + 600) * 1000).toISOString())
  db.exec(`INSERT INTO heating_log (started_at, origin, minutes, cost) VALUES (${seconds(H10)}, 'auto', 6, NULL), (${seconds(H10) + 600}, 'auto', 6, 2), (${seconds(H11)}, 'auto', 6, 2)`)
  assert.deepEqual(readEnergySeries(db, seconds(H10), seconds(H11) + 60), [{ source: 'heating', at: seconds(H10), wh: 200, cost: 0 }])
})

test('la fenêtre est ramenée aux jours servis au plus', () => {
  const { db } = testContext()
  const to = seconds(H11)
  const old = new Date((to - (MAX_SERIES_DAYS + 1) * 86_400) * 1000).toISOString()
  db.exec(`INSERT INTO lamp_energy (lamp, hour, wh_offpeak, wh_peak, cost) VALUES ('Spot', '${old}', 4, 0, 0.5), ('Spot', '${H10}', 1, 0, 0.1)`)
  assert.deepEqual(readEnergySeries(db, 0, to), [{ source: 'lamps', at: seconds(H10), wh: 1, cost: 0.1 }])
})

test('les chauffes : leurs mesures et la moyenne au-dessus de 5 W ; sans détail, la moyenne seule ; une heure avant la fenêtre comprise', () => {
  const { db } = testContext()
  const from = seconds(H10)
  db.exec(`INSERT INTO heating_log (started_at, origin, minutes, watts) VALUES
    (${from - 7200}, 'auto', 5, '1800'), (${from - 1800}, 'auto', 5, '0, 1800, 1900, x, 2'), (${from + 60}, 'manuel', 2, NULL), (${from + 600}, 'auto', 1, '0, 3'), (${from + 7200}, 'auto', 5, '1800')`)
  assert.deepEqual(readHeatingRuns(db, from, from + 3600), [
    { at: from - 1800, seconds: 300, watts: [0, 1800, 1900, 2], mean: 1850 },
    { at: from + 60, seconds: 120, watts: [], mean: null },
    { at: from + 600, seconds: 60, watts: [0, 3], mean: null },
  ])
  assert.deepEqual(readHeatingRuns(db, from, from + 3600, false), [
    { at: from - 1800, seconds: 300, watts: [], mean: 1850 },
    { at: from + 60, seconds: 120, watts: [], mean: null },
    { at: from + 600, seconds: 60, watts: [], mean: null },
  ])
})

test('le frigo a sa propre source, hors du mini PC', () => {
  const { db } = testContext()
  db.exec(`INSERT INTO machine_energy (device, hour, wh_offpeak, wh_peak, cost) VALUES ('frigo', '${H10}', 30, 0, 2)`)
  assert.deepEqual(readEnergySeries(db, seconds(H10), seconds(H11)), [{ source: 'fridge', at: seconds(H10), wh: 30, cost: 2 }])
})
