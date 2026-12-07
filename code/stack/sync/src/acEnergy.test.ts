import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createAcEnergy, readAcEnergy, type AcFetcher } from './acEnergy.ts'
import { OFF_PEAK_PRICE_KWH, PEAK_PRICE_KWH } from './cameraEnergy.ts'
import type { AcPower, ApiTarget } from './power.ts'
import { testContext } from './testing.ts'

const target: ApiTarget = { url: 'https://api:8080', key: 'k', ca: 'CA', servername: 'localhost' }
const at = (iso: string) => Date.parse(iso)
const unit = (id: string, watts: number, on = true, name = id.toUpperCase()): AcPower => ({ unit: id, name, watts, on })

/** Un échantillonneur dont l'API répond ce que `answer.current` dit (un tableau, ou une erreur). */
const setup = (start: string) => {
  const ctx = testContext()
  ctx.time.set(at(start))
  const answer: { current: AcPower[] | Error } = { current: [] }
  const fetchAc: AcFetcher = async () => {
    if (answer.current instanceof Error) throw answer.current
    return answer.current
  }
  const energy = createAcEnergy(ctx, () => target, fetchAc)
  const rows = () => ctx.db.prepare('SELECT unit, hour, wh_offpeak, wh_peak, cost, seconds_on FROM ac_energy ORDER BY unit, hour').all() as Record<string, unknown>[]
  return { ctx, answer, energy, rows }
}
const near = (actual: unknown, expected: number) => assert.ok(Math.abs(Number(actual) - expected) < 1e-9, `${String(actual)} différent de ${expected}`)

test('readAcEnergy : l’unité la plus gourmande d’abord ; sans durée relevée, ni temps allumée ni « depuis »', () => {
  const { ctx } = setup('2026-12-07T02:00:00Z')
  ctx.db.exec("INSERT INTO ac_energy (unit, hour, wh_offpeak, wh_peak, cost) VALUES ('salon', 'h', 1, 0, 0.1), ('chambre-matou', 'h', 500, 0, 0.5), ('chambre-invite', 'h', 2, 1, 0.2)")
  const totals = readAcEnergy(ctx.db)
  assert.equal(totals.since, null)
  assert.deepEqual(
    totals.units.map((u) => [u.unit, u.onSeconds, u.onSince]),
    [
      ['chambre-matou', null, null],
      ['chambre-invite', null, null],
      ['salon', null, null],
    ],
  )
  near(totals.total.kwh, 0.504)
  near(totals.total.cost, 0.8)
})

test('un relevé normal en heures creuses : le premier pose la date de départ, le suivant compte la dernière puissance connue', async () => {
  const { ctx, answer, energy, rows } = setup('2026-12-07T02:00:00Z')
  assert.deepEqual(readAcEnergy(ctx.db), { since: null, units: [], total: { kwh: 0, cost: 0 } })
  answer.current = [unit('chambre-matou', 600, false), unit('salon', 12)]
  assert.equal(await energy.sample(), true)
  assert.equal(readAcEnergy(ctx.db).since, '2026-12-07T02:00:00.000Z')
  assert.deepEqual(rows(), [])
  ctx.time.advance(60_000)
  answer.current = [unit('chambre-matou', 100), unit('salon', 100)]
  await energy.sample()
  const [group, salon] = rows()
  assert.equal(group.unit, 'chambre-matou')
  assert.equal(group.hour, '2026-12-07T02:00:00.000Z')
  near(group.wh_offpeak, 10)
  assert.equal(group.wh_peak, 0)
  near(group.cost, (10 * OFF_PEAK_PRICE_KWH) / 1000)
  // commandée à l'arrêt : sa puissance compte (le groupe extérieur), pas son temps allumée
  assert.equal(group.seconds_on, 0)
  near(salon.wh_offpeak, 0.2)
  assert.equal(salon.seconds_on, 60)
  // un deuxième relevé s'ajoute à la même ligne (UPSERT) avec la puissance du relevé précédent
  ctx.time.advance(60_000)
  await energy.sample()
  near(rows()[0].wh_offpeak, 10 + 100 / 60)
  assert.equal(rows()[0].seconds_on, 60)
  const totals = readAcEnergy(ctx.db)
  assert.deepEqual(
    totals.units.map((u) => [u.unit, u.onSeconds, u.onSince]),
    [
      ['chambre-matou', 60, '2026-12-07T02:00:00.000Z'],
      ['salon', 120, '2026-12-07T02:00:00.000Z'],
    ],
  )
  near(totals.total.kwh, (10 + 0.2 + 200 / 60) / 1000)
  near(totals.total.cost, totals.units[0].cost + totals.units[1].cost)
})

test('un relevé à cheval sur 23:10 (Paris) se partage entre heures pleines et creuses, aux prix constants', async () => {
  const { ctx, answer, energy, rows } = setup('2026-12-07T22:08:00Z')
  answer.current = [unit('salon', 60)]
  await energy.sample()
  ctx.time.advance(4 * 60_000)
  await energy.sample()
  const [row] = rows()
  assert.equal(row.hour, '2026-12-07T22:00:00.000Z')
  near(row.wh_peak, 2)
  near(row.wh_offpeak, 2)
  near(row.cost, (2 * PEAK_PRICE_KWH + 2 * OFF_PEAK_PRICE_KWH) / 1000)
})

test('un trou de plus de 5 minutes est plafonné ; une panne de l’API ne compte rien ; une unité qui ne répond plus n’est plus comptée', async () => {
  const { ctx, answer, energy, rows } = setup('2026-12-07T02:00:00Z')
  answer.current = [unit('salon', 12), unit('chambre-invite', 24)]
  await energy.sample()
  ctx.time.advance(2 * 60_000)
  answer.current = new Error('API : pas de réponse')
  assert.equal(await energy.sample(), false)
  assert.deepEqual(rows(), [])
  assert.ok(ctx.logs.some((line) => line.includes('Énergie des pompes à chaleur : relevé sauté (API : pas de réponse)')))
  ctx.time.advance(60 * 60_000)
  answer.current = [unit('salon', 0)]
  await energy.sample()
  near(rows().find((row) => row.unit === 'salon')?.wh_offpeak, 1)
  near(rows().find((row) => row.unit === 'chambre-invite')?.wh_offpeak, 2)
  // « chambre-invite » ne répond plus : seule « salon » avance, mais son nom reste connu
  ctx.time.advance(60_000)
  await energy.sample()
  near(rows().find((row) => row.unit === 'chambre-invite')?.wh_offpeak, 2)
  assert.deepEqual([...energy.current()], [['salon', 0]])
  assert.deepEqual([...energy.names()], [['salon', 'SALON'], ['chambre-invite', 'CHAMBRE-INVITE']])
})

test('sans API configurée, rien ne se passe', async () => {
  const { ctx } = setup('2026-12-07T02:00:00Z')
  const none = createAcEnergy(ctx, () => null)
  assert.equal(await none.sample(), false)
})

test('la date de départ survit à un redémarrage ; une base qui échoue est notée sans tout casser', async () => {
  const { ctx, answer, energy } = setup('2026-12-07T02:00:00Z')
  answer.current = [unit('salon', 5)]
  await energy.sample()
  ctx.time.advance(60_000)
  const again = createAcEnergy(ctx, () => target, async () => [unit('salon', 5)])
  await again.sample()
  assert.equal(readAcEnergy(ctx.db).since, '2026-12-07T02:00:00.000Z')
  ctx.db.exec('DROP TABLE ac_energy')
  ctx.time.advance(60_000)
  assert.equal(await again.sample(), true)
  assert.ok(ctx.logs.some((line) => line.startsWith('Énergie des pompes à chaleur : ') && !line.includes('sauté')))
})

test('current, currentOn, names : vides avant le premier relevé, puis le dernier état de chaque unité', async () => {
  const { answer, energy } = setup('2026-12-07T02:00:00Z')
  assert.deepEqual([...energy.current()], [])
  assert.deepEqual([...energy.currentOn()], [])
  assert.deepEqual([...energy.names()], [])
  answer.current = [unit('chambre-matou', 600, false, 'Chambre Matou'), unit('salon', 12, true, 'Salon')]
  await energy.sample()
  assert.deepEqual([...energy.current()], [['chambre-matou', 600], ['salon', 12]])
  assert.deepEqual([...energy.currentOn()], [['chambre-matou', false], ['salon', true]])
  assert.deepEqual([...energy.names()], [['chambre-matou', 'Chambre Matou'], ['salon', 'Salon']])
})
