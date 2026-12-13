import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { NightClub } from '../services/nightClubService.ts'
import { call, routerApp, withServer } from '../testing/helpers.ts'
import { nightClubRouter } from './nightClub.ts'

test('sans pont Hue, 503', async () => {
  await withServer(routerApp(nightClubRouter(null)), async (url) => {
    for (const method of ['GET', 'PUT']) {
      const reply = await call(`${url}/nightclub`, method, method === 'PUT' ? { enabled: true } : undefined)
      assert.deepEqual([reply.status, reply.body], [503, { error: 'not configured' }])
    }
  })
})

test('lire et changer le mode ; corps refusé = 400 ; pont muet = 503 sans le détail', async () => {
  const state = { enabled: false, fail: false }
  const nightClub: NightClub = {
    get: async () => {
      if (state.fail) throw new Error('secret')
      return { enabled: state.enabled }
    },
    setEnabled: async (enabled) => {
      if (state.fail) throw new Error('secret')
      state.enabled = enabled
      return { enabled }
    },
  }
  await withServer(routerApp(nightClubRouter(nightClub)), async (url) => {
    assert.deepEqual((await call(`${url}/nightclub`)).body, { enabled: false })
    assert.deepEqual((await call(`${url}/nightclub`, 'PUT', { enabled: true })).body, { enabled: true })
    assert.deepEqual((await call(`${url}/nightclub`)).body, { enabled: true })
    for (const body of [{ enabled: 'oui' }, undefined]) assert.equal((await call(`${url}/nightclub`, 'PUT', body)).status, 400)
    state.fail = true
    for (const method of ['GET', 'PUT']) {
      const reply = await call(`${url}/nightclub`, method, method === 'PUT' ? { enabled: false } : undefined)
      assert.deepEqual([reply.status, reply.body], [503, { error: 'night club indisponible' }])
    }
  })
})
