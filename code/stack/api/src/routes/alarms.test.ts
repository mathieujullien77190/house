import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AlarmUnavailable, BadAlarmPatch, type AlarmService } from '../services/alarmService.ts'
import { call, routerApp, withServer } from '../testing/helpers.ts'
import { alarmsRouter } from './alarms.ts'

const STATE = { configured: true, slots: { '08:00': 1 }, sounds: [{ id: 1, name: 'Bip' }], ringing: null }

test('sans service : 503 partout', async () => {
  await withServer(routerApp(alarmsRouter(null)), async (url) => {
    for (const [method, path] of [['GET', '/alarms'], ['PUT', '/alarms'], ['POST', '/alarms/ring'], ['DELETE', '/alarms/ring']]) {
      assert.equal((await call(`${url}${path}`, method)).status, 503, path)
    }
  })
})

test('lire, changer des créneaux (400 pour un corps faux), arrêter', async () => {
  const patches: unknown[] = []
  const alarms = {
    state: () => STATE,
    update: (patch: unknown) => {
      if (patch === 'faux') throw new BadAlarmPatch()
      if (patch === 'casse') throw new Error('disque')
      patches.push(patch)
      return STATE
    },
    stop: async () => ({ ...STATE, ringing: null }),
  } as unknown as AlarmService
  await withServer(routerApp(alarmsRouter(alarms)), async (url) => {
    assert.deepEqual((await call(`${url}/alarms`)).body, STATE)
    assert.deepEqual((await call(`${url}/alarms`, 'PUT', { slots: { '08:00': 2 } })).body, STATE)
    assert.deepEqual(patches, [{ '08:00': 2 }])
    assert.equal((await call(`${url}/alarms`, 'PUT', { slots: 'faux' })).status, 400)
    assert.equal((await call(`${url}/alarms`, 'PUT', { slots: 'casse' })).status, 500)
    assert.deepEqual((await call(`${url}/alarms/ring`, 'DELETE')).body, STATE)
  })
})

test('essai : le son demandé, 400 / 503 / 502 sans détail', async () => {
  const rung: unknown[] = []
  const alarms = {
    ring: async (sound: unknown) => {
      if (sound === undefined) throw new BadAlarmPatch()
      if (sound === 2) throw new AlarmUnavailable()
      if (sound === 3) throw new Error('http://secret')
      rung.push(sound)
      return { ...STATE, ringing: sound }
    },
  } as unknown as AlarmService
  await withServer(routerApp(alarmsRouter(alarms)), async (url) => {
    assert.equal(((await call(`${url}/alarms/ring`, 'POST', { sound: 1 })).body as { ringing: number }).ringing, 1)
    assert.deepEqual(rung, [1])
    assert.equal((await call(`${url}/alarms/ring`, 'POST', {})).status, 400)
    assert.equal((await call(`${url}/alarms/ring`, 'POST', { sound: 2 })).status, 503)
    const muette = await call(`${url}/alarms/ring`, 'POST', { sound: 3 })
    assert.deepEqual([muette.status, muette.body], [502, { error: 'speaker unreachable' }])
  })
})
