import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OFF_PEAK_PRICE_KWH, PEAK_PRICE_KWH } from './cameraEnergy.ts'
import type { ApiTarget, RackPower } from './power.ts'
import { createDeskEnergy, createFridgeEnergy, createHeatingMeter, createRackEnergy, createWasherEnergy, createTvEnergy, readTvEnergy, readDeskEnergy, readFridgeEnergy, readWasherEnergy, readMeasuredHeating, readRackEnergy, readRackInside } from './rackEnergy.ts'
import { testContext } from './testing.ts'

const at = (iso: string) => Date.parse(iso)
const target: ApiTarget = { url: 'https://api:8080', key: 'k', ca: 'CA', servername: 'localhost' }
const EMPTY = { since: null, kwh: 0, cost: 0, onSeconds: null, onSince: null }

/** Deux échantillonneurs (baie, chauffage) dont la prise répond ce que `answer.current` dit (une mesure ou une erreur). */
const setup = (start: string) => {
  const ctx = testContext()
  ctx.time.set(at(start))
  const answer: { current: RackPower | Error; target: ApiTarget | null } = { current: { watts: 0 }, target }
  const fetch = async (): Promise<RackPower> => {
    if (answer.current instanceof Error) throw answer.current
    return answer.current
  }
  const rack = createRackEnergy(ctx, () => answer.target, fetch)
  const heating = createHeatingMeter(ctx, () => answer.target, fetch)
  const rows = (device: string) => ctx.db.prepare('SELECT device, hour, wh_offpeak, wh_peak, cost, seconds_on FROM machine_energy WHERE device = ? ORDER BY hour').all(device) as Record<string, unknown>[]
  return { ctx, answer, rack, heating, rows }
}
const near = (actual: unknown, expected: number) => assert.ok(Math.abs(Number(actual) - expected) < 1e-9, `${String(actual)} différent de ${expected}`)

test('sans relevé, les totaux sont vides et la baie ne contient rien', () => {
  const { ctx } = setup('2026-12-07T02:00:00Z')
  assert.deepEqual(readRackEnergy(ctx.db), EMPTY)
  assert.deepEqual(readMeasuredHeating(ctx.db), EMPTY)
  assert.deepEqual(readRackInside(ctx.db), { kwh: 0, cost: 0 })
})

test('sans API configurée, rien n’est lu (lecteurs par défaut compris)', async () => {
  const { ctx, answer, rack } = setup('2026-12-07T02:00:00Z')
  answer.target = null
  assert.equal(await rack.sample(), false)
  assert.equal(await createRackEnergy(ctx, () => null).sample(), false)
  assert.equal(await createHeatingMeter(ctx, () => null).sample(), false)
  assert.equal(rack.current(), null)
  assert.deepEqual(readRackEnergy(ctx.db), EMPTY)
})

test('la baie : le premier relevé pose le début, le suivant compte la dernière puissance connue, toujours alimentée', async () => {
  const { ctx, answer, rack, rows } = setup('2026-12-07T02:00:00Z')
  answer.current = { watts: 60 }
  assert.equal(await rack.sample(), true)
  assert.equal(rack.current(), 60)
  assert.equal(readRackEnergy(ctx.db).since, '2026-12-07T02:00:00.000Z')
  assert.deepEqual(rows('baie'), [])
  ctx.time.advance(60_000)
  answer.current = { watts: 30 }
  await rack.sample()
  const [row] = rows('baie')
  assert.equal(row.hour, '2026-12-07T02:00:00.000Z')
  near(row.wh_offpeak, 1)
  assert.equal(row.wh_peak, 0)
  near(row.cost, OFF_PEAK_PRICE_KWH / 1000)
  assert.equal(row.seconds_on, 60)
  ctx.time.advance(60_000)
  await rack.sample()
  near(rows('baie')[0].wh_offpeak, 1.5)
  const totals = readRackEnergy(ctx.db)
  near(totals.kwh, 1.5 / 1000)
  near(totals.cost, (1.5 * OFF_PEAK_PRICE_KWH) / 1000)
  assert.equal(totals.onSeconds, 120)
  assert.equal(totals.onSince, '2026-12-07T02:00:00.000Z')
  assert.deepEqual(readMeasuredHeating(ctx.db), EMPTY)
})

test('un relevé à cheval sur 23:10 (Paris) se partage entre heures pleines et creuses', async () => {
  const { ctx, answer, rack, rows } = setup('2026-11-09T22:08:00Z')
  answer.current = { watts: 60 }
  await rack.sample()
  ctx.time.advance(4 * 60_000)
  await rack.sample()
  const [row] = rows('baie')
  near(row.wh_peak, 2)
  near(row.wh_offpeak, 2)
  near(row.cost, (2 * PEAK_PRICE_KWH + 2 * OFF_PEAK_PRICE_KWH) / 1000)
})

test('le chauffage : le temps allumé ne compte que prise allumée', async () => {
  const { ctx, answer, heating, rows } = setup('2026-12-07T02:00:00Z')
  answer.current = { watts: 1800, on: true }
  await heating.sample()
  ctx.time.advance(60_000)
  answer.current = { watts: 0, on: false }
  await heating.sample()
  ctx.time.advance(60_000)
  await heating.sample()
  const [row] = rows('chauffage')
  near(row.wh_offpeak, 30)
  assert.equal(row.seconds_on, 60)
  const totals = readMeasuredHeating(ctx.db)
  assert.equal(totals.since, '2026-12-07T02:00:00.000Z')
  near(totals.kwh, 0.03)
  assert.equal(totals.onSeconds, 60)
  assert.deepEqual(readRackEnergy(ctx.db), EMPTY)
})

test('un trou de plus de 5 minutes est plafonné ; une prise muette ne compte rien et n’est dite qu’une fois', async () => {
  const { ctx, answer, rack, rows } = setup('2026-12-07T02:00:00Z')
  answer.current = new Error('API : réponse 503')
  assert.equal(await rack.sample(), false)
  assert.deepEqual(ctx.logs.filter((line) => line.includes('baie')), [])
  answer.current = { watts: 12 }
  await rack.sample()
  ctx.time.advance(60 * 60_000)
  await rack.sample()
  near(rows('baie')[0].wh_offpeak, 1)
  answer.current = new Error('API : réponse 502')
  assert.equal(await rack.sample(), false)
  assert.equal(await rack.sample(), false)
  assert.deepEqual(ctx.logs.filter((line) => line.includes('baie')), ['Énergie de la baie réseau : relevé sauté (API : réponse 502)'])
  assert.equal(rack.current(), null)
  ctx.time.advance(60_000)
  answer.current = { watts: 12 }
  await rack.sample()
  near(rows('baie')[0].wh_offpeak, 1)
})

test('la baie contient le mini PC et les caméras depuis l’heure de son premier relevé, pas le chauffage, le frigo ni elle-même', async () => {
  const { ctx, rack } = setup('2026-12-07T02:30:00Z')
  await rack.sample()
  assert.deepEqual(readRackInside(ctx.db), { kwh: 0, cost: 0 })
  ctx.db.exec(`INSERT INTO camera_energy (camera, hour, wh_offpeak, wh_peak, cost) VALUES ('cam', '2026-12-07T01:00:00.000Z', 100, 0, 1), ('cam', '2026-12-07T02:00:00.000Z', 3, 1, 0.25)`)
  ctx.db.exec(`INSERT INTO machine_energy (device, hour, wh_offpeak, wh_peak, cost) VALUES
    ('mini-pc', '2026-12-07T01:00:00.000Z', 100, 0, 1), ('mini-pc', '2026-12-07T03:00:00.000Z', 6, 0, 0.5),
    ('baie', '2026-12-07T03:00:00.000Z', 50, 0, 4), ('chauffage', '2026-12-07T03:00:00.000Z', 70, 0, 8),
    ('frigo', '2026-12-07T03:00:00.000Z', 30, 0, 2), ('bureau', '2026-12-07T03:00:00.000Z', 20, 0, 1), ('lave-linge', '2026-12-07T03:00:00.000Z', 10, 0, 1)`)
  assert.deepEqual(readRackInside(ctx.db), { kwh: 0.01, cost: 0.75 })
})

test('le début survit à un redémarrage ; une base qui échoue est notée sans tout casser', async () => {
  const { ctx, answer, rack } = setup('2026-12-07T02:00:00Z')
  answer.current = { watts: 5 }
  await rack.sample()
  ctx.time.advance(60_000)
  const again = createRackEnergy(ctx, () => target, async () => ({ watts: 5 }))
  await again.sample()
  assert.equal(readRackEnergy(ctx.db).since, '2026-12-07T02:00:00.000Z')
  ctx.db.exec('DROP TABLE machine_energy')
  ctx.time.advance(60_000)
  assert.equal(await again.sample(), true)
  assert.ok(ctx.logs.some((line) => line.startsWith('Énergie de la baie réseau : ') && !line.includes('sauté')))
})

test('le frigo : ses relevés sous l’appareil `frigo`, à part de la baie', async () => {
  const { ctx, rows } = setup('2026-12-07T02:00:00Z')
  const fridge = createFridgeEnergy(ctx, () => target, async () => ({ watts: 60 }))
  assert.deepEqual(readFridgeEnergy(ctx.db), EMPTY)
  assert.equal(await fridge.sample(), true)
  assert.equal(fridge.current(), 60)
  ctx.time.advance(60_000)
  await fridge.sample()
  near(rows('frigo')[0].wh_offpeak, 1)
  assert.equal(readFridgeEnergy(ctx.db).since, '2026-12-07T02:00:00.000Z')
  near(readFridgeEnergy(ctx.db).kwh, 0.001)
  assert.deepEqual(readRackEnergy(ctx.db), EMPTY)
  // Le lecteur par défaut : sans API configurée, rien n'est lu.
  assert.equal(await createFridgeEnergy(ctx, () => null).sample(), false)
})

test('le bureau : la prise moins les deux lampes « ordi », jamais sous zéro ; la machine à laver : sa prise seule', async () => {
  const { ctx, rows } = setup('2026-12-07T02:00:00Z')
  assert.deepEqual(readDeskEnergy(ctx.db), EMPTY)
  assert.deepEqual(readWasherEnergy(ctx.db), EMPTY)
  const state = { watts: 100, lamps: new Map([['ordi 1', 10], ['ordi 2', 15], ['autre', 99]]) }
  const desk = createDeskEnergy(ctx, () => target, () => state.lamps, async () => ({ watts: state.watts }))
  assert.equal(await desk.sample(), true)
  assert.equal(desk.current(), 75)
  ctx.time.advance(60_000)
  await desk.sample()
  near(rows('bureau')[0].wh_offpeak, 75 / 60)
  state.watts = 20
  assert.equal(await desk.sample(), true)
  assert.equal(desk.current(), 0)
  // Sans lampe connue, rien n'est retiré (lecteur de lampes par défaut).
  const bare = createDeskEnergy(ctx, () => target, undefined, async () => ({ watts: 30 }))
  await bare.sample()
  assert.equal(bare.current(), 30)
  assert.equal(await createDeskEnergy(ctx, () => null).sample(), false)
  const washer = createWasherEnergy(ctx, () => target, async () => ({ watts: 2 }))
  assert.equal(await washer.sample(), true)
  assert.equal(washer.current(), 2)
  ctx.time.advance(60_000)
  await washer.sample()
  assert.equal(readWasherEnergy(ctx.db).since, '2026-12-07T02:01:00.000Z')
  assert.equal(await createWasherEnergy(ctx, () => null).sample(), false)
  const tv = createTvEnergy(ctx, () => target, async () => ({ watts: 93, on: true }))
  assert.equal(await tv.sample(), true)
  assert.equal(tv.current(), 93)
  assert.equal(readTvEnergy(ctx.db).since, '2026-12-07T02:02:00.000Z')
  assert.equal(await createTvEnergy(ctx, () => null).sample(), false)
})
