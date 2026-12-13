import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ZigbeeService, ZigbeeState } from '../services/zigbeeService.ts'
import { call, routerApp, withServer } from '../testing/helpers.ts'
import { zigbeeRouter } from './zigbee.ts'

test('sans MQTT, 503', async () => {
  await withServer(routerApp(zigbeeRouter(null)), async (url) => {
    const reply = await call(`${url}/zigbee`)
    assert.deepEqual([reply.status, reply.body], [503, { error: 'zigbee not configured' }])
    assert.equal((await call(`${url}/zigbee/pair`, 'POST', { id: 'portail' })).status, 503)
    assert.equal((await call(`${url}/zigbee/pair`, 'DELETE')).status, 503)
  })
})

test('état, association d’un emplacement connu et libre, annulation', async () => {
  let pairing: string | null = null
  const state = (): ZigbeeState => ({ online: true, pairing, openings: [] })
  const zigbee: ZigbeeService = {
    get: state,
    pair: (id) => {
      if (id !== 'portail') return false
      pairing = id
      return true
    },
    cancel: () => void (pairing = null),
  }
  await withServer(routerApp(zigbeeRouter(zigbee)), async (url) => {
    assert.deepEqual((await call(`${url}/zigbee`)).body, state())
    for (const body of [{ id: 'cave' }, { id: 3 }, undefined]) {
      const reply = await call(`${url}/zigbee/pair`, 'POST', body)
      assert.deepEqual([reply.status, reply.body], [400, { error: 'unknown or already paired opening' }])
    }
    assert.equal(((await call(`${url}/zigbee/pair`, 'POST', { id: 'portail' })).body as ZigbeeState).pairing, 'portail')
    assert.equal(((await call(`${url}/zigbee/pair`, 'DELETE')).body as ZigbeeState).pairing, null)
  })
})
