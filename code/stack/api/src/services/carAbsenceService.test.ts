import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { correlation, EMPTY_DRIVEWAY_SEED, REGION_SIZE } from '../lib/driveway.ts'
import { memoryDoc } from '../testing/helpers.ts'
import { createCarAbsence, GRAB_MS, STABLE_SAMPLES } from './carAbsenceService.ts'

const seed = new Uint8Array(Buffer.from(EMPTY_DRIVEWAY_SEED, 'base64'))
const noise = (multiplier: number, offset: number): Uint8Array => Uint8Array.from({ length: REGION_SIZE }, (_, i) => ((((i * multiplier + offset) * 2654435761) >>> 0) % 256))
const CAR = noise(7, 1)
const OTHER = noise(13, 5)
/** À mi-chemin : corrélation 0,29 avec l'allée vide (entre « garée » et « partie »), nulle avec la voiture. */
const HALF = Uint8Array.from(seed, (value, i) => Math.round(value * 0.5 + OTHER[i]! * 0.5))
const EMPTY = Uint8Array.from(seed)

test('les images de l’essai : voiture et allée vide très différentes, le mi-chemin entre les deux', () => {
  assert.ok(correlation(CAR, seed) < 0.25)
  assert.ok(correlation(EMPTY, seed) > 0.45)
  const half = correlation(HALF, seed)
  assert.ok(half > 0.25 && half < 0.45)
  assert.ok(correlation(HALF, CAR) < 0.2)
})

const setup = (initial: string | null = '{"enabled":true}') => {
  const state = { frames: [] as (Uint8Array | 'none' | 'throw' | 'dark')[], now: 0, away: false, setFails: false }
  const logs: string[] = []
  const orders: boolean[] = []
  const store = memoryDoc(initial)
  const carAbsence = createCarAbsence({
    store,
    now: () => state.now,
    log: (message) => logs.push(message),
    absence: {
      get: () => ({ away: state.away, since: null }),
      set: async (away: boolean) => {
        orders.push(away)
        if (state.setFails) throw new Error('muet')
        state.away = away
        return { away, since: 1, failed: 0 }
      },
    },
    frame: async () => {
      const next = state.frames.shift()
      if (next === 'throw') throw new Error('caméra muette')
      return next === 'none' ? null : Buffer.from('jpeg')
    },
    region: async () => {
      const last = current
      return last === 'dark' ? null : (last as Uint8Array)
    },
  })
  let current: Uint8Array | 'dark' = EMPTY
  /** Un relevé avec cette image (ou cet état de la caméra). */
  const sample = async (what: Uint8Array | 'none' | 'throw' | 'dark'): Promise<boolean> => {
    state.frames.push(what)
    current = what === 'none' || what === 'throw' ? EMPTY : what
    return carAbsence.tick()
  }
  const times = async (what: Uint8Array, count = STABLE_SAMPLES): Promise<void> => {
    for (let i = 0; i < count; i += 1) await sample(what)
  }
  return { carAbsence, state, logs, orders, sample, times, store }
}

test('coupée : aucun relevé ; l’interrupteur se garde', async () => {
  const { carAbsence, sample, store } = setup(null)
  assert.deepEqual(carAbsence.get(), { enabled: false, parked: null })
  assert.equal(await sample(EMPTY), false)
  assert.deepEqual(carAbsence.setEnabled(true), { enabled: true, parked: null })
  assert.equal(store.text(), '{"enabled":true}')
  assert.equal(setup('pas du json').carAbsence.get().enabled, false)
})

test('caméra muette, image illisible ou noire : le relevé est sauté', async () => {
  const { sample, carAbsence } = setup()
  assert.equal(await sample('none'), false)
  assert.equal(await sample('throw'), false)
  assert.equal(await sample('dark'), false)
  assert.equal(carAbsence.get().parked, null)
})

test('le premier état stable est appris sans rien commander ; départ puis retour commandent « Je pars » et « Je reviens »', async () => {
  const { times, carAbsence, logs, orders, state } = setup()
  await times(EMPTY, STABLE_SAMPLES - 1)
  assert.equal(carAbsence.get().parked, null)
  await times(EMPTY, 1)
  assert.equal(carAbsence.get().parked, false)
  assert.match(logs[0] ?? '', /absente de l'allée \(état appris\)/)
  assert.deepEqual(orders, [])
  // la voiture arrive alors qu'on est présent : rien à faire
  await times(CAR)
  assert.equal(carAbsence.get().parked, true)
  assert.deepEqual(orders, [])
  // elle repart : « Je pars »
  await times(EMPTY)
  assert.deepEqual(orders, [true])
  assert.match(logs.at(-1) ?? '', /« Je pars »/)
  // elle revient : « Je reviens »
  await times(CAR)
  assert.deepEqual(orders, [true, false])
  assert.match(logs.at(-1) ?? '', /« Je reviens »/)
  assert.equal(state.away, false)
})

test('absence déjà réglée à la main : le départ de la voiture ne la commande pas ; un ordre refusé est ignoré', async () => {
  const { times, orders, state } = setup()
  await times(CAR)
  state.away = true
  await times(EMPTY)
  assert.deepEqual(orders, [])
  await times(CAR)
  assert.deepEqual(orders, [false])
  state.setFails = true
  await times(EMPTY)
  await times(CAR)
  assert.deepEqual(orders, [false, true])
  state.away = true
  await times(EMPTY)
  await times(CAR)
  assert.deepEqual(orders, [false, true, false])
})

test('une voiture apprise garée : seule sa disparition (zone sans rapport avec elle) la fait partir', async () => {
  const { times, carAbsence, orders } = setup()
  await times(CAR)
  assert.equal(carAbsence.get().parked, true)
  await times(HALF)
  assert.equal(carAbsence.get().parked, false)
  assert.deepEqual(orders, [true])
})

test('entre les deux, ou un relevé qui contredit les autres : rien ne change', async () => {
  const { times, sample, carAbsence } = setup()
  await times(HALF, 5)
  assert.equal(carAbsence.get().parked, null)
  await sample(CAR)
  await sample(CAR)
  await sample(EMPTY)
  await sample(CAR)
  await sample(CAR)
  assert.equal(carAbsence.get().parked, null)
  await sample(CAR)
  assert.equal(carAbsence.get().parked, true)
})

test('la coupure puis la réactivation : l’état est réappris', async () => {
  const { times, sample, carAbsence, store, orders } = setup()
  await times(CAR)
  assert.equal(carAbsence.get().parked, true)
  store.write('{"enabled":false}')
  assert.equal(await sample(EMPTY), false)
  assert.equal(await sample(EMPTY), false)
  assert.equal(carAbsence.get().parked, null)
  store.write('{"enabled":true}')
  await times(EMPTY)
  assert.equal(carAbsence.get().parked, false)
  assert.deepEqual(orders, [])
})

test('les références suivent la lumière toutes les 10 minutes', async () => {
  const { times, sample, carAbsence, state } = setup()
  await times(EMPTY)
  state.now = 11 * 60_000
  await sample(EMPTY)
  await times(CAR)
  state.now = 22 * 60_000
  await sample(CAR)
  state.now = 22 * 60_000 + 1000
  await sample(CAR)
  assert.equal(carAbsence.get().parked, true)
})

test('le tour toutes les 20 s, et les valeurs par défaut', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  const log = mock.method(console, 'log', () => undefined)
  try {
    const store = memoryDoc('{"enabled":true}')
    const frames: string[] = []
    const carAbsence = createCarAbsence({
      store,
      absence: { get: () => ({ away: false, since: null }), set: async () => ({ away: true, since: 1, failed: 0 }) },
      frame: async () => {
        frames.push('frame')
        return Buffer.from('jpeg')
      },
      region: async () => EMPTY,
    })
    carAbsence.start()
    for (let i = 0; i < STABLE_SAMPLES; i += 1) {
      t.mock.timers.tick(GRAB_MS)
      await new Promise<void>((done) => setImmediate(done))
    }
    assert.equal(frames.length, STABLE_SAMPLES)
    assert.equal(carAbsence.get().parked, false)
    assert.equal(log.mock.callCount(), 1)
    const defaults = createCarAbsence({ store, absence: { get: () => ({ away: false, since: null }), set: async () => ({ away: true, since: 1, failed: 0 }) }, frame: async () => null })
    assert.equal(await defaults.tick(), false)
  } finally {
    log.mock.restore()
  }
})
