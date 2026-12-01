import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { createRecapStore, isRecapKind, isRecapRating, MAX_FEEDBACK, MAX_RECAP_FOCUS, MAX_RECAP_POINT, MAX_RECAP_POINTS, MAX_RECAP_SUMMARY, MAX_RECAP_TITLE, MAX_RECAPS } from './recapStore.ts'

const ids = () => {
  let count = 0
  return () => `r${++count}`
}

const NIGHT = { kind: 'night' as const, from: 100, to: 200, title: ' Nuit calme ', summary: ' Peu de passages. ', points: ['  🦊 Un renard  ', { text: 'Un chat', more: true }, { text: 'Le vent' }, '   '] }

test('sortes et notes reconnues', () => {
  assert.equal(isRecapKind('night'), true)
  assert.equal(isRecapKind('week'), false)
  assert.equal(isRecapRating('boring'), true)
  assert.equal(isRecapRating('weird'), false)
})

test('écrire un récap, noter ses points, les retrouver pour Claude', () => {
  const doc = memoryDoc()
  const store = createRecapStore(doc, () => 1000, ids())
  assert.deepEqual(store.all(), [])
  assert.equal(store.focus(), '')
  assert.deepEqual(store.feedback(), [])
  const recap = store.add({ ...NIGHT, focus: '  les renards  ' })
  assert.deepEqual(recap, {
    id: 'r1',
    kind: 'night',
    from: 100,
    to: 200,
    at: 1000,
    title: 'Nuit calme',
    summary: 'Peu de passages.',
    points: [
      { id: 'r2', text: '🦊 Un renard', rating: null, more: false },
      { id: 'r3', text: 'Un chat', rating: null, more: true },
      { id: 'r4', text: 'Le vent', rating: null, more: false },
    ],
  })
  assert.equal(store.focus(), 'les renards')
  assert.equal(store.rate('r1', 'r2', 'interesting'), true)
  assert.equal(store.rate('r1', 'r3', 'boring'), true)
  assert.equal(store.rate('r1', 'absent', 'boring'), false)
  assert.equal(store.rate('absent', 'r2', 'boring'), false)
  assert.equal(store.focus(), 'les renards')
  assert.deepEqual(store.feedback(), [
    { at: 200, kind: 'night', text: '🦊 Un renard', rating: 'interesting', more: false },
    { at: 200, kind: 'night', text: 'Un chat', rating: 'boring', more: true },
  ])
  assert.equal(store.rate('r1', 'r3', null), true)
  assert.equal(store.feedback().length, 1)
})

test('un récap de même période remplace l’ancien et garde les notes des textes identiques', () => {
  let now = 1000
  const store = createRecapStore(memoryDoc(), () => now, ids())
  store.add(NIGHT)
  store.rate('r1', 'r2', 'interesting')
  store.add({ kind: 'day', from: 200, to: 300, title: 'Journée', summary: '', points: [] })
  now = 2000
  const again = store.add({ ...NIGHT, points: ['🦊 Un renard', 'Nouveau'] })
  assert.deepEqual(again.points.map((point) => point.rating), ['interesting', null])
  assert.deepEqual(store.all().map((recap) => [recap.kind, recap.at]), [['day', 1000], ['night', 2000]])
  // même fin de période : le plus récent d'abord
  store.add({ kind: 'day', from: 150, to: 300, title: 'Autre', summary: '', points: [] })
  assert.deepEqual(store.all().map((recap) => recap.title), ['Autre', 'Journée', 'Nuit calme'])
})

test('les textes trop longs sont coupés, les plus anciens récaps et notes oubliés', () => {
  const store = createRecapStore(memoryDoc(), () => 1, ids())
  const recap = store.add({
    kind: 'day',
    from: 0,
    to: 1,
    title: 't'.repeat(MAX_RECAP_TITLE + 5),
    summary: 's'.repeat(MAX_RECAP_SUMMARY + 5),
    points: Array.from({ length: MAX_RECAP_POINTS + 5 }, (_, index) => `${index} ${'p'.repeat(MAX_RECAP_POINT)}`),
    focus: 'f'.repeat(MAX_RECAP_FOCUS + 5),
  })
  assert.equal(recap.title.length, MAX_RECAP_TITLE)
  assert.equal(recap.summary.length, MAX_RECAP_SUMMARY)
  assert.equal(recap.points.length, MAX_RECAP_POINTS)
  assert.equal(recap.points[0].text.length, MAX_RECAP_POINT)
  assert.equal(store.focus().length, MAX_RECAP_FOCUS)
  for (const point of recap.points) store.rate(recap.id, point.id, 'boring')
  assert.equal(store.feedback().length, MAX_FEEDBACK)
  for (let index = 2; index < MAX_RECAPS + 5; index++) store.add({ kind: 'day', from: index, to: index + 1, title: '', summary: '', points: [] })
  assert.equal(store.all().length, MAX_RECAPS)
  assert.equal(store.all().at(-1)?.from, 5)
})

test('les anciennes notes sont relues ; les entrées invalides sont écartées', () => {
  const point = (id: string, rating: unknown, more?: unknown) => ({ id, text: id, rating, more })
  const good = { id: 'a', kind: 'night', from: 1, to: 2, at: 3, title: 't', summary: 's' }
  const recaps = [
    { ...good, points: [point('e', 'exceptional', true), point('w', 'weird'), point('b', 'boring'), point('n', 'normal'), point('i', 'interesting', 'oui'), null, 'x', { id: 3, text: 't' }, { id: 'z', text: 3 }] },
    null,
    'texte',
    { ...good, id: 3, points: [] },
    { ...good, kind: 'week', points: [] },
    { ...good, from: 'x', points: [] },
    { ...good, to: 'x', points: [] },
    { ...good, at: 'x', points: [] },
    { ...good, title: 3, points: [] },
    { ...good, summary: 3, points: [] },
    { ...good, points: 'non' },
  ]
  const store = createRecapStore(memoryDoc(JSON.stringify({ recaps, focus: 3 })))
  assert.deepEqual(store.all(), [
    {
      ...good,
      kind: 'night',
      points: [
        { id: 'e', text: 'e', rating: 'interesting', more: true },
        { id: 'w', text: 'w', rating: 'interesting', more: false },
        { id: 'b', text: 'b', rating: 'boring', more: false },
        { id: 'n', text: 'n', rating: null, more: false },
        { id: 'i', text: 'i', rating: 'interesting', more: false },
      ],
    },
  ])
  assert.equal(store.focus(), '')
})

test('l’horloge et les identifiants par défaut', () => {
  const recap = createRecapStore(memoryDoc()).add({ ...NIGHT, points: [] })
  assert.ok(Math.abs(recap.at - Date.now() / 1000) < 5)
  assert.match(recap.id, /^[\w-]{36}$/)
})

test('un document illisible n’est jamais écrasé', () => {
  for (const text of ['pas du json', '{"recaps": null}', '{}']) {
    const doc = memoryDoc(text)
    const store = createRecapStore(doc)
    assert.deepEqual(store.all(), [])
    assert.equal(store.focus(), '')
    assert.deepEqual(store.feedback(), [])
    assert.throws(() => store.add(NIGHT), /illisibles/)
    assert.throws(() => store.rate('a', 'b', null), /illisibles/)
    assert.equal(doc.text(), text)
  }
  const store = createRecapStore(memoryDoc(null, 'EISDIR'))
  assert.deepEqual(store.all(), [])
  assert.throws(() => store.add(NIGHT), /illisibles/)
})
