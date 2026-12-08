import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HEATER_WATTS, readHeatingEnergy } from './heatingEnergy.ts'
import { createHeatingLogTable } from './heatingLog.ts'
import { HEATING_MEASURED_SINCE_KEY } from './rackEnergy.ts'
import { testContext } from './testing.ts'

test('sans activation, tout est vide', () => {
  const ctx = testContext()
  createHeatingLogTable(ctx.db)
  assert.deepEqual(readHeatingEnergy(ctx.db, 1000), { since: null, kwh: 0, cost: 0, onSeconds: null, onSince: null, watts: 0 })
})

test('somme les minutes allumées en kWh et les coûts, et dit si une activation est en cours', () => {
  const ctx = testContext()
  createHeatingLogTable(ctx.db)
  ctx.db.exec("INSERT INTO heating_log (started_at, origin, minutes, cost) VALUES (1000, 'auto', 30, 0.1), (5000, 'manuel', 90, NULL)")
  const done = readHeatingEnergy(ctx.db, 20000)
  assert.equal(done.since, new Date(1000 * 1000).toISOString())
  assert.equal(done.kwh, (120 / 60) * (HEATER_WATTS / 1000))
  assert.equal(done.cost, 0.1)
  assert.equal(done.watts, 0)
  assert.equal(done.onSeconds, 120 * 60)
  assert.equal(done.onSince, new Date(1000 * 1000).toISOString())
  assert.equal(readHeatingEnergy(ctx.db, 5100).watts, HEATER_WATTS)
})

test('dès que la prise mesure : le journal d’avant le premier relevé, la mesure après', () => {
  const ctx = testContext()
  createHeatingLogTable(ctx.db)
  ctx.db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?)').run(HEATING_MEASURED_SINCE_KEY, new Date(5000 * 1000).toISOString())
  ctx.db.exec("INSERT INTO heating_log (started_at, origin, minutes, cost) VALUES (1000, 'auto', 30, 0.1), (5000, 'manuel', 90, 0.4)")
  ctx.db.exec("INSERT INTO machine_energy (device, hour, wh_offpeak, wh_peak, cost, seconds_on) VALUES ('chauffage', '1970-01-01T01:00:00.000Z', 500, 0, 0.25, 600), ('baie', '1970-01-01T01:00:00.000Z', 900, 0, 9, 600)")
  const totals = readHeatingEnergy(ctx.db, 20000)
  assert.equal(totals.kwh, (30 / 60) * (HEATER_WATTS / 1000) + 0.5)
  assert.equal(totals.cost, 0.35)
  // Le temps allumé reste celui du journal entier.
  assert.equal(totals.onSeconds, 120 * 60)
  assert.equal(totals.since, new Date(1000 * 1000).toISOString())
})
