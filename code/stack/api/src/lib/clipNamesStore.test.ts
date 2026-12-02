import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { cleanName, createClipNamesStore, MAX_NAME_LENGTH } from './clipNamesStore.ts'

test('cleanName : espaces simples, sans contrôle, 60 caractères au plus', () => {
  assert.equal(cleanName('  chat   noir\net\tblanc '), 'chat noir et blanc')
  assert.equal(cleanName('a\u0000b'), 'a b')
  assert.equal(cleanName(''), '')
  assert.equal(cleanName('x'.repeat(100)).length, MAX_NAME_LENGTH)
  assert.equal(cleanName(`${'x'.repeat(59)} y`), 'x'.repeat(59))
})

test('poser, remplacer et retirer un nom', () => {
  const store = createClipNamesStore(memoryDoc())
  assert.deepEqual(store.all(), {})
  assert.equal(store.set('e1', ' corneille '), 'corneille')
  store.set('e2', 'hérisson')
  store.set('e1', 'chat noir')
  assert.deepEqual(store.all(), { e1: 'chat noir', e2: 'hérisson' })
  assert.equal(store.set('e1', null), '')
  assert.equal(store.set('e2', '  '), '')
  store.set('absent', null)
  assert.deepEqual(store.all(), {})
})

test('Claude propose un nom, remplace le sien mais jamais celui de l’utilisateur', () => {
  const store = createClipNamesStore(memoryDoc())
  assert.deepEqual(store.propose('e1', 'corneille'), { name: 'corneille', stored: true })
  assert.deepEqual(store.propose('e1', 'corneille'), { name: 'corneille', stored: false })
  assert.deepEqual(store.propose('e1', 'pie'), { name: 'pie', stored: true })
  store.set('e1', 'ma pie')
  assert.deepEqual(store.propose('e1', 'corneille'), { name: 'ma pie', stored: false })
  store.set('e2', 'chat')
  assert.deepEqual(store.propose('e2', 'chien'), { name: 'chat', stored: false })
  assert.deepEqual(store.all(), { e1: 'ma pie', e2: 'chat' })
  assert.throws(() => store.propose('e3', '  '), /vide/)
})

test('un identifiant invalide est refusé', () => {
  const store = createClipNamesStore(memoryDoc())
  assert.throws(() => store.set('a b', 'chat'), /identifiant/)
  assert.throws(() => store.propose('a b', 'chat'), /identifiant/)
  assert.deepEqual(store.all(), {})
})

test('un document illisible n’est jamais écrasé ; les entrées invalides sont écartées', () => {
  for (const text of ['pas du json', '{"names": []}', '{"names": 3}', '{}', '{"emojis": {"e1": "🦊"}}']) {
    const doc = memoryDoc(text)
    const store = createClipNamesStore(doc)
    assert.deepEqual(store.all(), {})
    assert.throws(() => store.set('e1', 'chat'), /illisibles/)
    assert.throws(() => store.propose('e1', 'chat'), /illisibles/)
    assert.equal(doc.text(), text)
  }
  const doc = memoryDoc(JSON.stringify({ names: { ok: { text: 'chat', by: 'claude' }, user: { text: 'pie' }, 'a b': { text: 'x' }, bad: { text: '  ' }, num: { text: 3 }, nul: null } }))
  assert.deepEqual(createClipNamesStore(doc).all(), { ok: 'chat', user: 'pie' })
})

test('une erreur de lecture rend un document illisible', () => {
  const store = createClipNamesStore(memoryDoc(null, 'EISDIR'))
  assert.deepEqual(store.all(), {})
  assert.throws(() => store.set('e1', 'chat'), /illisibles/)
})
