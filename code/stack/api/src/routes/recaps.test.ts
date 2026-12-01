import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { Router } from 'express'
import { createRecapStore, MAX_RECAP_POINTS } from '../lib/recapStore.ts'
import { call, memoryDoc, routerApp, withServer } from '../testing/helpers.ts'
import { recapsRouter } from './recaps.ts'

/** Comme `claudeKey` : l'en-tête `x-claude` marque une requête du service du mini PC. */
const claudeMark = () => {
  const router = Router()
  router.use((req, res, next) => {
    res.locals.claude = req.header('x-claude') === '1'
    next()
  })
  return router
}

const CLAUDE = { 'x-claude': '1' }

const ids = () => {
  let count = 0
  return () => `r${++count}`
}

const RECAP = { kind: 'night', from: 100, to: 200, title: 'Nuit calme', summary: 'Peu de passages.', points: ['🦊 Un renard', { text: 'Le vent', more: true }] }

test('récaps : Claude en écrit un, l’utilisateur note ses points, Claude relit les notes', async () => {
  const store = createRecapStore(memoryDoc(), () => 1000, ids())
  await withServer(routerApp(claudeMark(), recapsRouter(store)), async (url) => {
    assert.deepEqual((await call(`${url}/recaps`)).body, { recaps: [] })
    const added = await call(`${url}/recaps`, 'POST', { ...RECAP, focus: 'les renards' }, CLAUDE)
    assert.equal((added.body as { id: string }).id, 'r1')
    assert.equal((await call(`${url}/recaps`, 'POST', RECAP, CLAUDE)).status, 200)
    assert.equal(store.focus(), 'les renards')
    const [recap] = ((await call(`${url}/recaps`)).body as { recaps: { id: string; points: { id: string }[] }[] }).recaps
    const point = recap.points[0].id
    assert.deepEqual((await call(`${url}/recaps/${recap.id}/points/${point}`, 'PUT', { rating: 'interesting' })).body, { id: recap.id, point, rating: 'interesting' })
    assert.deepEqual((await call(`${url}/recaps/feedback`, 'GET', undefined, CLAUDE)).body, { points: [{ at: 200, kind: 'night', text: '🦊 Un renard', rating: 'interesting', more: false }], focus: 'les renards' })
    assert.equal((await call(`${url}/recaps/${recap.id}/points/${point}`, 'PUT', { rating: null })).status, 200)
    assert.equal((await call(`${url}/recaps/${recap.id}/points/absent`, 'PUT', { rating: null })).status, 404)
  })
})

test('récaps : la clé de Claude ne lit pas la liste et ne note pas', async () => {
  await withServer(routerApp(claudeMark(), recapsRouter(createRecapStore(memoryDoc()))), async (url) => {
    assert.equal((await call(`${url}/recaps`, 'GET', undefined, CLAUDE)).status, 403)
    assert.equal((await call(`${url}/recaps/a/points/b`, 'PUT', { rating: null }, CLAUDE)).status, 403)
  })
})

test('récaps : corps et identifiants invalides donnent 400', async () => {
  await withServer(routerApp(claudeMark(), recapsRouter(createRecapStore(memoryDoc()))), async (url) => {
    const bad = [
      { ...RECAP, kind: 'week' },
      { ...RECAP, from: 'x' },
      { ...RECAP, to: 'x' },
      { ...RECAP, from: 300 },
      { ...RECAP, title: 3 },
      { ...RECAP, summary: 3 },
      { ...RECAP, points: 'non' },
      { ...RECAP, points: Array.from({ length: MAX_RECAP_POINTS + 1 }, () => 'p') },
      { ...RECAP, points: [3] },
      { ...RECAP, points: [null] },
      { ...RECAP, points: [{ text: 3 }] },
      { ...RECAP, focus: 3 },
    ]
    for (const body of bad) assert.equal((await call(`${url}/recaps`, 'POST', body, CLAUDE)).status, 400)
    assert.equal((await call(`${url}/recaps`, 'POST', undefined, CLAUDE)).status, 400)
    assert.equal((await call(`${url}/recaps/a.b/points/p`, 'PUT', { rating: null })).status, 400)
    assert.equal((await call(`${url}/recaps/a/points/p.q`, 'PUT', { rating: null })).status, 400)
    assert.equal((await call(`${url}/recaps/a/points/p`, 'PUT', { rating: 'weird' })).status, 400)
    assert.equal((await call(`${url}/recaps/a/points/p`, 'PUT')).status, 400)
  })
})

test('récaps : sans document configuré, 503 ; illisible, 500', async () => {
  await withServer(routerApp(recapsRouter(null)), async (url) => {
    assert.equal((await call(`${url}/recaps`)).status, 503)
  })
  const log = mock.method(console, 'error', () => undefined)
  try {
    const doc = memoryDoc('pas du json')
    await withServer(routerApp(recapsRouter(createRecapStore(doc))), async (url) => {
      assert.equal((await call(`${url}/recaps`, 'POST', RECAP)).status, 500)
      assert.equal((await call(`${url}/recaps/a/points/b`, 'PUT', { rating: null })).status, 500)
    })
    assert.equal(doc.text(), 'pas du json')
  } finally {
    log.mock.restore()
  }
})

