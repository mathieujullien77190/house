import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { createClaudeEmptyClips, MAX_EMPTY_CLIPS, NO_CLAUDE_EMPTY_CLIPS } from './claudeEmptyClips.ts'

test('un clip vide est rangé avec son heure et son modèle', () => {
  const doc = memoryDoc()
  const store = createClaudeEmptyClips(doc, () => 10)
  assert.deepEqual(store.ids(), [])
  assert.deepEqual(store.add('e1', ` ${'m'.repeat(50)} `), { at: 10, model: 'm'.repeat(40) })
  store.add('e2', 'sonnet')
  assert.deepEqual(store.ids().sort(), ['e1', 'e2'])
  assert.deepEqual(JSON.parse(doc.text() ?? '').clips.e2, { at: 10, model: 'sonnet' })
  assert.throws(() => store.add('a/b', 'sonnet'), /invalide/)
})

test('l’horloge par défaut donne des secondes', () => {
  const at = createClaudeEmptyClips(memoryDoc()).add('e1', 'sonnet').at
  assert.ok(Number.isInteger(at) && Math.abs(at - Date.now() / 1000) < 5)
})

test('les entrées mal formées sont ignorées ; au-delà de MAX_EMPTY_CLIPS, les plus anciennes sont oubliées', () => {
  const clips = Object.fromEntries(Array.from({ length: MAX_EMPTY_CLIPS }, (_, index) => [`e${index}`, { at: index + 1, model: 'm' }]))
  const doc = memoryDoc(JSON.stringify({ clips: { ...clips, 'pas bon': { at: 1 }, sansHeure: { model: 'm' }, nul: null, sansModele: { at: 3 } } }))
  const store = createClaudeEmptyClips(doc, () => 99999)
  assert.equal(store.ids().includes('sansModele'), true)
  assert.equal(store.ids().includes('nul'), false)
  store.add('neuf', 'sonnet')
  const kept = Object.keys(JSON.parse(doc.text() ?? '').clips)
  assert.equal(kept.length, MAX_EMPTY_CLIPS)
  assert.equal(kept.includes('neuf'), true)
  assert.equal(kept.includes('e0'), false)
})

test('un document illisible n’est jamais écrasé ; sans document configuré, rien n’est rangé', () => {
  for (const doc of [memoryDoc('{pas du json'), memoryDoc('{"clips": []}'), memoryDoc('{"clips": null}'), memoryDoc(null, 'EISDIR')]) {
    const store = createClaudeEmptyClips(doc)
    assert.deepEqual(store.ids(), [])
    assert.throws(() => store.add('e1', 'sonnet'), /illisible/)
  }
  assert.deepEqual(NO_CLAUDE_EMPTY_CLIPS.ids(), [])
  assert.throws(() => NO_CLAUDE_EMPTY_CLIPS.add('e1', 'sonnet'), /non configurés/)
})
