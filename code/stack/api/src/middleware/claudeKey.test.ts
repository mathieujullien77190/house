import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Router, type RequestHandler } from 'express'
import { call, routerApp, withServer } from '../testing/helpers.ts'
import { CLAUDE_KEY_HEADER, createClaudeKey, isClaudeAllowed } from './claudeKey.ts'

const KEY = 'la-cle-de-claude-assez-longue'

/** La garde de la WebApp simulée : laisse passer avec `x-house-key: ok`, 401 sinon. */
const webKey: RequestHandler = (req, res, next) => (req.header('x-house-key') === 'ok' ? next() : void res.status(401).json({ error: 'webapp' }))

const app = (claudeKey: string) => {
  const router = Router()
  router.use(createClaudeKey(claudeKey, webKey))
  router.all('/{*rest}', (_req, res) => void res.json({ claude: res.locals.claude === true }))
  return routerApp(router)
}

test('les routes permises à la clé de Claude', () => {
  assert.equal(isClaudeAllowed('GET', '/events'), true)
  assert.equal(isClaudeAllowed('GET', '/clips/e1'), true)
  assert.equal(isClaudeAllowed('GET', '/clips/e1/h264'), true)
  assert.equal(isClaudeAllowed('PUT', '/clips/e1/claude'), true)
  assert.equal(isClaudeAllowed('PUT', '/clips/e1/checked'), true)
  assert.equal(isClaudeAllowed('PUT', '/clips/e1/name'), true)
  assert.equal(isClaudeAllowed('PUT', '/clips/e1/emoji'), false)
  assert.equal(isClaudeAllowed('PUT', '/clips/e1/name'), true)
  assert.equal(isClaudeAllowed('PUT', '/clips/e1/emoji'), false)
  assert.equal(isClaudeAllowed('PUT', '/clips/e1/saved'), false)
  assert.equal(isClaudeAllowed('DELETE', '/events'), false)
  assert.equal(isClaudeAllowed('GET', '/ai/next'), true)
  assert.equal(isClaudeAllowed('PUT', '/ai/q1/start'), true)
  assert.equal(isClaudeAllowed('PUT', '/ai/q1/progress'), true)
  assert.equal(isClaudeAllowed('PUT', '/ai/q1/answer'), true)
  assert.equal(isClaudeAllowed('GET', '/ai'), false)
  assert.equal(isClaudeAllowed('POST', '/ai'), false)
  assert.equal(isClaudeAllowed('POST', '/ai/cancel'), false)
  assert.equal(isClaudeAllowed('PUT', '/ai/q1/other'), false)
  assert.equal(isClaudeAllowed('POST', '/recaps'), true)
  assert.equal(isClaudeAllowed('GET', '/recaps/feedback'), true)
  assert.equal(isClaudeAllowed('GET', '/recaps'), false)
  assert.equal(isClaudeAllowed('PUT', '/recaps/r1/points/p1'), false)
})

test('la bonne clé ouvre les routes permises, 403 ailleurs, 401 pour une mauvaise clé', async () => {
  await withServer(app(KEY), async (url) => {
    const claude = { [CLAUDE_KEY_HEADER]: KEY }
    assert.deepEqual((await call(`${url}/events`, 'GET', undefined, claude)).body, { claude: true })
    assert.deepEqual((await call(`${url}/clips/e1/claude`, 'PUT', { kind: 'animal' }, claude)).body, { claude: true })
    const denied = await call(`${url}/clips/e1/saved`, 'PUT', { saved: true }, claude)
    assert.deepEqual([denied.status, denied.body], [403, { error: 'not allowed for this key' }])
    for (const wrong of ['court', 'x'.repeat(KEY.length)]) {
      const reply = await call(`${url}/events`, 'GET', undefined, { [CLAUDE_KEY_HEADER]: wrong })
      assert.deepEqual([reply.status, reply.body], [401, { error: 'invalid key' }])
    }
    // sans l'en-tête : la garde de la WebApp
    assert.deepEqual((await call(`${url}/hue`, 'GET', undefined, { 'x-house-key': 'ok' })).body, { claude: false })
    assert.equal((await call(`${url}/events`)).status, 401)
  })
})

test('sans CLAUDE_KEY (ou trop courte), l’en-tête est ignoré', async () => {
  for (const key of ['', 'court']) {
    await withServer(app(key), async (url) => {
      const reply = await call(`${url}/events`, 'GET', undefined, { [CLAUDE_KEY_HEADER]: key || 'x' })
      assert.deepEqual([reply.status, reply.body], [401, { error: 'webapp' }])
    })
  }
})
