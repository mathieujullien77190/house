import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { createVacation } from './vacationService.ts'

type Rule = { id: string; name: string; enabled: boolean; lines: string[] }

const setup = (over: { hueFails?: string[]; hueList?: 'fail'; outdoorFails?: boolean; initial?: string | null } = {}) => {
  const calls: string[] = []
  const store = memoryDoc(over.initial ?? null)
  const logs: string[] = []
  const rules: Rule[] = [
    { id: 'r1', name: 'Soir cuisine', enabled: true, lines: ['Pièces : cuisine'] },
    { id: 'r2', name: 'Éteindre', enabled: false, lines: [] },
    { id: 'r3', name: 'Soir', enabled: true, lines: ['Pièces : Volière'] },
    { id: 'r4', name: 'Matin salon', enabled: true, lines: [] },
  ]
  const vacation = createVacation({
    store,
    now: () => 1000,
    log: (message) => logs.push(message),
    acSchedule: { get: () => ({ enabled: true }), setEnabled: (enabled) => calls.push(`schedule ${enabled}`) },
    acOutdoor: {
      status: async () => {
        if (over.outdoorFails) throw new Error('muet')
        return { enabled: true }
      },
      setEnabled: (enabled) => calls.push(`outdoor ${enabled}`),
    },
    alarms: { state: () => ({ slots: { '07:00': 1, '08:00': 2 } }), update: (patch) => calls.push(`alarms ${JSON.stringify(patch)}`) },
    hue: {
      automations: async () => {
        if (over.hueList) throw new Error('pont muet')
        return rules
      },
      setAutomation: async (id, enabled) => {
        if (over.hueFails?.includes(id)) throw new Error('refus')
        calls.push(`rule ${id} ${enabled}`)
      },
    },
    shuttersAuto: {
      ids: ['salon', 'cuisine'],
      state: () => ({ salon: { open: true, close: false }, cuisine: { open: false, close: true } }),
      setOptions: (id, patch) => {
        calls.push(`shutter ${id} ${JSON.stringify(patch)}`)
        return true
      },
    },
  })
  return { vacation, calls, logs, store }
}

test('par défaut ou document illisible : coupé', () => {
  assert.deepEqual(setup().vacation.get(), { enabled: false, since: null })
  assert.deepEqual(setup({ initial: 'pas du json' }).vacation.get(), { enabled: false, since: null })
  assert.deepEqual(setup({ initial: '{"enabled":true,"since":"x"}' }).vacation.get(), { enabled: true, since: null })
})

test('activer : tout est gardé puis coupé, sans la volière ; couper rallume ce qui était activé', async () => {
  const { vacation, calls, logs, store } = setup()
  assert.deepEqual(await vacation.set(true), { enabled: true, since: 1000, failed: 0 })
  assert.deepEqual(calls, ['alarms {"07:00":null,"08:00":null}', 'schedule false', 'outdoor false', 'shutter salon {"open":false,"close":false}', 'shutter cuisine {"open":false,"close":false}', 'rule r1 false', 'rule r4 false'])
  assert.deepEqual(JSON.parse(store.text() ?? '').saved.hueRules, ['r1', 'r4'])
  assert.deepEqual(await vacation.set(true), { enabled: true, since: 1000, failed: 0 })
  calls.length = 0
  assert.deepEqual(await vacation.set(false), { enabled: false, since: null, failed: 0 })
  assert.deepEqual(calls, ['alarms {"07:00":1,"08:00":2}', 'schedule true', 'outdoor true', 'shutter salon {"open":true,"close":false}', 'shutter cuisine {"open":false,"close":true}', 'rule r1 true', 'rule r4 true'])
  assert.deepEqual(logs, ['mode vacances : activé', 'mode vacances : coupé'])
})

test('une règle du pont qui ne répond pas est comptée ; le pont muet à la lecture : aucune règle', async () => {
  const bad = setup({ hueFails: ['r4'] })
  assert.equal((await bad.vacation.set(true)).failed, 1)
  assert.match(bad.logs[0] ?? '', /1 règles du pont sans réponse/)
  const mute = setup({ hueList: 'fail', outdoorFails: true })
  assert.equal((await mute.vacation.set(true)).failed, 0)
  assert.deepEqual(JSON.parse(mute.store.text() ?? '').saved.hueRules, [])
  assert.equal(JSON.parse(mute.store.text() ?? '').saved.acOutdoor, false)
})

test('sans aucune famille : activer et couper ne commandent rien', async () => {
  const store = memoryDoc()
  const vacation = createVacation({ store, alarms: null, acSchedule: null, acOutdoor: null, hue: null, shuttersAuto: null, log: () => undefined })
  assert.equal((await vacation.set(true)).enabled, true)
  assert.equal(typeof JSON.parse(store.text() ?? '').since, 'number')
  assert.deepEqual(await vacation.set(false), { enabled: false, since: null, failed: 0 })
})

test('couper : une famille jamais connue (null) ou sans créneau n’est pas touchée', async () => {
  const calls: string[] = []
  const store = memoryDoc(JSON.stringify({ enabled: true, since: 5, saved: { acSchedule: null, acOutdoor: null, hueRules: [], alarms: {}, shuttersAuto: {} } }))
  const vacation = createVacation({
    store,
    log: () => undefined,
    alarms: { state: () => ({ slots: {} }), update: () => calls.push('alarms') },
    acSchedule: { get: () => ({ enabled: true }), setEnabled: () => calls.push('schedule') },
    acOutdoor: { status: async () => ({ enabled: true }), setEnabled: () => calls.push('outdoor') },
    hue: null,
    shuttersAuto: null,
  })
  assert.equal((await vacation.set(false)).enabled, false)
  assert.deepEqual(calls, [])
})

test('l’heure et le journal par défaut', async () => {
  const log = mock.method(console, 'log', () => undefined)
  try {
    const vacation = createVacation({ store: memoryDoc(), alarms: null, acSchedule: null, acOutdoor: null, hue: null, shuttersAuto: null })
    assert.equal((await vacation.set(true)).enabled, true)
    assert.equal(log.mock.callCount(), 1)
  } finally {
    log.mock.restore()
  }
})

test('onChange est appelé à chaque activation et coupure, pas quand rien ne change', async () => {
  const changes: number[] = []
  const vacation = createVacation({ store: memoryDoc(), alarms: null, acSchedule: null, acOutdoor: null, hue: null, shuttersAuto: null, log: () => undefined, onChange: () => changes.push(1) })
  await vacation.set(true)
  await vacation.set(true)
  await vacation.set(false)
  assert.equal(changes.length, 2)
})
