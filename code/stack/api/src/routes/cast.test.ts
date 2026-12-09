import assert from 'node:assert/strict'
import { test } from 'node:test'
import { UnknownCastCamera, type CastService } from '../services/castService.ts'
import { call, routerApp, withServer } from '../testing/helpers.ts'
import { castRouter } from './cast.ts'

test('sans télé configurée : 503 partout', async () => {
  await withServer(routerApp(castRouter(null)), async (url) => {
    for (const [method, path] of [['GET', '/cast'], ['POST', '/cast/a'], ['DELETE', '/cast']]) {
      const reply = await call(`${url}${path}`, method)
      assert.deepEqual([reply.status, reply.body], [503, { error: 'cast not configured' }], path)
    }
  })
})

test('état, diffusion, arrêt ; caméra inconnue 404, télé muette 502 sans détail', async () => {
  const cast: CastService = {
    status: () => ({ camera: null }),
    start: async (camera) => {
      if (camera === 'absente') throw new UnknownCastCamera(camera)
      if (camera === 'muette') throw new Error('http://secret')
      return { camera }
    },
    stop: async () => ({ camera: null }),
    open: () => null,
  }
  await withServer(routerApp(castRouter(cast)), async (url) => {
    assert.deepEqual((await call(`${url}/cast`)).body, { camera: null })
    assert.deepEqual((await call(`${url}/cast/a`, 'POST')).body, { camera: 'a' })
    assert.equal((await call(`${url}/cast/absente`, 'POST')).status, 404)
    const mute = await call(`${url}/cast/muette`, 'POST')
    assert.deepEqual([mute.status, mute.body], [502, { error: 'tv unreachable' }])
    assert.deepEqual((await call(`${url}/cast`, 'DELETE')).body, { camera: null })
  })
})
