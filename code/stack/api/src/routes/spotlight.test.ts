import assert from 'node:assert/strict'
import { test } from 'node:test'
import { UnknownSpotlightCamera, type SpotlightService } from '../services/spotlightService.ts'
import { call, routerApp, withServer } from '../testing/helpers.ts'
import { spotlightRouter } from './spotlight.ts'

const setup = () => {
  const sets: boolean[] = []
  const fail = { error: null as Error | null }
  const spotlight: SpotlightService = {
    list: async () => [{ camera: 'pommier', on: false }],
    set: async (name, on) => {
      if (fail.error) throw fail.error
      if (name !== 'pommier') throw new UnknownSpotlightCamera(name)
      sets.push(on)
      return { camera: name, on }
    },
  }
  return { spotlight, sets, fail }
}

test('sans caméra à projecteur : liste vide, 404 à la commande', async () => {
  await withServer(routerApp(spotlightRouter(null)), async (url) => {
    assert.deepEqual((await call(`${url}/spotlights`)).body, [])
    assert.equal((await call(`${url}/spotlights/pommier`, 'PUT', { on: true })).status, 404)
  })
})

test('lire et commander les projecteurs', async () => {
  const { spotlight, sets } = setup()
  await withServer(routerApp(spotlightRouter(spotlight)), async (url) => {
    assert.deepEqual((await call(`${url}/spotlights`)).body, [{ camera: 'pommier', on: false }])
    const written = await call(`${url}/spotlights/pommier`, 'PUT', { on: true })
    assert.equal(written.status, 200)
    assert.deepEqual(written.body, { camera: 'pommier', on: true })
    assert.deepEqual(sets, [true])
  })
})

test('un corps faux : 400', async () => {
  const { spotlight, sets } = setup()
  await withServer(routerApp(spotlightRouter(spotlight)), async (url) => {
    assert.equal((await call(`${url}/spotlights/pommier`, 'PUT')).status, 400)
    for (const body of [{}, { on: 'true' }, { on: 1 }, { on: null }]) {
      assert.equal((await call(`${url}/spotlights/pommier`, 'PUT', body)).status, 400, JSON.stringify(body))
    }
    assert.deepEqual(sets, [])
  })
})

test('une caméra sans projecteur : 404 ; une caméra muette : 502, sans le détail de l’erreur', async () => {
  const { spotlight, fail } = setup()
  await withServer(routerApp(spotlightRouter(spotlight)), async (url) => {
    assert.equal((await call(`${url}/spotlights/portail`, 'PUT', { on: true })).status, 404)
    fail.error = new Error('http://10.0.0.7/?password=secret')
    const written = await call(`${url}/spotlights/pommier`, 'PUT', { on: true })
    assert.equal(written.status, 502)
    assert.deepEqual(written.body, { error: 'camera unreachable' })
  })
})
