import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { TapoClient, TapoReading } from '../lib/tapoClient.ts'
import { call, routerApp, withServer } from '../testing/helpers.ts'
import { washerRouter } from './washer.ts'

const READING: TapoReading = { watts: 62, todayWh: 500, monthWh: 4000, on: true, rssi: -55, model: 'P110' }

test('sans prise configurée, 503', async () => {
  await withServer(routerApp(washerRouter(null)), async (url) => {
    const reply = await call(`${url}/washer`)
    assert.equal(reply.status, 503)
    assert.deepEqual(reply.body, { error: 'washer plug not configured' })
  })
})

test('GET /washer : la mesure, ou 502 si la prise ne répond pas', async () => {
  const state = { fail: false }
  const washer: TapoClient = {
    read: async () => {
      if (state.fail) throw new Error('injoignable')
      return READING
    },
  }
  await withServer(routerApp(washerRouter(washer)), async (url) => {
    assert.deepEqual((await call(`${url}/washer`)).body, READING)
    state.fail = true
    const reply = await call(`${url}/washer`)
    assert.equal(reply.status, 502)
    assert.deepEqual(reply.body, { error: 'washer plug unreachable' })
  })
})

test('lecture seule : aucune route ne commande la prise du lave-linge', async () => {
  const washer: TapoClient = { read: async () => READING }
  await withServer(routerApp(washerRouter(washer)), async (url) => {
    for (const method of ['POST', 'PUT', 'DELETE']) assert.equal((await call(`${url}/washer`, method, { on: false })).status, 404)
  })
})
