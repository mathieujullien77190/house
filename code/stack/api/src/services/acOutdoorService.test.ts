import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { AcPatch } from '../lib/mitsubishiClient.ts'
import { memoryDoc } from '../testing/helpers.ts'
import type { AcService } from './acService.ts'
import { createAcOutdoor, nextStep, readAcOutdoor, STEP_PATCHES, stepOf, TICK_MS } from './acOutdoorService.ts'

/** De fausses clims : le dehors qu'elles donnent et les ordres reçus. */
const fakeAc = () => {
  const world = { outside: -2 as number | null, reachable: true, broken: false, onRead: () => undefined as void, onUpdate: () => undefined as void }
  const calls: [string, AcPatch][] = []
  const ac = {
    state: async () => {
      world.onRead()
      return [
        { reachable: false, outsideTemp: 40 },
        { reachable: world.reachable, outsideTemp: world.outside },
      ]
    },
    update: async (id: string, patch: AcPatch) => {
      if (world.broken) throw new Error('injoignable')
      calls.push([id, patch])
      world.onUpdate()
    },
  } as unknown as AcService
  return { ac, calls, world }
}

const setup = (store = memoryDoc()) => {
  const fake = fakeAc()
  const logs: string[] = []
  return { ...fake, store, logs, rule: createAcOutdoor({ ac: fake.ac, store, log: (message) => logs.push(message) }) }
}

test('stepOf : les quatre paliers et leurs limites', () => {
  const cases = [[-5, 'freezing'], [0, 'freezing'], [0.5, 'cold'], [4.5, 'cold'], [5, 'mild'], [15, 'mild'], [15.5, 'off']] as const
  for (const [celsius, step] of cases) assert.equal(stepOf(celsius), step, String(celsius))
})

test('nextStep : le palier en cours tient jusqu’à 0,5 °C au-delà de sa limite', () => {
  const cases = [
    ['freezing', 0.5, 'freezing'],
    ['freezing', 1, 'cold'],
    ['cold', 0, 'cold'],
    ['cold', -0.5, 'freezing'],
    ['cold', 5, 'cold'],
    ['cold', 5.5, 'mild'],
    ['mild', 4.5, 'mild'],
    ['mild', 4, 'cold'],
    ['mild', 15.5, 'mild'],
    ['mild', 16, 'off'],
    ['off', 15, 'off'],
    ['off', 14.5, 'mild'],
    ['off', -3, 'freezing'],
    [null, 5, 'mild'],
  ] as const
  for (const [current, celsius, step] of cases) assert.equal(nextStep(current, celsius), step, `${current} ${celsius}`)
})

test('STEP_PATCHES : les réglages demandés pour chaque palier', () => {
  assert.deepEqual(STEP_PATCHES, {
    freezing: { power: true, mode: 'heat', temperature: 22.5, vane: 'swing', fan: '3' },
    cold: { power: true, mode: 'heat', temperature: 22.5, vane: 'swing', fan: '2' },
    mild: { power: true, mode: 'heat', temperature: 22, vane: 'auto', fan: 'quiet' },
    off: { power: false },
  })
})

test('readAcOutdoor : activée par défaut ; document abîmé ; base pas prête', () => {
  const byDefault = { enabled: true, step: null }
  for (const text of [null, 'pas du json', 'null', JSON.stringify({ enabled: 'oui', step: 'toString' }), JSON.stringify({ step: 3 })])
    assert.deepEqual(readAcOutdoor(memoryDoc(text)), byDefault, String(text))
  assert.deepEqual(readAcOutdoor(memoryDoc(JSON.stringify({ enabled: false, step: 'cold' }))), { enabled: false, step: 'cold' })
  assert.throws(() => readAcOutdoor(memoryDoc(null, 'EIO')))
})

test('tick : un ordre au salon seulement quand le palier change, noté dans le journal et le document', async () => {
  const { rule, calls, world, logs, store } = setup()
  await rule.tick()
  await rule.tick()
  assert.deepEqual(calls, [['salon', STEP_PATCHES.freezing]])
  assert.deepEqual(JSON.parse(store.text() ?? ''), { enabled: true, step: 'freezing' })
  assert.deepEqual(logs, ['clim selon le dehors : -2 °C, salon chaud 22,5 °C, ventilateur 3, ailette en va-et-vient'])
  world.outside = 0.5
  await rule.tick()
  assert.equal(calls.length, 1)
  for (const celsius of [2.5, 8, 20]) {
    world.outside = celsius
    await rule.tick()
  }
  assert.deepEqual(calls.slice(1), [['salon', STEP_PATCHES.cold], ['salon', STEP_PATCHES.mild], ['salon', STEP_PATCHES.off]])
  assert.equal(logs[1], 'clim selon le dehors : 2,5 °C, salon chaud 22,5 °C, ventilateur 2, ailette en va-et-vient')
  assert.equal(logs[3], 'clim selon le dehors : 20 °C, salon éteinte')
})

test('tick : sans température du dehors ou règle coupée, rien', async () => {
  const { rule, calls, world, store } = setup()
  world.outside = null
  await rule.tick()
  world.outside = 3
  world.reachable = false
  await rule.tick()
  world.reachable = true
  store.write(JSON.stringify({ enabled: false }))
  await rule.tick()
  assert.deepEqual(calls, [])
})

test('tick : une clim muette est réessayée au tour suivant ; une base pas prête ne commande rien', async () => {
  const { rule, calls, world, logs, store } = setup()
  world.broken = true
  await rule.tick()
  assert.equal(store.text(), null)
  assert.deepEqual(logs, ['clim selon le dehors : salon n\'a pas répondu'])
  world.broken = false
  await rule.tick()
  assert.equal(calls.length, 1)
  const broken = setup(memoryDoc(null, 'EIO'))
  await broken.rule.tick()
  assert.deepEqual(broken.calls, [])
  assert.deepEqual(broken.logs, ['clim selon le dehors : tour raté'])
})

test('tick : coupée pendant la lecture ou pendant l’ordre, le document reste coupé', async () => {
  const off = JSON.stringify({ enabled: false, step: null })
  const reading = setup()
  reading.world.onRead = () => reading.store.write(off)
  await reading.rule.tick()
  assert.deepEqual(reading.calls, [])
  const sending = setup()
  sending.world.onUpdate = () => sending.store.write(off)
  await sending.rule.tick()
  assert.equal(sending.calls.length, 1)
  assert.equal(sending.store.text(), off)
})

test('status et setEnabled : couper n’envoie rien, rallumer envoie le palier du moment', async () => {
  const { rule, calls } = setup()
  await rule.tick()
  assert.deepEqual(await rule.status(), { enabled: true, step: 'freezing', outsideTemp: -2 })
  assert.deepEqual(rule.setEnabled(true), { enabled: true, step: 'freezing' })
  assert.deepEqual(rule.setEnabled(false), { enabled: false, step: null })
  await rule.tick()
  assert.equal(calls.length, 1)
  assert.deepEqual(rule.setEnabled(true), { enabled: true, step: null })
  await rule.tick()
  assert.equal(calls.length, 2)
})

test('start : un tour toutes les 3 min ; journal dans la console par défaut', async (t) => {
  const log = t.mock.method(console, 'log', () => undefined)
  const { ac, calls } = fakeAc()
  const rule = createAcOutdoor({ ac, store: memoryDoc() })
  t.mock.timers.enable({ apis: ['setInterval'] })
  const stop = rule.start()
  t.mock.timers.tick(TICK_MS)
  await rule.tick()
  stop()
  t.mock.timers.reset()
  assert.equal(calls.length, 1)
  assert.equal(log.mock.callCount(), 1)
})
