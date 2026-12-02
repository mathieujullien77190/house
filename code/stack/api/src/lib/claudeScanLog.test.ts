import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { createClaudeScanLog, isScanResult, MAX_SCAN_LOG, NO_CLAUDE_SCAN_LOG } from './claudeScanLog.ts'

test('une analyse est journalisée avec l’heure du serveur ; un seul passage par clip', () => {
  const doc = memoryDoc()
  const log = createClaudeScanLog(doc, () => 10)
  assert.deepEqual(log.all(), [])
  log.add('e1', { result: 'positive', kind: 'animal', note: ` un chat ${'x'.repeat(300)}`, model: ` ${'m'.repeat(50)} ` })
  log.add('e2', { result: 'negative', kind: 'person', note: 'ignoré', model: 'sonnet' })
  log.add('e3', { result: 'doubt', kind: null, note: '', model: 'sonnet' })
  const [first, second, third] = log.all()
  assert.equal(first.kind, 'cat')
  assert.equal(first.note.length, 200)
  assert.equal(first.model.length, 40)
  assert.equal(first.at, 10)
  assert.deepEqual(second, { id: 'e2', at: 10, result: 'negative', kind: null, note: 'ignoré', model: 'sonnet' })
  assert.equal(third.result, 'doubt')
  const written = doc.text()
  log.add('e1', { result: 'negative', kind: null, note: '', model: 'sonnet' })
  assert.equal(doc.text(), written)
  assert.throws(() => log.add('a b', { result: 'negative', kind: null, note: '', model: '' }), /invalide/)
})

test('les plus anciennes analyses sont oubliées au-delà de MAX_SCAN_LOG', () => {
  const entries = Array.from({ length: MAX_SCAN_LOG }, (_, index) => ({ id: `e${index}`, at: index, result: 'negative', kind: null, note: '', model: '' }))
  const log = createClaudeScanLog(memoryDoc(JSON.stringify({ entries })), () => 1)
  log.add('neuf', { result: 'negative', kind: null, note: '', model: '' })
  const all = log.all()
  assert.equal(all.length, MAX_SCAN_LOG)
  assert.equal(all[0].id, 'e1')
  assert.equal(all.at(-1)?.id, 'neuf')
})

test('un document illisible n’est jamais écrasé ; les entrées invalides sont écartées', () => {
  for (const text of ['pas du json', '{"entries": {}}', '{}']) {
    const doc = memoryDoc(text)
    const log = createClaudeScanLog(doc)
    assert.deepEqual(log.all(), [])
    assert.throws(() => log.add('e1', { result: 'negative', kind: null, note: '', model: '' }), /illisible/)
    assert.equal(doc.text(), text)
  }
  const doc = memoryDoc(JSON.stringify({ entries: [null, 3, { id: 'a b', at: 1, result: 'negative' }, { id: 'e1', at: 'x', result: 'negative' }, { id: 'e1', at: 1, result: 'autre' }, { id: 'e2', at: 2, result: 'positive', kind: 'bird', note: 'pie', model: 'sonnet' }, { id: 'e3', at: 3, result: 'doubt' }] }))
  assert.deepEqual(createClaudeScanLog(doc).all(), [
    { id: 'e2', at: 2, result: 'positive', kind: 'bird', note: 'pie', model: 'sonnet' },
    { id: 'e3', at: 3, result: 'doubt', kind: null, note: '', model: '' },
  ])
  assert.deepEqual(createClaudeScanLog(memoryDoc(null, 'EACCES')).all(), [])
  assert.throws(() => createClaudeScanLog(memoryDoc(null, 'EACCES')).add('e1', { result: 'negative', kind: null, note: '', model: '' }), /illisible/)
})

test('l’horloge par défaut donne des secondes ; sans document, rien n’est rangé', () => {
  const doc = memoryDoc()
  createClaudeScanLog(doc).add('e1', { result: 'negative', kind: null, note: '', model: '' })
  const at = JSON.parse(doc.text() ?? '').entries[0].at as number
  assert.ok(Number.isInteger(at) && Math.abs(at - Date.now() / 1000) < 5)
  assert.deepEqual(NO_CLAUDE_SCAN_LOG.all(), [])
  assert.throws(() => NO_CLAUDE_SCAN_LOG.add('e1', { result: 'negative', kind: null, note: '', model: '' }), /non configuré/)
  assert.equal(isScanResult('doubt'), true)
  assert.equal(isScanResult('autre'), false)
})
