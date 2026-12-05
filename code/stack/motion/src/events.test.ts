// Tests du magasin d'événements et du choix des segments : node --test (npm test).
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { createEventStore, eventId } from './events.ts'
import { segmentStart, selectSegments } from './segments.ts'

const store = () => createEventStore(`${mkdtempSync(`${tmpdir()}/events-`)}/events.json`)

test('un événement s’ouvre, se ferme puis reçoit son clip', () => {
  const events = store()
  const record = events.open('voliere-exterieur', 1000.5)
  assert.equal(record.id, eventId('voliere-exterieur', 1000.5))
  assert.deepEqual(events.list({ inProgress: true }).map((e) => e.id), [record.id])
  events.close(record.id, 1008)
  assert.equal(events.list({ inProgress: true }).length, 0)
  assert.deepEqual(events.withoutClip().map((e) => e.id), [record.id])
  events.markClip(record.id, 1000)
  assert.equal(events.withoutClip().length, 0)
  assert.equal(events.list({ hasClip: true, inProgress: false }).length, 1)
})

test('list trie du plus récent au plus ancien et filtre par after et before', () => {
  const events = store()
  for (const at of [100, 200, 300]) events.close(events.open('voliere-exterieur', at).id, at + 5)
  assert.deepEqual(events.list().map((e) => e.start_time), [300, 200, 100])
  assert.deepEqual(events.list({ after: 100, before: 300 }).map((e) => e.start_time), [200])
  assert.equal(events.list({ limit: 1 }).length, 1)
})

test('prune retire les événements trop vieux et le fichier garde le reste', () => {
  const file = `${mkdtempSync(`${tmpdir()}/events-`)}/events.json`
  const events = createEventStore(file)
  events.open('voliere-exterieur', 100)
  events.open('voliere-exterieur', 500)
  assert.equal(events.prune(300).length, 1)
  assert.deepEqual(createEventStore(file).list().map((e) => e.start_time), [500])
})

test('segmentStart lit l’heure dans le nom d’un segment', () => {
  assert.equal(segmentStart('1792953695.ts'), 1792953695)
  assert.equal(segmentStart('notes.txt'), null)
})

test('selectSegments garde ceux qui recouvrent la plage, avec une marge', () => {
  const starts = [100, 110, 120, 130, 140, 150]
  assert.deepEqual(selectSegments(starts, 125, 142, 10), [110, 120, 130, 140])
  assert.deepEqual(selectSegments(starts, 1000, 1010, 10), [])
})

test('closeOrphans ferme au démarrage les événements restés ouverts, et eux seuls', () => {
  const file = `${mkdtempSync(`${tmpdir()}/events-`)}/events.json`
  const first = createEventStore(file)
  const finished = first.open('voliere-exterieur', 1000)
  first.close(finished.id, 1010)
  const ghost = first.open('voliere-exterieur', 2000)
  // Un redémarrage : le détecteur est neuf, mais le fichier garde l'événement ouvert.
  const second = createEventStore(file)
  assert.equal(second.list({ inProgress: true }).length, 1)
  assert.deepEqual(second.closeOrphans().map((e) => e.id), [ghost.id])
  assert.equal(second.list({ inProgress: true }).length, 0)
  assert.equal(second.get(finished.id)?.end_time, 1010)
  assert.equal(second.get(ghost.id)?.end_time, 2000)
  assert.deepEqual(second.withoutClip().map((e) => e.id).sort(), [finished.id, ghost.id].sort())
  assert.equal(createEventStore(file).list({ inProgress: true }).length, 0, 'la fermeture est écrite sur le disque')
  assert.equal(second.closeOrphans().length, 0)
})

test('markAudio note le son d’un clip', () => {
  const events = store()
  const a = events.open('cam', 100)
  events.close(a.id, 120)
  events.markClip(a.id, 95)
  events.markAudio(a.id)
  events.markAudio('inconnu')
  assert.equal(events.get(a.id)?.has_audio, true)
})

test('un événement lancé à la main porte manual et se ferme comme les autres', () => {
  const events = store()
  const record = events.open('cam', 100, true)
  assert.equal(record.manual, true)
  assert.equal(events.open('cam', 200).manual, undefined)
  events.close(record.id, 130)
  assert.equal(events.get(record.id)?.end_time, 130)
  assert.equal(events.withoutClip().some((e) => e.id === record.id), true)
})

test('markShapes note les contours d’un clip', () => {
  const events = store()
  const a = events.open('cam', 100)
  events.close(a.id, 120)
  events.markClip(a.id, 95)
  events.markShapes(a.id)
  events.markShapes('inconnu')
  assert.equal(events.get(a.id)?.has_shapes, true)
})

test('classify note l’étiquette (les yeux gardent la leur), unlabelled liste les événements finis sans étiquette, labelledAfter les relit', () => {
  const events = store()
  const a = events.open('voliere-exterieur', 100)
  const b = events.open('voliere-exterieur', 200)
  const c = events.open('voliere-exterieur', 300)
  events.close(a.id, 110)
  events.close(b.id, 210)
  assert.deepEqual(events.unlabelled(1000).map((e) => e.id).sort(), [a.id, b.id].sort())
  assert.deepEqual(events.unlabelled(150).map((e) => e.id), [a.id])
  events.classify('inconnu', 'rain', 500, 'stats')
  events.classify(a.id, 'rain', 500, 'stats')
  assert.equal(events.get(a.id)?.label, 'rain')
  assert.equal(events.get(a.id)?.labelled_from, 'stats')
  assert.deepEqual(events.unlabelled(1000).map((e) => e.id), [b.id])
  events.get(b.id)!.label = 'eyes'
  events.classify(b.id, 'foliage', 600, 'none')
  assert.equal(events.get(b.id)?.label, 'eyes')
  assert.equal(events.get(b.id)?.labelled_at, 600)
  assert.deepEqual(events.list({ labelledAfter: 550 }).map((e) => e.id), [b.id])
  assert.deepEqual(events.list({ labelledAfter: 0 }).map((e) => e.id).sort(), [a.id, b.id].sort())
  assert.equal(c.labelled_at, undefined)
})

test('merge garde le premier, étend sa fin, efface son clip et ses fichiers, et absorbe les autres', () => {
  const events = store()
  const a = events.open('voliere-exterieur', 100)
  events.close(a.id, 110)
  events.markClip(a.id, 95)
  events.markAudio(a.id)
  events.markShapes(a.id)
  events.classify(a.id, 'rain', 400, 'stats')
  const b = events.open('voliere-exterieur', 115)
  events.close(b.id, 125)
  events.markClip(b.id, 110)
  events.merge([a.id], 5000)
  assert.equal(events.get(a.id)?.merged_at, undefined, 'un groupe d’un seul n’est pas une fusion')
  events.merge([a.id, b.id, 'inconnu'], 5000)
  assert.deepEqual(events.list().map((e) => e.id), [a.id])
  const kept = events.get(a.id)
  assert.equal(kept?.end_time, 125)
  assert.equal(kept?.has_clip, false)
  assert.equal(kept?.clip_start, undefined)
  assert.equal(kept?.has_audio, undefined)
  assert.equal(kept?.has_shapes, undefined)
  assert.equal(kept?.labelled_at, undefined, 'l’étiquette se recalcule sur tout le mouvement')
  assert.equal(kept?.labelled_from, undefined)
  assert.deepEqual(events.withoutClip().map((e) => e.id), [a.id])
  assert.deepEqual(events.unlabelled(10_000).map((e) => e.id), [a.id])
  assert.equal(events.get(b.id)?.merged_into, a.id)
  assert.equal(events.get(b.id)?.has_clip, false)
  assert.deepEqual(events.list({ mergedAfter: 4000 }).map((e) => e.id).sort(), [a.id, b.id].sort())
  assert.equal(events.list({ mergedAfter: 6000 }).length, 0)
  // Un événement encore ouvert compte jusqu’à son début.
  const c = events.open('voliere-exterieur', 130)
  const d = events.open('voliere-exterieur', 140)
  events.close(d.id, 150)
  events.merge([c.id, d.id], 6000)
  assert.equal(events.get(c.id)?.end_time, 150)
  // Des yeux vus dans un des clips : le survivant devient violet.
  const e = events.open('voliere-exterieur', 160)
  events.close(e.id, 170)
  const f = events.open('voliere-exterieur', 175)
  events.close(f.id, 185)
  events.classify(f.id, 'eyes', 400, 'stats')
  events.merge([e.id, f.id], 7000)
  assert.equal(events.get(e.id)?.label, 'eyes')
})

test('un événement absorbé par une fusion (merged_into) reste caché : ni listé, ni clip, ni étiquette', () => {
  const file = `${mkdtempSync(`${tmpdir()}/events-`)}/events.json`
  const kept = { id: '100.000-cam', camera: 'cam', label: 'motion', start_time: 100, end_time: 130, has_clip: true, merged_at: 500 }
  const absorbed = { id: '120.000-cam', camera: 'cam', label: 'motion', start_time: 120, end_time: 130, has_clip: false, merged_into: kept.id, merged_at: 500 }
  writeFileSync(file, JSON.stringify([kept, absorbed]))
  const events = createEventStore(file)
  assert.deepEqual(events.list().map((e) => e.id), [kept.id])
  assert.deepEqual(events.list({ labelledAfter: 0 }), [])
  assert.deepEqual(events.withoutClip(), [])
  assert.deepEqual(events.unlabelled(1000).map((e) => e.id), [kept.id])
  assert.equal(events.get(absorbed.id)?.merged_into, kept.id)
})
