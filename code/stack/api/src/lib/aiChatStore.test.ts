import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { createAiChatStore, MAX_AI_ANSWER, MAX_AI_MESSAGES, MAX_AI_QUESTION, MAX_AI_SESSION } from './aiChatStore.ts'

const ids = () => {
  let count = 0
  return () => `m${++count}`
}

test('une question, le service la prend, la réponse garde la session', () => {
  let now = 10
  const doc = memoryDoc()
  const chat = createAiChatStore(doc, () => now, ids())
  assert.deepEqual(chat.messages(), [])
  assert.equal(chat.next(), null)
  assert.deepEqual(chat.ask('Combien de clips ?'), { id: 'm1', role: 'user', text: 'Combien de clips ?', at: 10, status: 'pending' })
  assert.equal(chat.ask('une autre'), null)
  assert.deepEqual(chat.next(), { id: 'm1', text: 'Combien de clips ?', session: null, status: 'pending' })
  assert.equal(chat.start('autre'), false)
  assert.equal(chat.start('m1'), true)
  assert.equal(chat.next()?.status, 'working')
  assert.equal(chat.answer('autre', 'non', null, false), false)
  now = 20
  assert.equal(chat.answer('m1', '12 clips.', 's'.repeat(MAX_AI_SESSION + 5), false), true)
  assert.equal(chat.next(), null)
  assert.equal(chat.start('m1'), false)
  assert.deepEqual(chat.messages(), [
    { id: 'm1', role: 'user', text: 'Combien de clips ?', at: 10, status: 'done' },
    { id: 'm2', role: 'assistant', text: '12 clips.', at: 20, status: 'done' },
  ])
  // la session est reprise par la question suivante
  chat.ask('Et hier ?')
  assert.equal(chat.next()?.session, 's'.repeat(MAX_AI_SESSION))
  // une erreur sans session garde l'ancienne
  assert.equal(chat.answer('m3', 'échec', null, true), true)
  assert.deepEqual(chat.messages().slice(-2).map((message) => message.status), ['error', 'error'])
  chat.ask('encore')
  assert.equal(chat.next()?.session, 's'.repeat(MAX_AI_SESSION))
})

test('une alerte de la maison : un message de Claude, coupé, qui garde la session', () => {
  const chat = createAiChatStore(memoryDoc(), () => 5, ids())
  chat.ask('q')
  chat.answer('m1', 'r', 'sess', false)
  assert.equal(chat.notify('a'.repeat(MAX_AI_ANSWER + 10)).text.length, MAX_AI_ANSWER)
  chat.ask('q2')
  // même pendant une question
  assert.deepEqual(chat.notify('alerte'), { id: 'm5', role: 'assistant', text: 'alerte', at: 5, status: 'done' })
  assert.deepEqual(chat.messages().map((message) => message.role), ['user', 'assistant', 'assistant', 'user', 'assistant'])
  assert.deepEqual(chat.next(), { id: 'm4', text: 'q2', session: 'sess', status: 'pending' })
})

test('annuler la question en cours', () => {
  const chat = createAiChatStore(memoryDoc(), () => 5, ids())
  assert.equal(chat.cancel(), false)
  chat.ask('q')
  chat.start('m1')
  assert.equal(chat.cancel(), true)
  assert.deepEqual(chat.messages(), [
    { id: 'm1', role: 'user', text: 'q', at: 5, status: 'error' },
    { id: 'm2', role: 'assistant', text: 'Question annulée.', at: 5, status: 'error' },
  ])
  assert.equal(chat.answer('m1', 'trop tard', null, false), false)
})

test('les textes trop longs sont coupés, les messages les plus anciens oubliés', () => {
  const messages = Array.from({ length: MAX_AI_MESSAGES }, (_, index) => ({ id: `o${index}`, role: 'reset', text: '', at: index }))
  const doc = memoryDoc(JSON.stringify({ session: null, messages }))
  const chat = createAiChatStore(doc, () => 5, ids())
  assert.equal(chat.ask('q'.repeat(MAX_AI_QUESTION + 10))?.text.length, MAX_AI_QUESTION)
  chat.answer('m1', 'r'.repeat(MAX_AI_ANSWER + 10), null, false)
  const kept = chat.messages()
  assert.equal(kept.length, MAX_AI_MESSAGES)
  assert.equal(kept[0].id, 'o2')
  assert.equal(kept.at(-1)?.text.length, MAX_AI_ANSWER)
})

test('l’horloge et les identifiants par défaut', () => {
  const message = createAiChatStore(memoryDoc()).ask('q')
  assert.ok(message)
  assert.equal(Number.isInteger(message.at), true)
  assert.ok(Math.abs(message.at - Date.now() / 1000) < 5)
  assert.match(message.id, /^[\w-]{36}$/)
})

test('un document illisible n’est jamais écrasé ; les messages invalides sont écartés', () => {
  for (const text of ['pas du json', '{"messages": null}', '{}']) {
    const doc = memoryDoc(text)
    const chat = createAiChatStore(doc)
    assert.deepEqual(chat.messages(), [])
    assert.equal(chat.next(), null)
    assert.throws(() => chat.ask('q'), /illisible/)
    assert.throws(() => chat.notify('alerte'), /illisible/)
    assert.throws(() => chat.start('m1'), /illisible/)
    assert.throws(() => chat.answer('m1', 'r', null, false), /illisible/)
    assert.throws(() => chat.cancel(), /illisible/)
    assert.equal(doc.text(), text)
  }
  const good = { id: 'a', role: 'user', text: 't', at: 1 }
  const messages = [{ ...good, status: 'bizarre' }, null, 'texte', { ...good, id: 3 }, { ...good, role: 'robot' }, { ...good, text: 3 }, { ...good, at: 'x' }]
  const chat = createAiChatStore(memoryDoc(JSON.stringify({ session: 3, messages })))
  assert.deepEqual(chat.messages(), [good])
  assert.equal(chat.next(), null)
})

test('une erreur de lecture rend la conversation illisible', () => {
  const chat = createAiChatStore(memoryDoc(null, 'EISDIR'))
  assert.deepEqual(chat.messages(), [])
  assert.throws(() => chat.ask('q'), /illisible/)
})

test('« vu » : commun à tous les appareils, ne recule jamais, gardé avec les messages', () => {
  let now = 10
  const doc = memoryDoc()
  const chat = createAiChatStore(doc, () => now, ids())
  assert.equal(chat.seenAt(), 0)
  assert.equal(chat.markSeen(), 10)
  now = 5
  assert.equal(chat.markSeen(), 10)
  now = 20
  chat.ask('une question')
  assert.equal(chat.seenAt(), 10)
  assert.equal(chat.markSeen(), 20)
  assert.equal(createAiChatStore(doc, () => 0, ids()).seenAt(), 20)
  doc.write('pas du JSON')
  assert.equal(chat.seenAt(), 0)
  assert.throws(() => chat.markSeen(), /illisible/)
})
