import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCameraEnergy, ESTIMATED_WATTS, isOffPeak, OFF_PEAK_PRICE_KWH, PEAK_PRICE_KWH, readCameraEnergy, slicesOf, type PowerFetcher } from './cameraEnergy.ts'
import type { ApiTarget } from './power.ts'
import { testContext } from './testing.ts'

const target: ApiTarget = { url: 'https://api:8080', key: 'k', ca: 'CA', servername: 'localhost' }
const at = (iso: string) => Date.parse(iso)
const cam = (camera: string, watts: number) => ({ camera, watts, powered: watts > 0 })

/** Un échantillonneur dont l'API répond ce que `answer.current` dit (un tableau, ou une erreur). */
const setup = (start: string) => {
  const ctx = testContext()
  ctx.time.set(at(start))
  const answer: { current: ReturnType<typeof cam>[] | Error } = { current: [] }
  const fetchPower: PowerFetcher = async () => {
    if (answer.current instanceof Error) throw answer.current
    return answer.current
  }
  const energy = createCameraEnergy(ctx, () => target, fetchPower)
  const rows = () => ctx.db.prepare('SELECT camera, hour, wh_offpeak, wh_peak, cost, seconds_on FROM camera_energy ORDER BY camera, hour').all() as Record<string, unknown>[]
  return { ctx, answer, energy, rows }
}
const near = (actual: unknown, expected: number) => assert.ok(Math.abs(Number(actual) - expected) < 1e-9, `${String(actual)} différent de ${expected}`)

test('isOffPeak : la plage 23:10 → 07:10 passe minuit', () => {
  // Novembre : Paris = UTC + 1.
  assert.equal(isOffPeak(at('2026-11-09T22:09:00Z')), false)
  assert.equal(isOffPeak(at('2026-11-09T22:10:00Z')), true)
  assert.equal(isOffPeak(at('2026-11-10T06:09:00Z')), true)
  assert.equal(isOffPeak(at('2026-11-10T06:10:00Z')), false)
})

test('slicesOf : coupé à chaque minute, jamais à cheval sur une heure', () => {
  const slices = slicesOf(at('2026-11-09T09:59:30Z'), at('2026-11-09T10:00:30Z'))
  assert.deepEqual(
    slices.map((s) => [s.hour, s.ms]),
    [
      ['2026-11-09T09:00:00.000Z', 30_000],
      ['2026-11-09T10:00:00.000Z', 30_000],
    ],
  )
  assert.deepEqual(slicesOf(5, 5), [])
})

test('readCameraEnergy : les caméras dans leur ordre d’arrivée, les autres après', () => {
  const { ctx } = setup('2026-11-09T02:00:00Z')
  ctx.db.exec("INSERT INTO camera_energy (camera, hour, wh_offpeak, wh_peak, cost) VALUES ('zebre', 'h', 1, 0, 0.1), ('voliere-toit', 'h', 1, 0, 0.1), ('voliere-interieur', 'h', 1, 0, 0.1), ('abeille', 'h', 1, 0, 0.1)")
  assert.deepEqual(
    readCameraEnergy(ctx.db).cameras.map((c) => c.camera),
    ['voliere-interieur', 'voliere-toit', 'abeille', 'zebre'],
  )
})

test('un relevé normal en heures creuses : le premier pose la date de départ, le suivant compte la dernière puissance connue', async () => {
  const { ctx, answer, energy, rows } = setup('2026-11-09T02:00:00Z')
  assert.equal(readCameraEnergy(ctx.db).since, null)
  answer.current = [cam('a', 6), cam('b', 12)]
  assert.equal(await energy.sample(), true)
  assert.equal(readCameraEnergy(ctx.db).since, '2026-11-09T02:00:00.000Z')
  assert.deepEqual(rows(), [])
  ctx.time.advance(60_000)
  answer.current = [cam('a', 100), cam('b', 100)]
  await energy.sample()
  const [a, b, ...estimated] = rows()
  assert.equal(a.camera, 'a')
  assert.equal(a.hour, '2026-11-09T02:00:00.000Z')
  near(a.wh_offpeak, 0.1)
  assert.equal(a.wh_peak, 0)
  near(a.cost, (0.1 * OFF_PEAK_PRICE_KWH) / 1000)
  near(b.wh_offpeak, 0.2)
  // un deuxième relevé s'ajoute à la même ligne (UPSERT) avec la puissance du relevé précédent
  ctx.time.advance(60_000)
  await energy.sample()
  near(rows()[0].wh_offpeak, 0.1 + 100 / 60)
  const totals = readCameraEnergy(ctx.db)
  assert.deepEqual(
    totals.cameras.map((c) => c.camera),
    ['potager', 'portail', 'a', 'b'],
  )
  assert.deepEqual(
    estimated.map((row) => row.camera),
    ['portail', 'potager'],
  )
  const estimatedWh = Object.values(ESTIMATED_WATTS).reduce((sum, w) => sum + w, 0)
  near(totals.total.kwh, (0.1 + 0.2 + 200 / 60 + (estimatedWh / 60) * 2) / 1000)
  near(
    totals.total.cost,
    totals.cameras.reduce((sum, c) => sum + c.cost, 0),
  )
})

test('un relevé à cheval sur 23:10 (Paris) se partage entre heures pleines et creuses, aux prix constants', async () => {
  const { ctx, answer, energy, rows } = setup('2026-11-09T22:08:00Z')
  answer.current = [cam('a', 60)]
  await energy.sample()
  ctx.time.advance(4 * 60_000)
  await energy.sample()
  const [row] = rows()
  assert.equal(row.hour, '2026-11-09T22:00:00.000Z')
  near(row.wh_peak, 2)
  near(row.wh_offpeak, 2)
  near(row.cost, (2 * PEAK_PRICE_KWH + 2 * OFF_PEAK_PRICE_KWH) / 1000)
})

test('un trou de plus de 5 minutes est plafonné ; une panne de l’API ne compte rien', async () => {
  const { ctx, answer, energy, rows } = setup('2026-11-09T02:00:00Z')
  answer.current = [cam('a', 12)]
  await energy.sample()
  ctx.time.advance(2 * 60_000)
  answer.current = new Error('API : pas de réponse')
  assert.equal(await energy.sample(), false)
  assert.deepEqual(rows(), [])
  assert.ok(ctx.logs.some((line) => line.includes('relevé sauté (API : pas de réponse)')))
  ctx.time.advance(60 * 60_000)
  answer.current = [cam('a', 0)]
  await energy.sample()
  near(rows()[0].wh_offpeak, 1)
})

test('une caméra éteinte (0 W) ne consomme rien ; sans API configurée, rien ne se passe', async () => {
  const { ctx, answer, energy, rows } = setup('2026-11-09T02:00:00Z')
  answer.current = [cam('a', 0)]
  await energy.sample()
  ctx.time.advance(60_000)
  await energy.sample()
  assert.equal(rows()[0].wh_offpeak, 0)
  assert.equal(rows()[0].cost, 0)
  const none = createCameraEnergy(ctx, () => null)
  assert.equal(await none.sample(), false)
})

test('la date de départ survit à un redémarrage ; une base qui échoue est notée sans tout casser', async () => {
  const { ctx, answer, energy } = setup('2026-11-09T02:00:00Z')
  answer.current = [cam('a', 5)]
  await energy.sample()
  ctx.time.advance(60_000)
  const again = createCameraEnergy(ctx, () => target, async () => [cam('a', 5)])
  await again.sample()
  assert.equal(readCameraEnergy(ctx.db).since, '2026-11-09T02:00:00.000Z')
  ctx.db.exec('DROP TABLE camera_energy')
  ctx.time.advance(60_000)
  assert.equal(await again.sample(), true)
  assert.ok(ctx.logs.some((line) => line.startsWith('Énergie des caméras : ') && !line.includes('sauté')))
})

test('current : vide avant le premier relevé, puis la dernière puissance de chaque caméra', async () => {
  const { answer, energy } = setup('2026-11-09T02:00:00Z')
  assert.deepEqual([...energy.current()], [])
  answer.current = [cam('a', 6), cam('b', 12)]
  await energy.sample()
  assert.deepEqual([...energy.current()], [['a', 6], ['b', 12], ...Object.entries(ESTIMATED_WATTS)])
})

test('le temps allumé : une caméra alimentée avec une puissance > 0 compte le temps écoulé, éteinte 0, estimée rien', async () => {
  const { ctx, answer, energy, rows } = setup('2026-11-09T02:00:00Z')
  answer.current = [cam('on', 6), { camera: 'off', watts: 0, powered: false }, { camera: 'zero', watts: 0, powered: true }]
  await energy.sample()
  assert.deepEqual(readCameraEnergy(ctx.db).cameras, [])
  ctx.time.advance(60_000)
  await energy.sample()
  ctx.time.advance(90_000)
  await energy.sample()
  const seconds = Object.fromEntries(rows().map((row) => [row.camera, row.seconds_on]))
  assert.equal(seconds.on, 150)
  assert.equal(seconds.off, 0)
  assert.equal(seconds.zero, 0)
  assert.equal(seconds.potager, null)
  const totals = readCameraEnergy(ctx.db).cameras
  assert.deepEqual(totals.find((c) => c.camera === 'on')?.onSeconds, 150)
  assert.equal(totals.find((c) => c.camera === 'on')?.onSince, '2026-11-09T02:00:00.000Z')
  assert.deepEqual(totals.find((c) => c.camera === 'off')?.onSeconds, 0)
  assert.equal(totals.find((c) => c.camera === 'potager')?.onSeconds, null)
  assert.equal(totals.find((c) => c.camera === 'potager')?.onSince, null)
  assert.deepEqual([...energy.currentOn()].sort(), [['off', false], ['on', true], ['zero', false]])
})

test('le temps allumé : un trou de plus de 5 minutes est plafonné, une ligne d\'avant (NULL) repart de zéro et le total ignore les inconnus', async () => {
  const { ctx, answer, energy, rows } = setup('2026-11-09T02:00:00Z')
  ctx.db.exec("INSERT INTO camera_energy (camera, hour, wh_offpeak, wh_peak, cost) VALUES ('a', '2026-11-09T02:00:00.000Z', 1, 0, 0.1), ('a', '2026-11-09T01:00:00.000Z', 1, 0, 0.1)")
  assert.equal(readCameraEnergy(ctx.db).cameras[0].onSeconds, null)
  assert.deepEqual([...energy.currentOn()], [])
  answer.current = [cam('a', 12)]
  await energy.sample()
  ctx.time.advance(60 * 60_000)
  await energy.sample()
  const row = rows().find((r) => r.camera === 'a' && r.hour === '2026-11-09T02:00:00.000Z')
  assert.equal(row?.seconds_on, 300)
  assert.equal(rows().find((r) => r.camera === 'a' && r.hour === '2026-11-09T01:00:00.000Z')?.seconds_on, null)
  assert.equal(readCameraEnergy(ctx.db).cameras.find((c) => c.camera === 'a')?.onSeconds, 300)
})

test('ESTIMATED_WATTS : une caméra absente de /poe compte sa puissance estimée, la mesure l’emporte dès qu’elle arrive', async () => {
  assert.deepEqual(ESTIMATED_WATTS, { potager: 5.1, portail: 7.1 })
  const { answer, energy } = setup('2026-11-09T02:00:00Z')
  answer.current = [cam('a', 6)]
  await energy.sample()
  assert.equal(energy.current().get('potager'), 5.1)
  assert.equal(energy.current().get('portail'), 7.1)
  answer.current = [cam('a', 6), cam('potager', 4.2)]
  await energy.sample()
  assert.equal(energy.current().get('potager'), 4.2)
  assert.equal(energy.current().get('portail'), 7.1)
})
