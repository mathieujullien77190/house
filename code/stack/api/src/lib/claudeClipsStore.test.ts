import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { createClaudeClipsStore, isClaudeDecision, isClaudeKind, KIND_IMPORTANCE, MAX_CLAUDE_CLIPS, MAX_CLAUDE_MODEL, MAX_CLAUDE_NOTE, mostImportant, NO_CLAUDE_CLIPS, type ClaudeClip, type ClaudeKind } from './claudeClipsStore.ts'

test('repérer un clip ; un ancien jugement est gardé au nouveau marquage', () => {
  let now = 10
  const store = createClaudeClipsStore(memoryDoc(), () => now)
  assert.deepEqual(store.all(), {})
  assert.deepEqual(store.mark('e1', 'animal', `  ${'x'.repeat(300)}  `, ` ${'m'.repeat(50)} `), { kind: 'animal', note: 'x'.repeat(MAX_CLAUDE_NOTE), model: 'm'.repeat(MAX_CLAUDE_MODEL), at: 10, decision: null })
  store.mark('e2', 'person', 'quelqu’un', 'sonnet')
  now = 20
  assert.equal(store.mark('e1', 'person', 'encore', 'haiku').decision, null)
  assert.equal(store.all().e1.at, 20)
})

test('un « animal » de l’ancien scan est rangé chat ou oiseau d’après sa note ; les autres catégories gardées', () => {
  const store = createClaudeClipsStore(memoryDoc(), () => 1)
  assert.equal(store.mark('e1', 'animal', ' chat roux ', 'm').kind, 'cat')
  assert.equal(store.mark('e2', 'animal', 'pie', 'm').kind, 'bird')
  assert.equal(store.mark('e3', 'animal', 'renard', 'm').kind, 'animal')
  assert.equal(store.mark('e4', 'other', 'drone', 'm').kind, 'other')
  assert.equal(store.mark('e5', 'person', 'homme', 'm').kind, 'person')
})

test('les anciens repérés « animal » sont relus chat ou oiseau, sans réécrire le document', () => {
  const old = { model: 'm', at: 1, decision: null }
  const text = JSON.stringify({ clips: { a: { ...old, kind: 'animal', note: 'chat noir' }, b: { ...old, kind: 'animal', note: 'merle' }, c: { ...old, kind: 'animal', note: 'hérisson' } } })
  const doc = memoryDoc(text)
  const all = createClaudeClipsStore(doc).all()
  assert.deepEqual([all.a.kind, all.b.kind, all.c.kind], ['cat', 'bird', 'animal'])
  assert.equal(doc.text(), text)
})

test('l’horloge par défaut donne des secondes', () => {
  const at = createClaudeClipsStore(memoryDoc()).mark('e1', 'animal', 'renard', 'sonnet').at
  assert.equal(Number.isInteger(at), true)
  assert.ok(Math.abs(at - Date.now() / 1000) < 5)
})

test('les plus anciens sont oubliés au-delà de MAX_CLAUDE_CLIPS', () => {
  const clips = Object.fromEntries(Array.from({ length: MAX_CLAUDE_CLIPS }, (_, index) => [`e${index}`, { kind: 'animal', note: '', model: 'm', at: index + 1, decision: 'drop' }]))
  const doc = memoryDoc(JSON.stringify({ clips }))
  const store = createClaudeClipsStore(doc, () => 1e9)
  store.mark('neuf', 'person', '', 'm')
  const all = store.all()
  assert.equal(Object.keys(all).length, MAX_CLAUDE_CLIPS)
  assert.equal('e0' in all, false)
  assert.equal('neuf' in all, true)
})

test('un identifiant invalide est refusé', () => {
  const store = createClaudeClipsStore(memoryDoc())
  assert.throws(() => store.mark('a b', 'animal', '', 'm'), /identifiant/)
})

test('un document illisible n’est jamais écrasé ; les entrées invalides sont écartées', () => {
  for (const text of ['pas du json', '{"clips": null}', '{}']) {
    const doc = memoryDoc(text)
    const store = createClaudeClipsStore(doc)
    assert.deepEqual(store.all(), {})
    assert.throws(() => store.mark('e1', 'animal', '', 'm'), /illisible/)
    assert.equal(doc.text(), text)
  }
  const good = { kind: 'animal', note: 'n', model: 'm', at: 1 }
  const doc = memoryDoc(JSON.stringify({ clips: { ok: { ...good, decision: 'peut-être' }, 'a b': good, nul: null, texte: 'x', chat: { ...good, kind: 'chat' }, sansNote: { ...good, note: 3 }, sansModele: { ...good, model: 3 }, sansDate: { ...good, at: 'x' } } }))
  assert.deepEqual(createClaudeClipsStore(doc).all(), { ok: { ...good, decision: null } })
})

test('une erreur de lecture rend un document illisible', () => {
  const store = createClaudeClipsStore(memoryDoc(null, 'EISDIR'))
  assert.deepEqual(store.all(), {})
  assert.throws(() => store.mark('e1', 'animal', '', 'm'), /illisible/)
})

test('les gardes de forme et l’absence de document', () => {
  assert.deepEqual(['person', 'bird', 'cat', 'animal', 'other', 'chat', 'none', 3].map(isClaudeKind), [true, true, true, true, true, false, false, false])
  assert.deepEqual([isClaudeDecision('keep'), isClaudeDecision('drop'), isClaudeDecision(null)], [true, true, false])
  assert.deepEqual(NO_CLAUDE_CLIPS.all(), {})
  assert.throws(() => NO_CLAUDE_CLIPS.mark('e1', 'animal', '', 'm'), /non configurés/)
})

test('mostImportant : humain, autre animal, oiseau, chat, autre, dans cet ordre, quel que soit l’ordre des clips', () => {
  const clip = (kind: ClaudeKind, model: string = kind): ClaudeClip => ({ kind, note: kind, model, at: 1, decision: null })
  const order: ClaudeKind[] = ['person', 'animal', 'bird', 'cat', 'other']
  assert.deepEqual([...KIND_IMPORTANCE], order)
  for (let high = 0; high < order.length; high += 1) {
    for (let low = high + 1; low < order.length; low += 1) {
      assert.equal(mostImportant([clip(order[high]), clip(order[low])])?.kind, order[high])
      assert.equal(mostImportant([clip(order[low]), clip(order[high])])?.kind, order[high])
    }
  }
  assert.equal(mostImportant([clip('cat', 'premier'), undefined, clip('cat', 'second')])?.model, 'premier', 'à égalité, le premier')
  assert.equal(mostImportant([undefined, undefined]), null)
  assert.equal(mostImportant([]), null)
})
