import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { TapoClient, TapoReading } from '../lib/tapoClient.ts'
import { call, routerApp, withServer } from '../testing/helpers.ts'
import { rackRouter } from './rack.ts'

const READING: TapoReading = { watts: 61.5, todayWh: 1200, monthWh: 9000, on: true, rssi: -51, model: 'P110' }

test('sans prise configurée, 503', async () => {
  await withServer(routerApp(rackRouter(null)), async (url) => {
    assert.equal((await call(`${url}/rack`)).status, 503)
  })
})

test('GET /rack : la mesure, ou 502 si la prise ne répond pas', async () => {
  const state = { fail: false }
  const rack: TapoClient = {
    read: async () => {
      if (state.fail) throw new Error('injoignable')
      return READING
    },
  }
  await withServer(routerApp(rackRouter(rack)), async (url) => {
    assert.deepEqual((await call(`${url}/rack`)).body, READING)
    state.fail = true
    const reply = await call(`${url}/rack`)
    assert.equal(reply.status, 502)
    assert.deepEqual(reply.body, { error: 'rack plug unreachable' })
  })
})

test('lecture seule : aucune route ne commande la prise de la baie', async () => {
  const rack: TapoClient = { read: async () => READING }
  await withServer(routerApp(rackRouter(rack)), async (url) => {
    for (const method of ['POST', 'PUT', 'DELETE']) assert.equal((await call(`${url}/rack`, method, { on: false })).status, 404)
  })
})
