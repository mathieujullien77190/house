import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTelegramSender, plainText } from './telegram.ts'

test('le texte simple : sans gras ni liens internes à la WebApp', () => {
  assert.equal(plainText('🚨 **Alerte** · [voir le clip](house:clip/1) '), '🚨 Alerte ·')
  assert.equal(plainText('[doc](https://exemple.fr)'), '[doc](https://exemple.fr)')
})

const sender = (answer: () => Promise<Response>) => {
  const calls: { url: string; init: RequestInit }[] = []
  const logs: string[] = []
  const send = createTelegramSender(
    { token: 'jeton-secret', chatId: '42' },
    (message) => logs.push(message),
    (async (url: string, init: RequestInit) => {
      calls.push({ url, init })
      return answer()
    }) as typeof fetch,
  )
  return { send, calls, logs }
}

test('envoie le message au bot, avec un délai maximal', async () => {
  const { send, calls, logs } = sender(async () => new Response('{}'))
  await send('**Départ**')
  assert.equal(calls[0].url, 'https://api.telegram.org/botjeton-secret/sendMessage')
  assert.equal(calls[0].init.method, 'POST')
  assert.deepEqual(JSON.parse(calls[0].init.body as string), { chat_id: '42', text: 'Départ' })
  assert.ok(calls[0].init.signal instanceof AbortSignal)
  assert.deepEqual(logs, [])
})

test('un refus ou une panne : noté sans le jeton, jamais d’erreur', async () => {
  const refused = sender(async () => new Response('non', { status: 401 }))
  await refused.send('x')
  assert.deepEqual(refused.logs, ['telegram : envoi refusé (401)'])
  const down = sender(async () => {
    throw new Error('https://api.telegram.org/botjeton-secret/sendMessage injoignable')
  })
  await down.send('x')
  assert.deepEqual(down.logs, ['telegram : envoi impossible'])
})
