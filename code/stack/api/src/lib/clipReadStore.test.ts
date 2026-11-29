import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { createClipReadStore, MAX_READ } from './clipReadStore.ts'

test('marquer un clip lu puis non lu', () => {
  const doc = memoryDoc()
  const store = createClipReadStore(doc)
  assert.deepEqual([...store.ids()], [])
  store.set('e1', true)
  store.set('e2', true)
  assert.deepEqual([...store.ids()], ['e1', 'e2'])
  const written = doc.text()
  // déjà lu : rien n'est réécrit
  store.set('e1', true)
  assert.equal(doc.text(), written)
  store.set('e1', false)
  assert.deepEqual([...store.ids()], ['e2'])
  // déjà non lu : rien n'est réécrit
  const after = doc.text()
  store.set('absent', false)
  assert.equal(doc.text(), after)
})

test('les plus anciens sont oubliés au-delà de MAX_READ', () => {
  const doc = memoryDoc(JSON.stringify({ ids: Array.from({ length: MAX_READ }, (_, index) => `e${index}`) }))
  const store = createClipReadStore(doc)
  store.set('neuf', true)
  const ids = [...store.ids()]
  assert.equal(ids.length, MAX_READ)
  assert.equal(ids.includes('e0'), false)
  assert.equal(ids.at(-1), 'neuf')
})

test('un identifiant invalide est refusé', () => {
  const store = createClipReadStore(memoryDoc())
  assert.throws(() => store.set('a b', true), /identifiant/)
  assert.deepEqual([...store.ids()], [])
})

test('un document illisible n’est jamais écrasé ; les entrées invalides sont écartées', () => {
  for (const text of ['pas du json', '{"ids": {}}', '{}']) {
    const doc = memoryDoc(text)
    const store = createClipReadStore(doc)
    assert.deepEqual([...store.ids()], [])
    assert.throws(() => store.set('e1', true), /illisibles/)
    assert.equal(doc.text(), text)
  }
  const doc = memoryDoc(JSON.stringify({ ids: ['ok', 'a b', 3] }))
  assert.deepEqual([...createClipReadStore(doc).ids()], ['ok'])
})

test('une erreur de lecture rend un document illisible', () => {
  const store = createClipReadStore(memoryDoc(null, 'EISDIR'))
  assert.deepEqual([...store.ids()], [])
  assert.throws(() => store.set('e1', true), /illisibles/)
})
