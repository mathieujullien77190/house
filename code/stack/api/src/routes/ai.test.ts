import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { Router } from 'express'
import { createAiChatStore, MAX_AI_QUESTION, type AiChatStore } from '../lib/aiChatStore.ts'
import { createRecapStore } from '../lib/recapStore.ts'
import { call, memoryDoc, routerApp, withServer } from '../testing/helpers.ts'
import { AI_RECAPS, aiRouter, MAX_AI_STEP, MAX_AI_STEPS } from './ai.ts'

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
  return () => `m${++count}`
}

const app = (chat: AiChatStore | null, now = () => 50) => {
  const recaps = createRecapStore(memoryDoc(), () => 1, ids())
  for (let index = 0; index < AI_RECAPS + 2; index++) recaps.add({ kind: 'day', from: index, to: index + 1, title: `r${index}`, summary: '', points: [] })
  return routerApp(claudeMark(), aiRouter(chat, recaps, now))
}

test('ia : une question, le service la traite, ses étapes, sa réponse', async () => {
  const chat = createAiChatStore(memoryDoc(), () => 10, ids())
  await withServer(app(chat), async (url) => {
    const empty = await call(`${url}/ai`)
    assert.deepEqual((empty.body as { messages: unknown[] }).messages, [])
    assert.equal((empty.body as { recaps: unknown[] }).recaps.length, AI_RECAPS)
    assert.equal((empty.body as { progress: unknown }).progress, null)
    assert.equal((await call(`${url}/ai/next`, 'GET', undefined, CLAUDE)).status, 204)

    const asked = await call(`${url}/ai`, 'POST', { text: '  Combien de clips ?  ' })
    assert.deepEqual((asked.body as { messages: unknown[] }).messages, [{ id: 'm1', role: 'user', text: 'Combien de clips ?', at: 10, status: 'pending' }])
    assert.deepEqual((asked.body as { progress: unknown }).progress, { id: 'm1', startedAt: null, steps: [] })
    assert.equal((await call(`${url}/ai`, 'POST', { text: 'autre' })).status, 409)

    assert.deepEqual((await call(`${url}/ai/next`, 'GET', undefined, CLAUDE)).body, { id: 'm1', text: 'Combien de clips ?', session: null, status: 'pending' })
    assert.equal((await call(`${url}/ai/autre/start`, 'PUT', undefined, CLAUDE)).status, 409)
    assert.deepEqual((await call(`${url}/ai/m1/start`, 'PUT', undefined, CLAUDE)).body, { id: 'm1', status: 'working' })
    for (let index = 0; index < MAX_AI_STEPS + 2; index++) await call(`${url}/ai/m1/progress`, 'PUT', { step: `étape ${index} ${'x'.repeat(MAX_AI_STEP)}` }, CLAUDE)
    const progress = (await call(`${url}/ai`)).body as { progress: { id: string; startedAt: number; steps: string[] } }
    assert.equal(progress.progress.startedAt, 50)
    assert.equal(progress.progress.steps.length, MAX_AI_STEPS)
    assert.equal(progress.progress.steps[0].startsWith('étape 2 '), true)
    assert.equal(progress.progress.steps[0].length, MAX_AI_STEP)
    assert.equal((await call(`${url}/ai/autre/progress`, 'PUT', { step: 'x' }, CLAUDE)).status, 409)

    assert.deepEqual((await call(`${url}/ai/m1/answer`, 'PUT', { text: '12 clips.', session: 'sess' }, CLAUDE)).body, { id: 'm1', status: 'done' })
    assert.equal((await call(`${url}/ai/m1/answer`, 'PUT', { text: 'encore' }, CLAUDE)).status, 409)
    const done = (await call(`${url}/ai`)).body as { messages: { text: string }[]; progress: unknown }
    assert.deepEqual(done.messages.map((message) => message.text), ['Combien de clips ?', '12 clips.'])
    assert.equal(done.progress, null)

    // une réponse sans start ni étape, en erreur, sans session
    await call(`${url}/ai`, 'POST', { text: 'Et hier ?' })
    assert.equal(((await call(`${url}/ai/next`, 'GET', undefined, CLAUDE)).body as { id: string }).id, 'm3')
    assert.deepEqual((await call(`${url}/ai/m3/answer`, 'PUT', { text: 'échec', session: null, error: true }, CLAUDE)).body, { id: 'm3', status: 'error' })
    assert.equal(chat.next(), null)
    assert.equal(chat.messages().at(-1)?.status, 'error')

    // plus de nouvelle conversation : une seule conversation
    assert.equal((await call(`${url}/ai/reset`, 'POST')).status, 404)
  })
})

test('ia : des étapes sans start (API redémarrée) ouvrent le suivi', async () => {
  const chat = createAiChatStore(memoryDoc(), () => 10, ids())
  chat.ask('q')
  await withServer(app(chat), async (url) => {
    assert.deepEqual((await call(`${url}/ai/m1/progress`, 'PUT', { step: 'Lit la base' }, CLAUDE)).body, { id: 'm1', steps: 1 })
    assert.deepEqual(((await call(`${url}/ai`)).body as { progress: unknown }).progress, { id: 'm1', startedAt: 50, steps: ['Lit la base'] })
    // une réponse à une autre question que celle suivie laisse le suivi
    chat.cancel()
    chat.ask('q2')
    assert.equal((await call(`${url}/ai/m3/answer`, 'PUT', { text: 'r' }, CLAUDE)).status, 200)
  })
})

test('ia : annuler la question en cours', async () => {
  const chat = createAiChatStore(memoryDoc(), () => 10, ids())
  await withServer(app(chat), async (url) => {
    assert.equal((await call(`${url}/ai/cancel`, 'POST')).status, 409)
    await call(`${url}/ai`, 'POST', { text: 'q' })
    await call(`${url}/ai/m1/start`, 'PUT', undefined, CLAUDE)
    await call(`${url}/ai/m1/progress`, 'PUT', { step: 'x' }, CLAUDE)
    const cancelled = (await call(`${url}/ai/cancel`, 'POST')).body as { messages: { text: string }[]; progress: unknown }
    assert.equal(cancelled.messages.at(-1)?.text, 'Question annulée.')
    assert.equal(cancelled.progress, null)
    assert.equal((await call(`${url}/ai/m1/progress`, 'PUT', { step: 'y' }, CLAUDE)).status, 409)
    assert.equal((await call(`${url}/ai/m1/answer`, 'PUT', { text: 'r' }, CLAUDE)).status, 409)
  })
})

test('ia : la clé de Claude ne lit ni n’écrit la conversation de la WebApp', async () => {
  await withServer(app(createAiChatStore(memoryDoc())), async (url) => {
    for (const [method, path] of [['GET', '/ai'], ['POST', '/ai'], ['POST', '/ai/cancel']]) {
      const reply = await call(`${url}${path}`, method, method === 'POST' ? { text: 'q' } : undefined, CLAUDE)
      assert.deepEqual([reply.status, reply.body], [403, { error: 'not allowed for this key' }])
    }
  })
})

test('ia : corps et identifiants invalides donnent 400', async () => {
  await withServer(app(createAiChatStore(memoryDoc())), async (url) => {
    for (const body of [{}, { text: 3 }, { text: '   ' }, { text: 'x'.repeat(MAX_AI_QUESTION + 1) }]) assert.equal((await call(`${url}/ai`, 'POST', body)).status, 400)
    assert.equal((await call(`${url}/ai`, 'POST')).status, 400)
    assert.equal((await call(`${url}/ai/a.b/start`, 'PUT', undefined, CLAUDE)).status, 400)
    assert.equal((await call(`${url}/ai/a.b/progress`, 'PUT', { step: 'x' }, CLAUDE)).status, 400)
    assert.equal((await call(`${url}/ai/m1/progress`, 'PUT', { step: 3 }, CLAUDE)).status, 400)
    assert.equal((await call(`${url}/ai/m1/progress`, 'PUT', undefined, CLAUDE)).status, 400)
    for (const body of [{ text: 'r', session: 3 }, { text: 3 }]) assert.equal((await call(`${url}/ai/m1/answer`, 'PUT', body, CLAUDE)).status, 400)
    assert.equal((await call(`${url}/ai/a.b/answer`, 'PUT', { text: 'r' }, CLAUDE)).status, 400)
    assert.equal((await call(`${url}/ai/m1/answer`, 'PUT', undefined, CLAUDE)).status, 400)
  })
})

test('ia : sans conversation configurée, 503 ; sans récaps, une liste vide', async () => {
  await withServer(routerApp(aiRouter(null)), async (url) => {
    assert.equal((await call(`${url}/ai`)).status, 503)
    assert.equal((await call(`${url}/ai/next`)).status, 503)
  })
  await withServer(routerApp(aiRouter(createAiChatStore(memoryDoc(), () => 10, ids()))), async (url) => {
    assert.deepEqual((await call(`${url}/ai`)).body, { messages: [], seenAt: 0, recaps: [], progress: null })
    await call(`${url}/ai`, 'POST', { text: 'q' })
    // l'horloge par défaut
    await call(`${url}/ai/m1/start`, 'PUT')
    const started = ((await call(`${url}/ai`)).body as { progress: { startedAt: number } }).progress.startedAt
    assert.ok(Math.abs(started - Date.now() / 1000) < 5)
  })
})

test('ia : une conversation illisible donne 500', async () => {
  const log = mock.method(console, 'error', () => undefined)
  try {
    const failing = () => {
      throw new Error('disque')
    }
    const chat = { messages: failing, next: failing, ask: failing, start: failing, answer: failing, cancel: failing } as unknown as AiChatStore
    await withServer(app(chat), async (url) => {
      assert.equal((await call(`${url}/ai`)).status, 500)
      assert.equal((await call(`${url}/ai`, 'POST', { text: 'q' })).status, 500)
      assert.equal((await call(`${url}/ai/cancel`, 'POST')).status, 500)
      assert.equal((await call(`${url}/ai/seen`, 'PUT')).status, 500)
      assert.equal((await call(`${url}/ai/next`, 'GET', undefined, CLAUDE)).status, 500)
      assert.equal((await call(`${url}/ai/m1/start`, 'PUT', undefined, CLAUDE)).status, 500)
      assert.equal((await call(`${url}/ai/m1/answer`, 'PUT', { text: 'r' }, CLAUDE)).status, 500)
    })
  } finally {
    log.mock.restore()
  }
})

test('ia : « vu » avance pour tous les appareils, ne recule jamais, refusé à la clé de Claude', async () => {
  let now = 100
  const chat = createAiChatStore(memoryDoc(), () => now, ids())
  await withServer(app(chat, () => now), async (url) => {
    const put = () => call(`${url}/ai/seen`, 'PUT')
    assert.deepEqual((await put()).body, { seenAt: 100 })
    assert.equal(((await call(`${url}/ai`)).body as { seenAt: number }).seenAt, 100)
    now = 50
    assert.deepEqual((await put()).body, { seenAt: 100 })
    now = 200
    assert.deepEqual((await put()).body, { seenAt: 200 })
    assert.equal((await call(`${url}/ai/seen`, 'PUT', undefined, CLAUDE)).status, 403)
  })
})
