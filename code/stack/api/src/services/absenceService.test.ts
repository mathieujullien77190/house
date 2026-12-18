import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { absenceMessage, createAbsence } from './absenceService.ts'
import { ENTRANCE } from './entranceService.ts'

const rooms = [
  {
    id: '1',
    name: 'Salon',
    lights: [
      { id: '10', name: 'Lampe', on: true },
      { id: '11', name: 'Plafond', on: false },
      { id: '12', name: 'Lampe perruche', on: true },
    ],
  },
  { id: '2', name: 'Volière', lights: [{ id: '20', name: 'Spot', on: true }] },
  { id: '3', name: 'Chambre', lights: [{ id: '30', name: 'Chevet', on: true }] },
]
const units = [
  { id: 'salon', name: 'Salon', reachable: true, power: true },
  { id: 'chambre', name: 'Chambre', reachable: true, power: false },
  { id: 'muet', name: 'Bureau', reachable: false, power: true },
  { id: 'voliere', name: 'Volière', reachable: true, power: true },
]

const setup = (over: { failLight?: string; failAc?: boolean; mute?: boolean; initial?: string | null } = {}) => {
  const calls: string[] = []
  const logs: string[] = []
  const store = memoryDoc(over.initial ?? null)
  const absence = createAbsence({
    store,
    now: () => 500,
    log: (message) => logs.push(message),
    hue: {
      list: async () => {
        if (over.mute) throw new Error('muet')
        return rooms as never
      },
      setLight: async (id, state) => {
        if (id === over.failLight) throw new Error('refus')
        calls.push(`light ${id} ${state.on}`)
      },
    },
    ac: {
      state: async () => {
        if (over.mute) throw new Error('muet')
        return units as never
      },
      update: async (id, patch) => {
        if (over.failAc) throw new Error('refus')
        calls.push(`ac ${id} ${patch.power}`)
      },
    },
  })
  return { absence, calls, logs, store }
}

test('présent par défaut ; document illisible = présent', () => {
  assert.deepEqual(setup().absence.get(), { away: false, since: null })
  assert.deepEqual(setup({ initial: 'x' }).absence.get(), { away: false, since: null })
  assert.deepEqual(setup({ initial: '{"away":true,"since":"x"}' }).absence.get(), { away: true, since: null })
})

test('« Je pars » éteint ce qui était allumé (jamais la volière), « Je reviens » remet les clims et allume seulement la lampe Entrée', async () => {
  const { absence, calls, logs, store } = setup()
  assert.deepEqual(await absence.set(true), { away: true, since: 500, failed: 0 })
  assert.deepEqual(calls, ['light 10 false', 'light 30 false', 'ac salon false'])
  assert.deepEqual(JSON.parse(store.text() ?? '').saved, { lights: ['10', '30'], ac: ['salon'] })
  assert.deepEqual(await absence.set(true), { away: true, since: 500, failed: 0 })
  calls.length = 0
  assert.deepEqual(await absence.set(false), { away: false, since: null, failed: 0 })
  assert.deepEqual(calls, [`light ${ENTRANCE.hall} true`, 'ac salon true'])
  assert.deepEqual(logs, ['absence : départ', 'absence : retour'])
})

test('un ordre sans réponse est compté sans bloquer les autres', async () => {
  const { absence, calls, logs } = setup({ failLight: '10', failAc: true })
  assert.deepEqual(await absence.set(true), { away: true, since: 500, failed: 2 })
  assert.deepEqual(calls, ['light 30 false'])
  assert.match(logs[0] ?? '', /2 ordres sans réponse/)
})

test('pont et clims muets : rien à éteindre, le départ est quand même gardé', async () => {
  const { absence, calls } = setup({ mute: true })
  assert.deepEqual(await absence.set(true), { away: true, since: 500, failed: 0 })
  assert.deepEqual(calls, [])
})

test('sans pont ni clims : départ et retour sans ordre', async () => {
  const absence = createAbsence({ store: memoryDoc(), hue: null, ac: null, now: () => 1, log: () => undefined })
  assert.equal((await absence.set(true)).away, true)
  assert.equal((await absence.set(false)).away, false)
})

test('l’heure et le journal par défaut', async () => {
  const log = mock.method(console, 'log', () => undefined)
  try {
    const absence = createAbsence({ store: memoryDoc(), hue: null, ac: null })
    const result = await absence.set(true)
    assert.equal(typeof result.since, 'number')
    assert.equal(log.mock.callCount(), 1)
  } finally {
    log.mock.restore()
  }
})

test('onChange est appelé à chaque départ et retour, pas quand rien ne change', async () => {
  const changes: number[] = []
  const absence = createAbsence({ store: memoryDoc(), hue: null, ac: null, now: () => 1, log: () => undefined, onChange: () => changes.push(1) })
  await absence.set(true)
  await absence.set(true)
  await absence.set(false)
  assert.equal(changes.length, 2)
})

test('le message du chat : départ ou retour, avec la date et l’heure', () => {
  const at = Date.UTC(2026, 11, 12, 14, 18)
  assert.equal(absenceMessage(true, at, 'UTC'), '🚪 **Départ** · 12/12/2026 14:18')
  assert.equal(absenceMessage(false, at), '🏠 **Retour** · 12/12/2026 15:18')
  assert.match(absenceMessage(true), /^🚪 \*\*Départ\*\* · \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/)
})
