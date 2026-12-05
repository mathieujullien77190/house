// Tests de la fusion des clips qui se recouvrent : node --test (npm test).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { MotionRecord } from './events.ts'
import { findMergeGroups, MAX_MERGED_SECONDS, type MergeGuard } from './merge.ts'

const event = (camera: string, start: number, end: number | null, extra: Partial<MotionRecord> = {}): MotionRecord => ({
  id: `${start}-${camera}`,
  camera,
  label: 'motion',
  start_time: start,
  end_time: end,
  has_clip: true,
  ...extra,
})

const margins = { preSeconds: 5, postSeconds: 5, segmentSeconds: 10 }
const free: MergeGuard = { saved: new Set(), gone: new Set() }

test('deux clips qui se recouvrent se fusionnent, pas ceux qui sont séparés', () => {
  // Le clip du premier va jusqu'à 110 + 5 + 10 = 125 au plus : un second clip qui commence avant se recouvre.
  const near = [event('voliere-exterieur', 100, 110), event('voliere-exterieur', 140, 150, { clip_start: 124 })]
  assert.deepEqual(findMergeGroups(near, 10_000, margins, 1800, free), [['100-voliere-exterieur', '140-voliere-exterieur']])
  const far = [event('voliere-exterieur', 100, 110), event('voliere-exterieur', 140, 150, { clip_start: 126 })]
  assert.deepEqual(findMergeGroups(far, 10_000, margins, 1800, free), [])
  // Sans début de clip connu, il commence au plus tôt 25 s avant l'événement.
  assert.equal(findMergeGroups([event('voliere-exterieur', 100, 110), event('voliere-exterieur', 149, 160)], 10_000, margins, 1800, free).length, 1)
})

test('une chaîne forme un seul groupe et chaque caméra a ses groupes', () => {
  const events = [event('voliere-exterieur', 100, 110), event('voliere-exterieur', 115, 125), event('voliere-exterieur', 130, 140), event('voliere-interieur', 112, 118)]
  assert.deepEqual(findMergeGroups(events, 10_000, margins, 1800, free), [['100-voliere-exterieur', '115-voliere-exterieur', '130-voliere-exterieur']])
})

test('rien tant que le dernier événement du groupe est trop récent ou encore en cours', () => {
  const events = [event('voliere-exterieur', 100, 110), event('voliere-exterieur', 115, 125)]
  assert.deepEqual(findMergeGroups(events, 125 + 1799, margins, 1800, free), [])
  assert.equal(findMergeGroups(events, 125 + 1800, margins, 1800, free).length, 1)
  assert.deepEqual(findMergeGroups([event('voliere-exterieur', 100, 110), event('voliere-exterieur', 115, null)], 10_000, margins, 1800, free), [])
})

test('une chaîne ne couvre pas plus de MAX_MERGED_SECONDS : la suite commence une autre chaîne', () => {
  const events = Array.from({ length: 8 }, (_, index) => event('voliere-exterieur', 100 + index * 100, 190 + index * 100))
  const groups = findMergeGroups(events, 10_000, margins, 1800, free)
  assert.deepEqual(groups.map((group) => group.length), [6, 2])
  for (const group of groups) {
    const chain = events.filter((one) => group.includes(one.id))
    assert.ok((chain.at(-1)?.end_time ?? 0) - chain[0].start_time <= MAX_MERGED_SECONDS)
  }
  // La limite se règle (MAX_MERGED_SECONDS du compose).
  assert.deepEqual(findMergeGroups(events, 10_000, margins, 1800, free, 250).map((group) => group.length), [2, 2, 2, 2])
})

test('un groupe qui contient un clip sauvegardé ou lancé à la main reste tel quel', () => {
  const pair = (extra: Partial<MotionRecord>) => [event('potager', 100, 110), event('potager', 115, 125, extra)]
  assert.equal(findMergeGroups(pair({}), 10_000, margins, 1800, free).length, 1)
  assert.deepEqual(findMergeGroups(pair({}), 10_000, margins, 1800, { saved: new Set(['115-potager']), gone: new Set() }), [])
  assert.deepEqual(findMergeGroups(pair({}), 10_000, margins, 1800, { saved: new Set(['100-potager']), gone: new Set() }), [])
  assert.deepEqual(findMergeGroups(pair({ manual: true }), 10_000, margins, 1800, free), [])
  // Les autres couleurs se fusionnent, le violet aussi (le survivant reste violet).
  assert.equal(findMergeGroups(pair({ label: 'eyes' }), 10_000, margins, 1800, free).length, 1)
  assert.equal(findMergeGroups(pair({ label: 'rain' }), 10_000, margins, 1800, free).length, 1)
  assert.equal(findMergeGroups(pair({ label: 'foliage' }), 10_000, margins, 1800, free).length, 1)
})

test('un clip supprimé (Claude n\u2019y voyait rien) n\u2019existe plus : rien ne se fusionne avec lui, et il ne relie pas ses voisins', () => {
  const chain = [event('potager', 100, 110), event('potager', 115, 125, { clip_start: 108 }), event('potager', 130, 140, { clip_start: 128 })]
  // Le deuxième est supprimé : le premier et le troisième ne se recouvrent plus (128 > 110 + 15).
  assert.deepEqual(findMergeGroups(chain, 10_000, margins, 1800, { saved: new Set(), gone: new Set(['115-potager']) }), [])
  // Le premier est supprimé : les deux autres se fusionnent entre eux (le survivant est le deuxième).
  assert.deepEqual(findMergeGroups(chain, 10_000, margins, 1800, { saved: new Set(), gone: new Set(['100-potager']) }), [['115-potager', '130-potager']])
})

test('un événement déjà absorbé n\u2019entre plus dans un groupe', () => {
  const events = [event('potager', 100, 110), event('potager', 115, 125, { merged_into: '100-potager' }), event('potager', 130, 140)]
  assert.deepEqual(findMergeGroups(events, 10_000, margins, 1800, free), [['100-potager', '130-potager']])
})
