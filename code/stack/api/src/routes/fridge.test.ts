import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { TapoReading, TapoSwitchClient } from '../lib/tapoClient.ts'
import { call, routerApp, withServer } from '../testing/helpers.ts'
import { fridgeRouter } from './fridge.ts'

const READING: TapoReading = { watts: 62, todayWh: 500, monthWh: 4000, on: true, rssi: -55, model: 'P110' }

test('sans prise configurée, 503', async () => {
  await withServer(routerApp(fridgeRouter(null)), async (url) => {
    const reply = await call(`${url}/fridge`)
    assert.equal(reply.status, 503)
    assert.deepEqual(reply.body, { error: 'fridge plug not configured' })
  })
})

test('GET /fridge : la mesure, ou 502 si la prise ne répond pas', async () => {
  const state = { fail: false }
  const fridge: TapoSwitchClient = {
    read: async () => {
      if (state.fail) throw new Error('injoignable')
      return READING
    },
    set: async () => undefined,
  }
  await withServer(routerApp(fridgeRouter(fridge)), async (url) => {
    assert.deepEqual((await call(`${url}/fridge`)).body, READING)
    state.fail = true
    const reply = await call(`${url}/fridge`)
    assert.equal(reply.status, 502)
    assert.deepEqual(reply.body, { error: 'fridge plug unreachable' })
  })
})

test('PUT /fridge : allume ou éteint la prise et rend la mesure ; 400 pour un corps faux, 502 si elle ne répond pas', async () => {
  const state = { fail: false, sent: [] as boolean[] }
  const fridge: TapoSwitchClient = {
    read: async () => READING,
    set: async (on) => {
      if (state.fail) throw new Error('injoignable')
      state.sent.push(on)
    },
  }
  await withServer(routerApp(fridgeRouter(fridge)), async (url) => {
    const reply = await call(`${url}/fridge`, 'PUT', { on: false })
    assert.equal(reply.status, 200)
    assert.deepEqual(reply.body, READING)
    await call(`${url}/fridge`, 'PUT', { on: true })
    assert.deepEqual(state.sent, [false, true])
    assert.equal((await call(`${url}/fridge`, 'PUT', { on: 'oui' })).status, 400)
    state.fail = true
    assert.equal((await call(`${url}/fridge`, 'PUT', { on: true })).status, 502)
  })
})

test('PUT /fridge : 503 sans prise', async () => {
  await withServer(routerApp(fridgeRouter(null)), async (url) => {
    assert.equal((await call(`${url}/fridge`, 'PUT', { on: true })).status, 503)
  })
})
