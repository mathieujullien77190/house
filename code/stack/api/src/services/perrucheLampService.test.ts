import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import type { HueLight, HueState } from '../lib/hueClient.ts'
import { sunTimes } from '../lib/sun.ts'
import { memoryDoc } from '../testing/helpers.ts'
import { CATCH_UP_SECONDS, createPerrucheLamp, dayOf, EVENING_LAG_SECONDS, lampIsOff, MORNING_LEAD_SECONDS, PERRUCHE_LAMP, RAMP_DECISECONDS, SENSOR_RULE } from './perrucheLampService.ts'

const PARIS = { latitude: 48.85, longitude: 2.35 }
const POLE = { latitude: 89, longitude: 0 }
const DAY0 = Date.UTC(2026, 5, 15) / 1000
const TIMES = sunTimes(DAY0, PARIS)
if (!TIMES) throw new Error('pas de soleil à Paris ?')
const MORNING = TIMES.rise - MORNING_LEAD_SECONDS
const EVENING = TIMES.set + EVENING_LAG_SECONDS

const lamp = (state: Partial<HueLight['state']>): Record<string, HueLight> => ({
  [PERRUCHE_LAMP]: { name: 'Perruche', type: 'Extended color light', state: { on: false, bri: 1, reachable: true, ...state } },
})

const setup = (over: { lights?: Record<string, HueLight> | Error; at?: { value: number }; stored?: string | null } = {}) => {
  const sent: Array<[string, HueState]> = []
  const logs: string[] = []
  const store = memoryDoc(over.stored ?? null)
  const at = over.at ?? { value: MORNING + 5 }
  const perruche = createPerrucheLamp({
    hue: {
      lights: async () => {
        if (over.lights instanceof Error) throw over.lights
        return over.lights ?? lamp({})
      },
      setLight: async (id, state) => {
        sent.push([id, state])
      },
    },
    store,
    position: PARIS,
    now: () => at.value,
    log: (message) => logs.push(message),
  })
  return { perruche, sent, logs, store, at }
}

test('dayOf : le jour UTC', () => {
  assert.equal(dayOf(DAY0 + 5), '2026-06-15')
})

test('le matin : lampe éteinte, montée de 30 minutes en deux ordres, une fois par jour', async () => {
  const { perruche, sent, logs, store } = setup()
  assert.equal(await perruche.tick(), true)
  assert.deepEqual(sent, [
    [PERRUCHE_LAMP, { on: true, bri: 1, ct: 367, transition: 0 }],
    [PERRUCHE_LAMP, { bri: 254, transition: RAMP_DECISECONDS }],
  ])
  assert.equal(logs.length, 1)
  assert.equal(JSON.parse(store.text() ?? '').morning, dayOf(MORNING))
  assert.equal(await perruche.tick(), false)
  assert.equal(sent.length, 2)
})

test('le matin : lampe déjà allumée, absente ou injoignable : pas touchée mais jour fait', async () => {
  for (const lights of [lamp({ on: true }), lamp({ reachable: false }), {}]) {
    const { perruche, sent, store } = setup({ lights })
    assert.equal(await perruche.tick(), true)
    assert.equal(sent.length, 0)
    assert.equal(JSON.parse(store.text() ?? '').morning, dayOf(MORNING))
  }
})

test('pont muet : rien noté, retenté dans le rattrapage ; trop tôt ou trop tard : rien', async () => {
  const { perruche, sent, store, at } = setup({ lights: new Error('muet') })
  assert.equal(await perruche.tick(), false)
  assert.equal(store.text(), null)
  at.value = MORNING - 1
  assert.equal(await perruche.tick(), false)
  at.value = MORNING + CATCH_UP_SECONDS + 1
  assert.equal(await perruche.tick(), false)
  assert.equal(sent.length, 0)
  const late = setup({ at: { value: MORNING + CATCH_UP_SECONDS - 1 } })
  assert.equal(await late.perruche.tick(), true)
})

test('le soir : lampe allumée, descente en un ordre ; éteinte : pas touchée', async () => {
  const on = setup({ lights: lamp({ on: true }), at: { value: EVENING + 5 } })
  assert.equal(await on.perruche.tick(), true)
  assert.deepEqual(on.sent, [[PERRUCHE_LAMP, { on: false, transition: RAMP_DECISECONDS }]])
  assert.equal(JSON.parse(on.store.text() ?? '').evening, dayOf(EVENING))
  const off = setup({ at: { value: EVENING + 5 } })
  assert.equal(await off.perruche.tick(), true)
  assert.equal(off.sent.length, 0)
})

test('document illisible ou aux mauvais types : comme vide ; sans pont : rien', async () => {
  for (const stored of ['pas du json', '{"morning":1,"evening":2}', '{"morning":"2000-01-01","evening":"2000-01-02"}']) {
    const { perruche, sent } = setup({ stored })
    assert.equal(await perruche.tick(), true)
    assert.equal(sent.length, 2)
  }
  const noHue = createPerrucheLamp({ hue: null, store: memoryDoc(), position: PARIS, now: () => MORNING + 5, log: () => undefined })
  assert.equal(await noHue.tick(), false)
})

test('sans lever ni coucher (pôle) : aucun événement', async () => {
  const perruche = createPerrucheLamp({ hue: { lights: async () => lamp({}), setLight: async () => undefined }, store: memoryDoc(), position: POLE, now: () => DAY0 + 40_000, log: () => undefined })
  assert.equal(await perruche.tick(), false)
})

test('lampIsOff : la nuit oui, le jour non, au pôle non', () => {
  assert.equal(lampIsOff(DAY0 + 2 * 3600, PARIS), true)
  assert.equal(lampIsOff(DAY0 + 12 * 3600, PARIS), false)
  assert.equal(lampIsOff(MORNING + 5, PARIS), false)
  assert.equal(lampIsOff(DAY0 + 2 * 3600, POLE), false)
})

test('le détecteur de la cage : activé la nuit, coupé le jour, un seul ordre par changement', async () => {
  const sets: Array<[string, boolean]> = []
  let enabled = false
  const at = { value: DAY0 + 2 * 3600 }
  const logs: string[] = []
  const perruche = createPerrucheLamp({
    hue: null,
    automations: {
      automations: async () => [
        { id: '1', name: 'Autre règle', enabled: true },
        { id: '2', name: 'Capteur Perruche', enabled },
      ],
      setAutomation: async (id, value) => {
        sets.push([id, value])
        enabled = value
      },
    },
    store: memoryDoc(),
    position: PARIS,
    now: () => at.value,
    log: (message) => logs.push(message),
  })
  assert.match('Capteur perruche', SENSOR_RULE)
  await perruche.tick()
  await perruche.tick()
  assert.deepEqual(sets, [['2', true]])
  at.value = DAY0 + 12 * 3600
  await perruche.tick()
  await perruche.tick()
  assert.deepEqual(sets, [['2', true], ['2', false]])
  assert.equal(logs.length, 2)
})

test('le détecteur : règle absente ou déjà dans l’état, pas d’ordre ; erreur du pont : retenté', async () => {
  const sets: string[] = []
  let fail = true
  let calls = 0
  const rules = [{ id: '2', name: 'Capteur perruche', enabled: true }]
  const perruche = createPerrucheLamp({
    hue: null,
    automations: {
      automations: async () => {
        calls++
        if (fail) throw new Error('muet')
        return rules
      },
      setAutomation: async (id) => {
        sets.push(id)
      },
    },
    store: memoryDoc(),
    position: PARIS,
    now: () => DAY0 + 2 * 3600,
    log: () => undefined,
  })
  await perruche.tick()
  fail = false
  await perruche.tick()
  await perruche.tick()
  assert.equal(calls, 2)
  assert.deepEqual(sets, [])
  const absent = createPerrucheLamp({ hue: null, automations: { automations: async () => [], setAutomation: async () => assert.fail('pas de règle') }, store: memoryDoc(), position: PARIS, now: () => DAY0 + 2 * 3600, log: () => undefined })
  await absent.tick()
})

test('start : un tour par minute, arrêtable ; heure et journal par défaut', async () => {
  mock.timers.enable({ apis: ['setInterval'] })
  const log = mock.method(console, 'log', () => undefined)
  try {
    let listed = 0
    const perruche = createPerrucheLamp({
      hue: { lights: async () => assert.fail('pas de lampe'), setLight: async () => undefined },
      automations: {
        automations: async () => {
          listed++
          return [{ id: '2', name: 'Capteur perruche', enabled: false }]
        },
        setAutomation: async () => undefined,
      },
      store: memoryDoc(),
      position: PARIS,
      now: () => DAY0 + 2 * 3600,
    })
    const stop = perruche.start()
    mock.timers.tick(60_000)
    await new Promise((resolve) => setImmediate(resolve))
    assert.equal(listed, 1)
    assert.ok(log.mock.callCount() >= 1)
    stop()
    mock.timers.tick(120_000)
    assert.equal(listed, 1)
    const real = createPerrucheLamp({ hue: null, store: memoryDoc(), position: PARIS })
    assert.equal(await real.tick(), false)
  } finally {
    log.mock.restore()
    mock.timers.reset()
  }
})

test('start : un tour qui échoue (écriture refusée) ne casse pas la boucle', async () => {
  mock.timers.enable({ apis: ['setInterval'] })
  try {
    const writes: string[] = []
    const perruche = createPerrucheLamp({
      hue: { lights: async () => lamp({}), setLight: async () => undefined },
      store: {
        read: () => '{}',
        write: (text) => {
          writes.push(text)
          throw new Error('disque plein')
        },
      },
      position: PARIS,
      now: () => MORNING + 5,
      log: () => undefined,
    })
    const stop = perruche.start()
    mock.timers.tick(60_000)
    await new Promise((resolve) => setImmediate(resolve))
    assert.equal(writes.length, 1)
    stop()
  } finally {
    mock.timers.reset()
  }
})
