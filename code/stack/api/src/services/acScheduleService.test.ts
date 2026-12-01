import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import type { AcService } from './acService.ts'
import { createAcSchedule, DEFAULT_AC_SCHEDULE, parisClock, readAcSchedule } from './acScheduleService.ts'

/** De fausses clims : on note chaque allumage ou extinction ; `broken` ne répond pas. */
const fakeAc = (broken: string[] = []) => {
  const calls: string[] = []
  const ac = {
    update: async (id: string, patch: { power?: boolean }) => {
      if (broken.includes(id)) throw new Error('injoignable')
      calls.push(`${id} ${patch.power}`)
    },
  } as unknown as AcService
  return { ac, calls }
}

test('readAcSchedule : les défauts sans document, document illisible ou valeurs abîmées', () => {
  assert.deepEqual(readAcSchedule(memoryDoc()), DEFAULT_AC_SCHEDULE)
  assert.deepEqual(readAcSchedule(memoryDoc('pas du json')), DEFAULT_AC_SCHEDULE)
  assert.deepEqual(readAcSchedule(memoryDoc(JSON.stringify({ enabled: 'oui', units: [1], on: '25:00', off: 7 }))), DEFAULT_AC_SCHEDULE)
  assert.deepEqual(readAcSchedule(memoryDoc(JSON.stringify({ units: 'salon' }))), DEFAULT_AC_SCHEDULE)
  assert.deepEqual(readAcSchedule(memoryDoc(JSON.stringify({ enabled: false, units: ['salon'], on: '07:30', off: '23:59' }))), {
    enabled: false,
    units: ['salon'],
    on: '07:30',
    off: '23:59',
  })
})

test('parisClock : la date et l\'heure de Paris, heure d\'hiver et d\'été', () => {
  assert.deepEqual(parisClock(new Date('2026-12-02T07:00:00Z')), { day: '2026-12-02', time: '08:00' })
  assert.deepEqual(parisClock(new Date('2026-07-01T22:30:00Z')), { day: '2026-07-02', time: '00:30' })
})

test('tick : allume à `on`, éteint à `off`, une seule fois par minute, rien entre les deux', async () => {
  const { ac, calls } = fakeAc()
  const logs: string[] = []
  let now = new Date('2026-12-02T07:00:10Z')
  const schedule = createAcSchedule({ ac, store: memoryDoc(), now: () => now, log: (message) => logs.push(message) })
  await schedule.tick()
  await schedule.tick()
  assert.deepEqual(calls, ['chambre-invite true', 'chambre-matou true'])
  assert.deepEqual(logs, ['clims programmées : chambre-invite allumée', 'clims programmées : chambre-matou allumée'])
  now = new Date('2026-12-02T08:00:00Z')
  await schedule.tick()
  assert.equal(calls.length, 2)
  now = new Date('2026-12-02T09:00:40Z')
  await schedule.tick()
  assert.deepEqual(calls.slice(2), ['chambre-invite false', 'chambre-matou false'])
  assert.equal(logs[3], 'clims programmées : chambre-matou éteinte')
  now = new Date('2026-12-03T07:00:00Z')
  await schedule.tick()
  assert.equal(calls.length, 6)
})

test('tick : une clim qui ne répond pas n\'arrête pas les autres ; coupée, rien ne se passe', async () => {
  const { ac, calls } = fakeAc(['chambre-invite'])
  const logs: string[] = []
  const store = memoryDoc()
  const schedule = createAcSchedule({ ac, store, now: () => new Date('2026-12-02T07:00:00Z'), log: (message) => logs.push(message) })
  await schedule.tick()
  assert.deepEqual(calls, ['chambre-matou true'])
  assert.equal(logs[0], 'clims programmées : chambre-invite n\'a pas répondu')
  const off = createAcSchedule({ ac, store: memoryDoc(JSON.stringify({ enabled: false })), now: () => new Date('2026-12-02T07:00:00Z') })
  await off.tick()
  assert.equal(calls.length, 1)
})

test('get et setEnabled : le réglage lu puis écrit dans le document', () => {
  const { ac } = fakeAc()
  const store = memoryDoc()
  const schedule = createAcSchedule({ ac, store })
  assert.deepEqual(schedule.get(), DEFAULT_AC_SCHEDULE)
  assert.deepEqual(schedule.setEnabled(false), { ...DEFAULT_AC_SCHEDULE, enabled: false })
  assert.deepEqual(JSON.parse(store.text() ?? ''), { ...DEFAULT_AC_SCHEDULE, enabled: false })
  assert.equal(schedule.get().enabled, false)
})

test('les défauts : horloge réelle et journal dans la console ; start lance un minuteur qu\'on arrête', async (t) => {
  const log = t.mock.method(console, 'log', () => undefined)
  const { ac } = fakeAc()
  const schedule = createAcSchedule({ ac, store: memoryDoc(JSON.stringify({ on: parisClock(new Date()).time, off: '00:00', units: ['salon'] })) })
  await schedule.tick()
  assert.ok(log.mock.callCount() <= 1)
  t.mock.timers.enable({ apis: ['setInterval'] })
  const stop = schedule.start()
  t.mock.timers.tick(30_000)
  stop()
  t.mock.timers.reset()
})
