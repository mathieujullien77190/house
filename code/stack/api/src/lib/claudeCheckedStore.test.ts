import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { createClaudeCheckedStore, MAX_CHECKED, NO_CLAUDE_CHECKED } from './claudeCheckedStore.ts'

test('marquer des clips regardés ; déjà marqué : rien n’est réécrit', () => {
  const doc = memoryDoc()
  const store = createClaudeCheckedStore(doc)
  assert.deepEqual([...store.ids()], [])
  store.add('e1')
  store.add('e2')
  assert.deepEqual([...store.ids()], ['e1', 'e2'])
  const written = doc.text()
  store.add('e1')
  assert.equal(doc.text(), written)
})

test('les plus anciens sont oubliés au-delà de MAX_CHECKED', () => {
  const doc = memoryDoc(JSON.stringify({ ids: Array.from({ length: MAX_CHECKED }, (_, index) => `e${index}`) }))
  const store = createClaudeCheckedStore(doc)
  store.add('neuf')
  const ids = [...store.ids()]
  assert.equal(ids.length, MAX_CHECKED)
  assert.equal(ids.includes('e0'), false)
  assert.equal(ids.at(-1), 'neuf')
})

test('un identifiant invalide est refusé', () => {
  const store = createClaudeCheckedStore(memoryDoc())
  assert.throws(() => store.add('a b'), /identifiant/)
  assert.deepEqual([...store.ids()], [])
})

test('un document illisible n’est jamais écrasé ; les entrées invalides sont écartées', () => {
  for (const text of ['pas du json', '{"ids": {}}', '{}']) {
    const doc = memoryDoc(text)
    const store = createClaudeCheckedStore(doc)
    assert.deepEqual([...store.ids()], [])
    assert.throws(() => store.add('e1'), /illisibles/)
    assert.equal(doc.text(), text)
  }
  const doc = memoryDoc(JSON.stringify({ ids: ['ok', 'a b', 3] }))
  assert.deepEqual([...createClaudeCheckedStore(doc).ids()], ['ok'])
})

test('une erreur de lecture rend un document illisible', () => {
  const store = createClaudeCheckedStore(memoryDoc(null, 'EISDIR'))
  assert.deepEqual([...store.ids()], [])
  assert.throws(() => store.add('e1'), /illisibles/)
})

test('sans document : aucun clip regardé, rien n’est rangé', () => {
  assert.deepEqual([...NO_CLAUDE_CHECKED.ids()], [])
  assert.throws(() => NO_CLAUDE_CHECKED.add('e1'), /non configurés/)
})
