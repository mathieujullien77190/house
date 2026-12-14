import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import type { HueLight, HueSensor, HueState } from '../lib/hueClient.ts'
import { memoryDoc } from '../testing/helpers.ts'
import { createEntrance, ENTRANCE } from './entranceService.ts'
import { NIGHT_CLUB_LIGHT } from './nightClubService.ts'

const [SAS, OUTSIDE] = ENTRANCE.lamps

const setup = (over: { initial?: string; spotlights?: boolean; held?: boolean; open?: string[] } = {}) => {
  const state = { at: 1_000_000, night: true, pink: false }
  const on: Record<string, boolean> = { [SAS]: false, [OUTSIDE]: false, [ENTRANCE.hall]: false }
  const sent: [string, HueState][] = []
  const spots: [string, boolean][] = []
  const store = memoryDoc(over.initial ?? null)
  const sensor = (values: Record<string, unknown>): HueSensor => ({ name: 's', type: 't', config: {}, state: values }) as HueSensor
  const entrance = createEntrance({
    now: () => state.at,
    held: () => over.held ?? false,
    stillOpen: () => over.open ?? [],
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

test('portail refermé la nuit : dehors et le projecteur 2 minutes ; le jour, rien', async () => {
  const { entrance, state, on, sent, spots } = setup()
  state.night = false
  await entrance.farewell('portail')
  assert.deepEqual(sent, [])
  state.night = true
  await entrance.farewell('portail')
  assert.deepEqual(sent, [[OUTSIDE, { on: true, bri: 254, ct: 366 }]])
  state.at += ENTRANCE.closedMs
  await entrance.tick()
  assert.equal(on[OUTSIDE], false)
  assert.deepEqual(spots, [[ENTRANCE.camera, true], [ENTRANCE.camera, false]])
})

test('porte ou portail resté ouvert la nuit : la lampe de dehors reste allumée', async () => {
  const open = ['portail']
  const { entrance, state, on } = setup({ open })
  on[OUTSIDE] = true
  await entrance.tick()
  state.at += ENTRANCE.holdMs
  await entrance.tick()
  assert.equal(on[OUTSIDE], true)
  open.length = 0
  state.at += ENTRANCE.holdMs
  await entrance.tick()
  assert.equal(on[OUTSIDE], false)
})

test('une fenêtre ouverte ne retient aucune lampe ; de jour, plus rien n’est retenu', async () => {
  const open = ['fenetre-bureau', 'porte-sas']
  const { entrance, state, on } = setup({ open })
  on[OUTSIDE] = true
  await entrance.tick()
  state.at += ENTRANCE.holdMs
  await entrance.tick()
  assert.equal(on[OUTSIDE], false)
  open.push('portail')
  state.night = false
  on[OUTSIDE] = true
  await entrance.tick()
  state.at += ENTRANCE.holdMs
  await entrance.tick()
  assert.equal(on[OUTSIDE], false)
})

test('sans détecteurs d’ouverture à interroger, le tour éteint comme d’habitude', async () => {
  const sent: string[] = []
  let at = 0
  const entrance = createEntrance({
    now: () => at,
    store: memoryDoc(),
    spotlights: null,
    hue: {
      sensors: async () => ({}),
      lights: async () => ({ [SAS]: { name: SAS, state: { on: true } } as HueLight }),
      setLight: async (id) => {
        sent.push(id)
      },
    },
  })
  await entrance.tick()
  at += ENTRANCE.holdMs
  await entrance.tick()
  assert.deepEqual(sent, [SAS])
})

test('une intrusion garde les lampes', async () => {
  const held = setup({ held: true })
  held.on[SAS] = true
  await held.entrance.tick()
  await held.entrance.welcome('portail')
  await held.entrance.farewell('portail')
  assert.equal(held.store.text(), null)
  assert.deepEqual(held.sent, [])
})

test('porte d’entrée : les deux lampes (pas le sas) et le projecteur, éteints 2 minutes après la fermeture ; porte du sas : le sas seul', async () => {
  const { entrance, state, on, sent, spots } = setup()
  await entrance.welcome('porte-entree')
  assert.deepEqual(sent.map(([id]) => id), [OUTSIDE, ENTRANCE.hall])
  await entrance.farewell('porte-entree')
  state.at += ENTRANCE.closedMs - 1
  await entrance.tick()
  assert.equal(sent.length, 2)
  state.at += 1
  await entrance.tick()
  assert.deepEqual(sent.slice(2).map(([id, body]) => [id, body.on]), [[OUTSIDE, false], [ENTRANCE.hall, false]])
  assert.deepEqual(spots, [[ENTRANCE.camera, true], [ENTRANCE.camera, false]])
  await entrance.welcome('porte-sas')
  assert.deepEqual(sent.slice(4).map(([id]) => id), [SAS])
  assert.equal(spots.length, 2)
  // La lampe « Entrée » allumée à la main n'est ni reprise ni éteinte.
  on[ENTRANCE.hall] = true
  await entrance.welcome('porte-entree')
  await entrance.farewell('porte-entree')
  state.at += ENTRANCE.holdMs
  await entrance.tick()
  assert.equal(on[ENTRANCE.hall], true)
})

test('fermeture sans rien d’allumé, détecteur sans lampe, rien', async () => {
  const { entrance, sent, store } = setup()
  await entrance.farewell('porte-entree')
  await entrance.farewell('fenetre-bureau')
  await entrance.welcome('fenetre-bureau')
  assert.deepEqual(sent, [])
  assert.equal(store.text(), null)
})

test('une ouverture la nuit : les lampes (blanc, rose en night club), 10 minutes, avec le projecteur ; rien le jour', async () => {
  const { entrance, state, sent, spots, store } = setup({ initial: 'pas du json' })
  state.night = false
  await entrance.welcome('portail')
  assert.deepEqual(sent, [])
  state.night = true
  await entrance.welcome('portail')
  assert.deepEqual(sent, [
    [NIGHT_CLUB_LIGHT, { on: true, bri: 254, ct: 366 }],
  ])
  assert.deepEqual(spots, [[ENTRANCE.camera, true]])
  assert.deepEqual(JSON.parse(store.text() ?? ''), { [NIGHT_CLUB_LIGHT]: 1_000_000 + ENTRANCE.holdMs })
  state.pink = true
  await entrance.welcome('portail')
  assert.deepEqual(sent.at(-1), [NIGHT_CLUB_LIGHT, { on: true, bri: 254, hue: 58000, sat: 230 }])
})

test('sans projecteur : ouverture et fermeture allument sans erreur', async () => {
  const { entrance, sent, spots } = setup({ spotlights: false })
  await entrance.farewell('portail')
  await entrance.welcome('portail')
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
      sensors: async () => ({}),
      lights: () => {
        turns += 1
        return new Promise<never>((_resolve, reject) => (fail = reject))
      },
      setLight: async () => undefined,
    }
    const stop = createEntrance({ hue, spotlights: null, store: memoryDoc() }).start()
    for (const failure of [new Error('pont muet'), 'refus']) {
      t.mock.timers.tick(ENTRANCE.tickMs)
      t.mock.timers.tick(ENTRANCE.tickMs)
      await new Promise((resolve) => setImmediate(resolve))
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
