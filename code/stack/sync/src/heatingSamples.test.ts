import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHeatingSamples, HEATING_SAMPLE_MS } from './heatingSamples.ts'
import type { ApiTarget, RackPower } from './power.ts'
import { testContext } from './testing.ts'

const target: ApiTarget = { url: 'https://api:8080', key: 'k', ca: 'CA', servername: 'localhost' }

/** Un échantillonneur dont la prise répond ce que `answer.current` dit ; `reads` compte les lectures de la prise. */
const setup = () => {
  const ctx = testContext()
  const answer: { current: RackPower | Error; reads: number } = { current: { watts: 0 }, reads: 0 }
  const samples = createHeatingSamples(ctx, () => target, async () => {
    answer.reads += 1
    if (answer.current instanceof Error) throw answer.current
    return answer.current
  })
  const start = Math.floor(ctx.now() / 1000)
  const watts = () => (ctx.db.prepare('SELECT watts FROM heating_log ORDER BY started_at').all() as { watts: string | null }[]).map((row) => row.watts)
  return { ctx, answer, samples, start, watts }
}

test('sans API configurée, rien n’est lu (lecteur par défaut compris)', async () => {
  const ctx = testContext()
  ctx.db.exec(`INSERT INTO heating_log (started_at, origin, minutes) VALUES (${Math.floor(ctx.now() / 1000)}, 'auto', 5)`)
  assert.equal(await createHeatingSamples(ctx, () => null).sample(), false)
})

test('hors activation, la prise n’est pas interrogée', async () => {
  const { ctx, answer, samples, start } = setup()
  assert.equal(await samples.sample(), false)
  ctx.db.exec(`INSERT INTO heating_log (started_at, origin, minutes) VALUES (${start + 60}, 'auto', 1)`)
  assert.equal(await samples.sample(), false)
  assert.equal(answer.reads, 0)
})

test('pendant une activation, et 30 s après sa fin, chaque relevé ajoute la puissance arrondie ; une lecture ratée est sautée', async () => {
  const { ctx, answer, samples, start, watts } = setup()
  ctx.db.exec(`INSERT INTO heating_log (started_at, origin, minutes) VALUES (${start - 600}, 'manuel', 1), (${start}, 'auto', 1)`)
  answer.current = { watts: 1812.6, on: true }
  assert.equal(await samples.sample(), true)
  ctx.time.advance(HEATING_SAMPLE_MS)
  answer.current = new Error('API : réponse 502')
  assert.equal(await samples.sample(), false)
  ctx.time.advance(HEATING_SAMPLE_MS)
  answer.current = { watts: 1799.2, on: true }
  assert.equal(await samples.sample(), true)
  // La descente à 0 W, après la fin prévue.
  ctx.time.set((start + 60 + 29) * 1000)
  answer.current = { watts: 0, on: false }
  assert.equal(await samples.sample(), true)
  assert.deepEqual(watts(), [null, '1813, 1799, 0'])
  ctx.time.set((start + 60 + 30) * 1000)
  assert.equal(await samples.sample(), false)
  assert.equal(answer.reads, 4)
})
