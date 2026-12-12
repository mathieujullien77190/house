import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import type { HueGroup, HueLight, HueState } from '../lib/hueClient.ts'
import { createIntrusion, INTRUSION_SOUND, MAX_MS, restoreOf } from './intrusionService.ts'

const light = (name: string, over: Partial<HueLight> = {}, state: Partial<HueLight['state']> = {}): HueLight => ({
  name,
  type: 'Extended color light',
  state: { on: false, bri: 100, reachable: true, ...state },
  ...over,
})

const LIGHTS: Record<string, HueLight> = {
  '1': light('Salon', {}, { on: true, bri: 200, colormode: 'hs', hue: 100, sat: 50 }),
  '2': light('Bureau', { type: 'Color temperature light' }, { on: true, colormode: 'ct', ct: 300 }),
  '3': light('Cuisine', {}, { reachable: false }),
  '4': light('Perruche haut'),
  '5': light('Spot', {}, {}),
  '6': light('Sans type', { type: undefined }),
}
const GROUPS: Record<string, HueGroup> = {
  '10': { name: 'Volière', type: 'Room', lights: ['5'], state: { any_on: false, all_on: false }, action: { on: false } },
  '11': { name: 'Salon', type: 'Room', lights: ['1', '2'], state: { any_on: true, all_on: true }, action: { on: true } },
}

const setup = (over: { lightsFail?: boolean; ringFail?: boolean; failIds?: string[]; hue?: boolean; alarms?: boolean; ringPending?: Promise<void>; gate?: Promise<void> } = {}) => {
  const sent: Array<[string, HueState]> = []
  const calls: string[] = []
  const logs: string[] = []
  const intrusion = createIntrusion({
    now: () => 5_000,
    log: (message) => logs.push(message),
    hue:
      over.hue === false
        ? null
        : {
            lights: async () => {
              if (over.lightsFail) throw new Error('muet')
              return LIGHTS
            },
            groups: async () => {
              await over.gate
              return GROUPS
            },
            setLight: async (id, state) => {
              if (over.failIds?.includes(id)) throw new Error('refus')
              sent.push([id, state])
            },
          },
    alarms:
      over.alarms === false
        ? null
        : {
            ring: async (sound) => {
              calls.push(`ring ${sound}`)
              if (over.ringFail) throw new Error('muette')
              await over.ringPending
            },
            stop: async () => {
              calls.push('stop')
              if (over.ringFail) throw new Error('muette')
            },
          },
  })
  return { intrusion, sent, calls, logs }
}

test('restoreOf : éteinte, blanc, couleur teinte, couleur xy, ou simple luminosité', () => {
  assert.deepEqual(restoreOf({ on: false, reachable: true }), { on: false, transition: 4 })
  assert.deepEqual(restoreOf({ on: true, bri: 9, reachable: true, colormode: 'ct', ct: 300 }), { on: true, bri: 9, transition: 4, ct: 300 })
  assert.deepEqual(restoreOf({ on: true, bri: 9, reachable: true, colormode: 'hs', hue: 1, sat: 2 }), { on: true, bri: 9, transition: 4, hue: 1, sat: 2 })
  assert.deepEqual(restoreOf({ on: true, bri: 9, reachable: true, colormode: 'xy', xy: [0.1, 0.2] }), { on: true, bri: 9, transition: 4, xy: [0.1, 0.2] })
  assert.deepEqual(restoreOf({ on: true, bri: 9, reachable: true, colormode: 'xy' }), { on: true, bri: 9, transition: 4 })
  assert.deepEqual(restoreOf({ on: true, bri: 9, reachable: true, colormode: 'ct' }), { on: true, bri: 9, transition: 4 })
  assert.deepEqual(restoreOf({ on: true, bri: 9, reachable: true, colormode: 'hs' }), { on: true, bri: 9, transition: 4 })
})

test('démarrer : alarme son 5 et lampes joignables hors volière à fond (rouge pour la couleur), arrêter les remet', async () => {
  const { intrusion, sent, calls, logs } = setup()
  assert.deepEqual(intrusion.get(), { active: false, since: null })
  const started = await intrusion.start()
  assert.equal(started.active, true)
  assert.equal(started.since, 5)
  assert.equal(started.lights, 3)
  assert.deepEqual(calls, [`ring ${INTRUSION_SOUND}`])
  assert.deepEqual(sent, [
    ['1', { on: true, bri: 254, hue: 0, sat: 254, transition: 0 }],
    ['2', { on: true, bri: 254, ct: 367, transition: 0 }],
    ['6', { on: true, bri: 254, ct: 367, transition: 0 }],
  ])
  // déjà en cours : rien de plus
  assert.equal((await intrusion.start()).lights, 3)
  assert.equal(sent.length, 3)
  sent.length = 0
  const stopped = await intrusion.stop()
  assert.deepEqual(stopped, { active: false, since: null, lights: 3, alarm: false })
  assert.deepEqual(intrusion.get(), { active: false, since: null })
  // la remise se fait en tâche de fond ; un nouveau départ l'attend
  await intrusion.start()
  assert.deepEqual(sent.slice(0, 3).map(([id]) => id), ['1', '2', '6'])
  assert.deepEqual(sent[0][1], { on: true, bri: 200, transition: 4, hue: 100, sat: 50 })
  assert.deepEqual(sent[1][1], { on: true, bri: 100, transition: 4, ct: 300 })
  assert.deepEqual(sent[2][1], { on: false, transition: 4 })
  assert.ok(calls.includes('stop'))
  assert.ok(logs.includes('intrusion : arrêtée, lampes remises'))
})

test('l’alarme part de son côté : réponse, échec, ou pas de réponse', async () => {
  const ok = setup()
  assert.equal((await ok.intrusion.start()).alarm, true)
  let wait = (): void => undefined
  const slow = setup({ ringPending: new Promise<void>((resolve) => (wait = resolve)) })
  assert.equal((await slow.intrusion.start()).alarm, null)
  wait()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal((await slow.intrusion.start()).alarm, true)
  const ko = setup({ ringFail: true })
  await ko.intrusion.start()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal((await ko.intrusion.start()).alarm, false)
  await ko.intrusion.stop()
  const none = setup({ alarms: false })
  assert.equal((await none.intrusion.start()).alarm, false)
  // l'arrêt avant la réponse de l'enceinte : l'alarme reste fausse
  let release = (): void => undefined
  const late = setup({ ringPending: new Promise<void>((resolve) => (release = resolve)) })
  await late.intrusion.start()
  await late.intrusion.stop()
  release()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal((await late.intrusion.stop()).alarm, false)
})

test('sans pont ou pont muet : aucune lampe ; une lampe qui refuse ne gêne pas les autres ni la remise', async () => {
  const none = setup({ hue: false })
  assert.equal((await none.intrusion.start()).lights, 0)
  const mute = setup({ lightsFail: true })
  assert.equal((await mute.intrusion.start()).lights, 0)
  const partial = setup({ failIds: ['1'] })
  assert.equal((await partial.intrusion.start()).lights, 3)
  assert.equal(partial.sent.length, 2)
  assert.equal((await partial.intrusion.stop()).lights, 3)
  await partial.intrusion.start()
})

test('arrêter sans intrusion : rien ; départs simultanés : une seule intrusion', async () => {
  const { intrusion, sent } = setup()
  assert.deepEqual(await intrusion.stop(), { active: false, since: null, lights: 0, alarm: false })
  const [a, b] = await Promise.all([intrusion.start(), intrusion.start()])
  assert.equal(a.active, true)
  assert.equal(b.active, true)
  assert.equal(sent.length, 3)
  await intrusion.stop()
})

test('un second départ qui attend la remise voit une intrusion déjà relancée', async () => {
  const { intrusion } = setup()
  await intrusion.start()
  await intrusion.stop()
  const [a, b] = await Promise.all([intrusion.start(), intrusion.start()])
  assert.equal(a.active && b.active, true)
  await intrusion.stop()
})

test('un arrêt pendant la préparation : aucune lampe ne s’allume', async () => {
  let open = (): void => undefined
  const { intrusion, sent } = setup({ gate: new Promise<void>((resolve) => (open = resolve)) })
  const starting = intrusion.start()
  await new Promise((resolve) => setImmediate(resolve))
  await intrusion.stop()
  open()
  const result = await starting
  assert.equal(result.active, false)
  assert.equal(sent.length, 0)
})

test('au bout de 20 minutes, tout s’arrête seul', async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    const { intrusion } = setup()
    await intrusion.start()
    mock.timers.tick(MAX_MS)
    assert.equal(intrusion.get().active, false)
  } finally {
    mock.timers.reset()
  }
})

test('le journal et l’heure par défaut', async () => {
  const log = mock.method(console, 'log', () => undefined)
  try {
    const intrusion = createIntrusion({ hue: null, alarms: null })
    assert.equal(typeof (await intrusion.start()).since, 'number')
    await intrusion.stop()
    await intrusion.start()
    await intrusion.stop()
    assert.ok(log.mock.callCount() >= 2)
  } finally {
    log.mock.restore()
  }
})
