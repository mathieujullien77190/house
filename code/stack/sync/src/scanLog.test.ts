// Tests du journal des analyses de Claude : recopie des nouvelles entrées, reprise unique de l'historique, documents illisibles.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SCAN_HISTORY_KEY, SCAN_LOG_KEY, createScanLog } from './scanLog.ts'
import { putState, testContext } from './testing.ts'

const rows = (ctx: ReturnType<typeof testContext>) => ctx.db.prepare('SELECT * FROM claude_scans ORDER BY clip_id').all() as Record<string, unknown>[]
const entry = (id: string, at: number, result: string, extra: Record<string, unknown> = {}) => ({ id, at, result, kind: null, note: '', model: 'sonnet', ...extra })
const historyMarks = (ctx: ReturnType<typeof testContext>) => ctx.db.prepare('SELECT COUNT(*) AS n FROM app_settings WHERE key = ?').get(SCAN_HISTORY_KEY) as { n: number }

test('une table vide et pas de document : rien à recopier, l’historique est repris une seule fois', () => {
  const ctx = testContext()
  assert.equal(createScanLog(ctx).sync(), 0)
  assert.deepEqual(rows(ctx), [])
  assert.deepEqual(ctx.logs, ["Analyses de Claude : 0 ligne(s) reprise(s) de l'historique (0 positive(s), 0 négative(s))"])
  assert.equal(historyMarks(ctx).n, 1)
  createScanLog(ctx).sync()
  assert.equal(ctx.logs.length, 1)
})

test('les nouvelles analyses du journal sont recopiées (caméra et début du clip d’après l’événement, sinon l’identifiant), une ligne de journal chacune', () => {
  const ctx = testContext()
  ctx.db.exec("INSERT INTO events (id, camera, label, started_at, clip_started_at) VALUES ('1796000000.5-voliere-exterieur', 'voliere-exterieur', 'motion', 1796000000, 1795999990), ('1796000100-potager', 'potager', 'motion', 1796000100, NULL)")
  const scans = createScanLog(ctx)
  scans.sync()
  ctx.logs.length = 0
  putState(
    ctx.db,
    SCAN_LOG_KEY,
    JSON.stringify({
      entries: [
        entry('1796000000.5-voliere-exterieur', 1796000200, 'positive', { kind: 'cat', note: 'un chat' }),
        entry('1796000100-potager', 1796000210, 'negative', { kind: 'cat', model: '' }),
        entry('1796000300-salon-bas', 1796000310, 'doubt'),
        entry('sans-forme', 1796000320, 'negative'),
        entry('1796000400-cuisine', 1796000410, 'positive', { kind: 'dragon' }),
        entry('1796000400.25-cuisine', 1796000420, 'negative'),
      ],
    }),
  )
  assert.equal(scans.sync(), 5)
  assert.deepEqual(ctx.logs, [
    'Analyse de Claude : 1796000000.5-voliere-exterieur : positive (cat)',
    'Analyse de Claude : 1796000100-potager : negative',
    'Analyse de Claude : 1796000300-salon-bas : doubt',
    'Analyse de Claude : 1796000400-cuisine : positive',
    'Analyse de Claude : 1796000400.25-cuisine : negative',
  ])
  const byId = Object.fromEntries(rows(ctx).map((row) => [String(row.clip_id), row]))
  assert.deepEqual({ ...byId['1796000000.5-voliere-exterieur'] }, { clip_id: '1796000000.5-voliere-exterieur', camera: 'voliere-exterieur', scanned_at: 1796000200, clip_started_at: 1795999990, result: 'positive', kind: 'cat', note: 'un chat', model: 'sonnet' })
  assert.deepEqual({ ...byId['1796000100-potager'] }, { clip_id: '1796000100-potager', camera: 'potager', scanned_at: 1796000210, clip_started_at: 1796000100, result: 'negative', kind: null, note: null, model: null })
  assert.equal(byId['1796000300-salon-bas']?.camera, 'salon-bas')
  assert.equal(byId['1796000300-salon-bas']?.clip_started_at, 1796000300)
  assert.equal(byId['1796000400-cuisine']?.kind, null)
  assert.equal(byId['sans-forme'], undefined)
  // Rien de plus au tour suivant : une entrée déjà dans la table n'est ni dupliquée ni réécrite.
  ctx.logs.length = 0
  assert.equal(scans.sync(), 0)
  assert.deepEqual(ctx.logs, [])
})

test('un événement à l’identifiant sans forme : le début vient de l’événement ; sans aucun début, NULL', () => {
  const ctx = testContext()
  ctx.db.exec("INSERT INTO events (id, camera, label, started_at) VALUES ('abc', 'cam', 'motion', 77)")
  const scans = createScanLog(ctx)
  putState(ctx.db, SCAN_LOG_KEY, JSON.stringify({ entries: [entry('abc', 100.4, 'negative')] }))
  assert.equal(scans.sync(), 1)
  assert.deepEqual({ ...rows(ctx)[0] }, { clip_id: 'abc', camera: 'cam', scanned_at: 100, clip_started_at: 77, result: 'negative', kind: null, note: null, model: 'sonnet' })
  ctx.db.exec('DROP TABLE events')
  ctx.db.exec('CREATE TABLE events (id TEXT PRIMARY KEY, camera TEXT NOT NULL, label TEXT, started_at INTEGER, clip_started_at INTEGER)')
  ctx.db.exec("INSERT INTO events (id, camera) VALUES ('50-cam', 'cam'), ('zzz', 'cam')")
  putState(ctx.db, SCAN_LOG_KEY, JSON.stringify({ entries: [entry('50-cam', 60, 'negative'), entry('zzz', 61, 'negative')] }))
  scans.sync()
  assert.deepEqual(rows(ctx).map((row) => [row.clip_id, row.clip_started_at]), [['50-cam', 50], ['abc', 77], ['zzz', null]])
})

test('la première fois, les repérés (positifs) et les vides (négatifs) d’avant le journal sont repris, sans rien inventer', () => {
  const ctx = testContext()
  putState(ctx.db, 'claude-clips', JSON.stringify({ clips: { '1796000000-cuisine': { kind: 'person', note: 'quelqu’un', model: 'sonnet', at: 1796000050, decision: null }, 'mal-forme': 3, '1796000010-cuisine': { kind: 'x', note: 'n', model: 'm', at: 1 } } }))
  putState(ctx.db, 'claude-empty-clips', JSON.stringify({ clips: { '1796000020-potager': { at: 1796000070, model: 'sonnet' }, 'a b': { at: 1, model: 'm' } } }))
  // Les clips seulement « regardés » n'ont ni heure ni résultat : ils ne sont pas repris.
  putState(ctx.db, 'claude-checked', JSON.stringify({ ids: ['1796000030-potager'] }))
  assert.equal(createScanLog(ctx).sync(), 3)
  assert.deepEqual(ctx.logs.slice(0, 1), ["Analyses de Claude : 3 ligne(s) reprise(s) de l'historique (2 positive(s), 1 négative(s))"])
  assert.deepEqual(rows(ctx).map((row) => [row.clip_id, row.camera, row.scanned_at, row.result, row.kind, row.note, row.model]), [
    ['1796000000-cuisine', 'cuisine', 1796000050, 'positive', 'person', 'quelqu’un', 'sonnet'],
    ['1796000010-cuisine', 'cuisine', 1, 'positive', null, 'n', 'm'],
    ['1796000020-potager', 'potager', 1796000070, 'negative', null, null, 'sonnet'],
  ])
})

test('un document de l’historique illisible : la reprise attend (une ligne de journal), le journal courant est recopié quand même', () => {
  const ctx = testContext()
  putState(ctx.db, 'claude-clips', 'pas du json')
  putState(ctx.db, SCAN_LOG_KEY, JSON.stringify({ entries: [entry('10-cam', 20, 'negative')] }))
  const scans = createScanLog(ctx)
  assert.equal(scans.sync(), 1)
  scans.sync()
  assert.deepEqual(ctx.logs, ['Analyses de Claude : historique non repris, la liste des clips repérés ou vides est illisible', 'Analyse de Claude : 10-cam : negative'])
  assert.equal(historyMarks(ctx).n, 0)
  for (const bad of ['null', JSON.stringify({ clips: [] }), JSON.stringify({})]) {
    putState(ctx.db, 'claude-clips', bad)
    assert.equal(scans.sync(), 0)
  }
  assert.equal(historyMarks(ctx).n, 0)
  // Réparé : repris au tour suivant, une seule fois.
  putState(ctx.db, 'claude-clips', JSON.stringify({ clips: { '5-cam': { kind: 'bird', note: 'pie', model: 'm', at: 8 } } }))
  assert.equal(scans.sync(), 1)
  assert.equal(rows(ctx).length, 2)
  assert.equal(historyMarks(ctx).n, 1)
})

test('un journal illisible : rien n’est recopié, une ligne de journal par panne', () => {
  const ctx = testContext()
  const scans = createScanLog(ctx)
  scans.sync()
  ctx.logs.length = 0
  for (const bad of ['pas du json', 'null', JSON.stringify({ entries: {} })]) {
    putState(ctx.db, SCAN_LOG_KEY, bad)
    assert.equal(scans.sync(), 0)
  }
  assert.deepEqual(ctx.logs, ["Analyses de Claude : non recopiées, le journal de l'API est illisible"])
  putState(ctx.db, SCAN_LOG_KEY, JSON.stringify({ entries: [null, entry('10-cam', 20, 'negative'), { id: 'a', at: 'x', result: 'negative' }, { id: 'b', at: 1, result: 'autre' }, { id: '11-cam', at: 2, result: 'doubt', note: 3, model: 4 }] }))
  assert.equal(scans.sync(), 2)
  putState(ctx.db, SCAN_LOG_KEY, 'pas du json')
  scans.sync()
  assert.equal(ctx.logs.length, 4)
})

test('une base qui échoue : une ligne de journal, le tour continue', () => {
  const ctx = testContext()
  const scans = createScanLog(ctx)
  scans.sync()
  ctx.logs.length = 0
  putState(ctx.db, SCAN_LOG_KEY, JSON.stringify({ entries: [entry('10-cam', 20, 'negative')] }))
  ctx.db.exec('DROP TABLE claude_scans')
  assert.equal(scans.sync(), 0)
  assert.match(ctx.logs[0] ?? '', /^Analyses de Claude : .*claude_scans/)
})
