import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { createCablesStore, type CablesStore } from '../lib/cablesStore.ts'
import { call, memoryDoc, routerApp, withServer } from '../testing/helpers.ts'
import { cablesRouter } from './cables.ts'

const LIST = [{ id: 'c1', points: [[0, 0, 0], [0, 0.5, 0]] }]

test('câbles : lire, remplacer', async () => {
  await withServer(routerApp(cablesRouter(createCablesStore(memoryDoc()))), async (url) => {
    assert.deepEqual((await call(`${url}/cables`)).body, { cables: [] })
    assert.deepEqual((await call(`${url}/cables`, 'PUT', { cables: LIST })).body, { cables: LIST })
    assert.deepEqual((await call(`${url}/cables`)).body, { cables: LIST })
    assert.deepEqual((await call(`${url}/cables`, 'PUT', { cables: [] })).body, { cables: [] })
  })
})

test('câbles : un corps invalide donne 400', async () => {
  await withServer(routerApp(cablesRouter(createCablesStore(memoryDoc()))), async (url) => {
    for (const body of [{}, { cables: 'non' }, { cables: [{ id: 'a', points: [[0, 0, 0]] }] }]) assert.equal((await call(`${url}/cables`, 'PUT', body)).status, 400)
    assert.equal((await call(`${url}/cables`, 'PUT')).status, 400)
  })
})

test('câbles : une erreur d’écriture donne 500', async () => {
  const log = mock.method(console, 'error', () => undefined)
  try {
    const cables = {
      get: () => [],
      set: () => {
        throw new Error('disque plein')
      },
    } as unknown as CablesStore
    await withServer(routerApp(cablesRouter(cables)), async (url) => {
      assert.equal((await call(`${url}/cables`, 'PUT', { cables: [] })).status, 500)
    })
  } finally {
    log.mock.restore()
  }
})
