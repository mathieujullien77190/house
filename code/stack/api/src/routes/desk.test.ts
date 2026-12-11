import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { TapoClient, TapoReading } from '../lib/tapoClient.ts'
import { call, routerApp, withServer } from '../testing/helpers.ts'
import { deskRouter } from './desk.ts'

const READING: TapoReading = { watts: 62, todayWh: 500, monthWh: 4000, on: true, rssi: -55, model: 'P110' }

test('sans prise configurée, 503', async () => {
  await withServer(routerApp(deskRouter(null)), async (url) => {
    const reply = await call(`${url}/desk`)
    assert.equal(reply.status, 503)
    assert.deepEqual(reply.body, { error: 'desk plug not configured' })
  })
})

test('GET /desk : la mesure, ou 502 si la prise ne répond pas', async () => {
  const state = { fail: false }
  const desk: TapoClient = {
    read: async () => {
      if (state.fail) throw new Error('injoignable')
      return READING
    },
  }
  await withServer(routerApp(deskRouter(desk)), async (url) => {
    assert.deepEqual((await call(`${url}/desk`)).body, READING)
    state.fail = true
    const reply = await call(`${url}/desk`)
    assert.equal(reply.status, 502)
    assert.deepEqual(reply.body, { error: 'desk plug unreachable' })
  })
})

test('lecture seule : aucune route ne commande la prise du bureau', async () => {
  const desk: TapoClient = { read: async () => READING }
  await withServer(routerApp(deskRouter(desk)), async (url) => {
    for (const method of ['POST', 'PUT', 'DELETE']) assert.equal((await call(`${url}/desk`, method, { on: false })).status, 404)
  })
})
