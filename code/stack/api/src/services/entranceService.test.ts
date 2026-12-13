import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import type { HueLight, HueSensor, HueState } from '../lib/hueClient.ts'
import { memoryDoc } from '../testing/helpers.ts'
import { createEntrance, ENTRANCE } from './entranceService.ts'
import { NIGHT_CLUB_LIGHT } from './nightClubService.ts'

const [SAS, OUTSIDE] = ENTRANCE.lamps

const setup = (over: { initial?: string; spotlights?: boolean; held?: boolean } = {}) => {
  const state = { at: 1_000_000, night: true, moving: false, pink: false }
  const on: Record<string, boolean> = { [SAS]: false, [OUTSIDE]: false }
  const sent: [string, HueState][] = []
  const spots: [string, boolean][] = []
  const store = memoryDoc(over.initial ?? null)
  const sensor = (values: Record<string, unknown>): HueSensor => ({ name: 's', type: 't', config: {}, state: values }) as HueSensor
  const entrance = createEntrance({
    now: () => state.at,
    held: () => over.held ?? false,
    store,
    spotlights:
      over.spotlights === false
        ? null
        : {
            set: async (camera, value) => {
              spots.push([camera, value])
              return { camera, on: value }
            },
          },
    hue: {
      sensors: async () => ({
        [ENTRANCE.daylight]: sensor({ daylight: !state.night }),
        [ENTRANCE.sensor]: sensor({ presence: state.moving }),
        [ENTRANCE.nightClub]: sensor({ status: state.pink ? 1 : 0 }),
      }),
      lights: async () => Object.fromEntries(Object.entries(on).map(([id, value]) => [id, { name: id, state: { on: value } } as HueLight])),
      setLight: async (id, body) => {
        sent.push([id, body])
        on[id] = body.on === true
      },
    },
  })
  return { entrance, state, on, sent, spots, store }
}

test('une lampe allumée s’éteint 10 minutes après, quelle que soit la façon de l’allumer', async () => {
  const { entrance, state, on, sent } = setup()
  await entrance.tick()
  on[SAS] = true
  await entrance.tick()
  state.at += ENTRANCE.holdMs - 1
  await entrance.tick()
  assert.deepEqual(sent, [])
  state.at += 1
  await entrance.tick()
  assert.deepEqual(sent, [[SAS, { on: false }]])
})

test('la nuit, un mouvement relance le compte et allume le projecteur une seule fois', async () => {
  const { entrance, state, on, sent, spots } = setup()
  on[OUTSIDE] = true
  await entrance.tick()
  state.moving = true
  state.at += ENTRANCE.holdMs
  await entrance.tick()
  await entrance.tick()
  assert.deepEqual(spots, [[ENTRANCE.camera, true]])
  state.moving = false
  state.at += ENTRANCE.holdMs - 1
  await entrance.tick()
  assert.deepEqual(sent, [])
})

test('le jour, un mouvement ne compte pas ; une intrusion garde les lampes', async () => {
  const day = setup()
  day.state.night = false
  day.state.moving = true
  await day.entrance.tick()
  assert.deepEqual(day.spots, [])
  const held = setup({ held: true })
  held.on[SAS] = true
  await held.entrance.tick()
  await held.entrance.welcome()
  assert.equal(held.store.text(), null)
  assert.deepEqual(held.sent, [])
})

test('une ouverture la nuit : les deux lampes (blanc, rose en night club), 10 minutes, avec le projecteur ; rien le jour', async () => {
  const { entrance, state, sent, spots, store } = setup({ initial: 'pas du json' })
  state.night = false
  await entrance.welcome()
  assert.deepEqual(sent, [])
  state.night = true
  await entrance.welcome()
  assert.deepEqual(sent, [
    [SAS, { on: true, bri: 254 }],
    [NIGHT_CLUB_LIGHT, { on: true, bri: 254, ct: 366 }],
  ])
  assert.deepEqual(spots, [[ENTRANCE.camera, true]])
  assert.deepEqual(JSON.parse(store.text() ?? ''), { [SAS]: 1_000_000 + ENTRANCE.holdMs, [NIGHT_CLUB_LIGHT]: 1_000_000 + ENTRANCE.holdMs })
  state.pink = true
  await entrance.welcome()
  assert.deepEqual(sent.at(-1), [NIGHT_CLUB_LIGHT, { on: true, bri: 254, hue: 58000, sat: 230 }])
})

test('sans projecteur : mouvement et ouverture allument sans erreur', async () => {
  const { entrance, state, sent, spots } = setup({ spotlights: false })
  state.moving = true
  await entrance.tick()
  await entrance.welcome()
  assert.equal(sent.length, 2)
  assert.deepEqual(spots, [])
})

test('start : un tour toutes les 3 s, jamais deux à la fois, erreurs notées, arrêt', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  const log = mock.method(console, 'error', () => undefined)
  try {
    let turns = 0
    let fail = (_reason: unknown): void => undefined
    const hue = {
      sensors: () => {
        turns += 1
        return new Promise<never>((_resolve, reject) => (fail = reject))
      },
      lights: async () => ({}),
      setLight: async () => undefined,
    }
    const stop = createEntrance({ hue, spotlights: null, store: memoryDoc() }).start()
    for (const failure of [new Error('pont muet'), 'refus']) {
      t.mock.timers.tick(ENTRANCE.tickMs)
      t.mock.timers.tick(ENTRANCE.tickMs)
      fail(failure)
      await new Promise((resolve) => setImmediate(resolve))
    }
    assert.equal(turns, 2)
    assert.deepEqual(
      log.mock.calls.map((entry) => entry.arguments),
      [
        ['entrance', 'pont muet'],
        ['entrance', 'refus'],
      ],
    )
    stop()
    t.mock.timers.tick(ENTRANCE.tickMs)
    assert.equal(turns, 2)
  } finally {
    log.mock.restore()
  }
})
