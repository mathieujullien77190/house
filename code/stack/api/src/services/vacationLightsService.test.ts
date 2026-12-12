import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { sunTimes } from '../lib/sun.ts'
import { createVacationLights, presenceWanted, PRESENCE_SLOTS } from './vacationLightsService.ts'

const PARIS = { latitude: 48.85, longitude: 2.35 }
const day = Math.floor(Date.parse('2026-12-10T12:00:00Z') / 1000 / 86400) * 86400
const sun = sunTimes(day, PARIS)!
const none = { kitchen: false, bathroom: false, matou: false }

test('les créneaux : cuisine 1 h à 3 h après le coucher, salle de bain ensuite, Matou, et la salle de bain avant le lever', () => {
  assert.deepEqual(presenceWanted(sun.set + 1800, PARIS), none)
  assert.deepEqual(presenceWanted(sun.set + 3600 + 5, PARIS), { ...none, kitchen: true })
  assert.deepEqual(presenceWanted(sun.set + 3 * 3600 + 5, PARIS), { ...none, bathroom: true })
  assert.deepEqual(presenceWanted(sun.set + 4 * 3600 + 5, PARIS), { ...none, matou: true })
  assert.deepEqual(presenceWanted(sun.set + 5 * 3600 + 5, PARIS), none)
  assert.deepEqual(presenceWanted(sun.rise + 86400 - 1800, PARIS), { ...none, bathroom: true })
  assert.equal(PRESENCE_SLOTS.length, 4)
})

test('le lendemain compte aussi, le pôle n’a pas de créneau', () => {
  assert.deepEqual(presenceWanted(sun.set + 4 * 3600 + 5 + 86400, PARIS), { ...none, matou: true })
  assert.deepEqual(presenceWanted(Date.parse('2026-06-21T12:00:00Z') / 1000, { latitude: 85, longitude: 0 }), none)
})

const rooms = [
  { id: '1', name: 'Cuisine' },
  { id: '2', name: 'Salle de bain' },
  { id: '3', name: 'Chambre Matou' },
]

const setup = (over: { active?: boolean; fail?: boolean; rooms?: unknown[]; muteList?: boolean } = {}) => {
  const state = { at: sun.set + 3600 + 5, active: over.active ?? true, fail: over.fail ?? false }
  const calls: string[] = []
  const logs: string[] = []
  const lights = createVacationLights({
    position: PARIS,
    antiTheft: { get: () => ({ enabled: state.active }) },
    now: () => state.at,
    log: (message) => logs.push(message),
    hue: {
      list: async () => {
        if (over.muteList) throw new Error('muet')
        return (over.rooms ?? rooms) as never
      },
      setRoom: async (id, bodyState) => {
        if (state.fail) throw new Error('refus')
        calls.push(`${id} ${bodyState.on}`)
      },
    },
  })
  return { lights, state, calls, logs }
}

test('un ordre seulement au changement, extinction quand l’anti-voleur est coupé', async () => {
  const { lights, state, calls, logs } = setup()
  await lights.tick()
  await lights.tick()
  assert.deepEqual(calls, ['1 true'])
  state.active = false
  await lights.tick()
  assert.deepEqual(calls, ['1 true', '1 false'])
  assert.match(logs[0] ?? '', /Cuisine allumée/)
  assert.match(logs[1] ?? '', /Cuisine éteinte/)
})

test('un ordre raté est retenté au tour suivant', async () => {
  const { lights, state, calls, logs } = setup({ fail: true })
  await lights.tick()
  assert.match(logs[0] ?? '', /n'a pas répondu/)
  state.fail = false
  await lights.tick()
  assert.deepEqual(calls, ['1 true'])
})

test('pièce introuvable : ignorée ; pont muet : on réessaie', async () => {
  const missing = setup({ rooms: [{ id: '2', name: 'Salle de bain' }] })
  await missing.lights.tick()
  await missing.lights.tick()
  assert.deepEqual(missing.calls, [])
  const mute = setup({ muteList: true })
  await mute.lights.tick()
  assert.deepEqual(mute.calls, [])
})

test('sans pont : rien ; le tour par minute démarre sans bloquer le processus', async (t) => {
  const lights = createVacationLights({ hue: null, position: PARIS, antiTheft: { get: () => ({ enabled: true }) } })
  await lights.tick()
  t.mock.timers.enable({ apis: ['setInterval'] })
  const { lights: running, calls, state } = setup()
  state.at = sun.set + 3600 + 5
  running.start()
  t.mock.timers.tick(60_000)
  await new Promise<void>((done) => setImmediate(done))
  assert.deepEqual(calls, ['1 true'])
  mock.reset()
})

test('l’heure et le journal par défaut', async () => {
  const log = mock.method(console, 'log', () => undefined)
  // L'heure par défaut est figée à midi : sans créneau de présence, quelle que soit l'heure où le test tourne.
  const clock = mock.method(Date, 'now', () => (day + 12 * 3600) * 1000)
  try {
    const hue = { list: async () => rooms as never, setRoom: async () => undefined }
    await createVacationLights({ hue, position: PARIS, antiTheft: { get: () => ({ enabled: true }) } }).tick()
    await createVacationLights({ hue, position: PARIS, antiTheft: { get: () => ({ enabled: true }) }, now: () => sun.set + 3600 + 5 }).tick()
    assert.equal(log.mock.callCount(), 1)
  } finally {
    clock.mock.restore()
    log.mock.restore()
  }
})
