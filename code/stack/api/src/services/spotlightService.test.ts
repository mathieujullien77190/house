import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ReolinkCamera } from '../lib/reolinkClient.ts'
import { createSpotlightService, UnknownSpotlightCamera } from './spotlightService.ts'

const CAMERAS = [
  { camera: 'pommier', host: '10.0.0.7', user: 'admin', password: 'p7' },
  { camera: 'potager', host: '10.0.0.5', user: 'admin', password: 'p5' },
]

const setup = () => {
  const sets: [string, boolean][] = []
  const service = createSpotlightService({
    cameras: CAMERAS,
    client: {
      getSpotlight: async (camera: ReolinkCamera) => {
        if (camera.host === '10.0.0.5') throw new Error('muette')
        return true
      },
      setSpotlight: async (camera: ReolinkCamera, on: boolean) => {
        sets.push([camera.host, on])
      },
    },
  })
  return { service, sets }
}

test('la liste, dans l’ordre configuré : une caméra muette rend null sans faire échouer les autres', async () => {
  const { service } = setup()
  assert.deepEqual(await service.list(), [
    { camera: 'pommier', on: true },
    { camera: 'potager', on: null },
  ])
})

test('allumer et éteindre la caméra nommée ; une caméra sans projecteur est refusée', async () => {
  const { service, sets } = setup()
  assert.deepEqual(await service.set('potager', true), { camera: 'potager', on: true })
  assert.deepEqual(await service.set('pommier', false), { camera: 'pommier', on: false })
  await assert.rejects(service.set('portail', true), UnknownSpotlightCamera)
  assert.deepEqual(sets, [
    ['10.0.0.5', true],
    ['10.0.0.7', false],
  ])
})
