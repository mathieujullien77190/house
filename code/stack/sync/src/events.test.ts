// Tests des événements : terminés avec clip, en cours, étiquettes.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { test } from 'node:test'
import { createClips } from './clips.ts'
import { createEvents } from './events.ts'
import { createRecorder, type RecorderEvent } from './recorder.ts'
import { putState, testContext, type TestContext } from './testing.ts'

const BASE = 'http://rec1:8080'

/** Un enregistreur simulé : `answer` reçoit le chemin (avec la requête) et rend la réponse. */
const setup = (answer: (path: string) => Response | Promise<Response>) => {
  const ctx = testContext((url) => answer(url.replace(BASE, '')))
  const rec = createRecorder(ctx)
  rec.recorderOf.set('cam', BASE)
  mkdirSync(`${ctx.dir}/clips/cam`, { recursive: true })
  const clips = createClips(ctx, rec)
  return { ctx, events: createEvents(ctx, rec, clips) }
}

const now = (ctx: TestContext) => Math.floor(ctx.now() / 1000)
const ev = (ctx: TestContext, id: string, patch: Partial<RecorderEvent> = {}): RecorderEvent => ({
  id,
  camera: 'cam',
  label: 'oiseau',
  start_time: now(ctx) - 1000,
  end_time: now(ctx) - 900,
  has_clip: true,
  ...patch,
})
const row = (ctx: TestContext, id: string) => ctx.db.prepare('SELECT * FROM events WHERE id = ?').get(id) as Record<string, unknown> | undefined
const seed = (ctx: TestContext, id: string, patch: Record<string, unknown> = {}) => {
  const r = { camera: 'cam', started_at: now(ctx) - 1000, ended_at: now(ctx) - 900 as number | null, ...patch }
  ctx.db.prepare('INSERT INTO events (id, camera, label, started_at, ended_at) VALUES (?, ?, ?, ?, ?)').run(id, r.camera as string, 'x', r.started_at as number, r.ended_at as number | null)
}

test('syncEvents : copie les événements terminés, du plus ancien au plus récent, et complète les connus en cours', async () => {
  const ref: { ctx?: TestContext } = {}
  const { ctx, events } = setup((path) => {
    if (path.includes('/clip.mp4')) return new Response('V', { headers: { 'X-Clip-Start': '5' } })
    return Response.json([ev(ref.ctx as TestContext, 'b', { labelled_at: 77.4 }), ev(ref.ctx as TestContext, 'fini'), ev(ref.ctx as TestContext, 'a', { end_time: null, has_clip: false })])
  })
  ref.ctx = ctx
  seed(ctx, 'fini')
  seed(ctx, 'a', { ended_at: null })
  assert.equal(await events.syncEvents(BASE, ['cam']), 2)
  assert.equal(row(ctx, 'fini')?.clip_path, null)
  assert.equal(row(ctx, 'b')?.clip_path, 'clips/cam/b.mp4')
  assert.equal(row(ctx, 'b')?.clip_started_at, 5)
  assert.equal(row(ctx, 'b')?.labelled_at, 77)
  assert.equal(row(ctx, 'a')?.labelled_at, null)
  assert.equal(row(ctx, 'a')?.ended_at, null)
  assert.equal(row(ctx, 'a')?.clip_path, 'clips/cam/a.mp4')
  assert.equal(ctx.calls[0]?.url, `${BASE}/api/events?after=${now(ctx) - 4600}&has_clip=1&in_progress=0&limit=50`)
})

test('syncEvents : repart une heure avant le dernier événement connu de cet enregistreur', async () => {
  const { ctx, events } = setup(() => Response.json([]))
  seed(ctx, 'cam1', { started_at: 100_000 })
  seed(ctx, 'ailleurs', { camera: 'autre', started_at: 500_000 })
  await events.syncEvents(BASE, ['cam'])
  assert.match(ctx.calls[0]?.url ?? '', /after=96400&/)
})

test('syncEvents : plusieurs pages de 50, puis le plus ancien attend au-delà de 20 pages', async () => {
  const page = (count: number, from: number) => Array.from({ length: count }, (_, i) => ({ id: `e ${from + i}`, camera: 'cam', label: 'x', start_time: 5000 - (from + i), end_time: null, has_clip: true }))
  const first = setup((path) => (path.includes('before=') ? Response.json(page(3, 50)) : Response.json(page(50, 0))))
  assert.equal(await first.events.syncEvents(BASE, ['cam']), 53)
  assert.match(first.ctx.calls[1]?.url ?? '', /before=4951/)
  const endless = setup(() => Response.json(page(50, 0)))
  await endless.events.syncEvents(BASE, ['cam'])
  assert.equal(endless.ctx.calls.length, 20)
  assert.deepEqual(endless.ctx.logs, ['Plus de 1000 événements à rattraper : les plus anciens attendront'])
})

test('syncEvents : un refus de l\'enregistreur remonte', async () => {
  const { events } = setup(() => new Response('', { status: 500 }))
  await assert.rejects(events.syncEvents(BASE, ['cam']), /events : HTTP 500/)
})

test('syncOngoingEvents : insère les événements en cours, termine ou efface ceux que l\'enregistreur ne donne plus', async () => {
  const ref: { ctx?: TestContext } = {}
  const c = () => ref.ctx as TestContext
  const { ctx, events } = setup((path) => {
    if (path.startsWith('/api/events?in_progress=1')) return Response.json([ev(c(), 'nouveau', { end_time: null }), ev(c(), 'connu', { end_time: null })])
    if (path === '/api/events/fini') return Response.json(ev(c(), 'fini'))
    if (path === '/api/events/fini-sans-clip') return Response.json(ev(c(), 'fini-sans-clip', { has_clip: false }))
    if (path === '/api/events/encore') return Response.json(ev(c(), 'encore', { end_time: null }))
    if (path === '/api/events/panne') return new Response('', { status: 500 })
    if (path.includes('/clip.mp4')) return new Response('V')
    return new Response('', { status: 404 })
  })
  ref.ctx = ctx
  for (const id of ['connu', 'fini', 'fini-sans-clip', 'encore', 'panne', 'disparu']) seed(ctx, id, { ended_at: null })
  seed(ctx, 'ailleurs', { camera: 'autre', ended_at: null })
  assert.equal(await events.syncOngoingEvents(BASE, ['cam']), 2)
  assert.equal(row(ctx, 'nouveau')?.ended_at, null)
  assert.equal(row(ctx, 'fini')?.clip_path, 'clips/cam/fini.mp4')
  assert.notEqual(row(ctx, 'fini')?.ended_at, null)
  assert.notEqual(row(ctx, 'fini-sans-clip')?.ended_at, null)
  assert.equal(row(ctx, 'fini-sans-clip')?.clip_path, null)
  assert.equal(row(ctx, 'encore')?.ended_at, null)
  assert.equal(row(ctx, 'panne')?.ended_at, null)
  assert.equal(row(ctx, 'disparu'), undefined)
  assert.equal(row(ctx, 'ailleurs')?.ended_at, null)
  assert.equal(ctx.calls.some((call) => call.url.endsWith('/api/events/ailleurs')), false)
})

test('syncOngoingEvents : un refus de l\'enregistreur remonte', async () => {
  const { events } = setup(() => new Response('', { status: 500 }))
  await assert.rejects(events.syncOngoingEvents(BASE, ['cam']), /events in progress : HTTP 500/)
})

test('syncMerges : l\u2019absorbé quitte la base et le disque (noté dans merges), le survivant est recopié, la liste des clips à garder part à l\u2019enregistreur', async () => {
  const ref: { ctx?: TestContext } = {}
  const c = () => ref.ctx as TestContext
  const { ctx, events } = setup((path) => {
    if (path === '/api/merge-guard') return Response.json({})
    if (path.startsWith('/api/events?merged_after=')) {
      return Response.json([
        ev(c(), 'absorbe', { merged_into: 'survivant', merged_at: 1234 }),
        ev(c(), 'absorbe2', { merged_into: 'survivant', end_time: null }),
        ev(c(), 'inconnu', { merged_into: 'survivant' }),
        ev(c(), 'sauve', { merged_into: 'survivant' }),
        ev(c(), 'orphelin', { merged_into: 'disparu' }),
        ev(c(), 'survivant', { end_time: now(c()) - 500 }),
        ev(c(), 'complet', { end_time: now(c()) - 900 }),
        ev(c(), 'sans-clip', { has_clip: false }),
        ev(c(), 'en-cours', { end_time: null }),
        ev(c(), 'nouveau-fichier', { end_time: now(c()) - 300 }),
        ev(c(), 'indispo', { end_time: now(c()) - 300 }),
        ev(c(), '../louche'),
        ev(c(), 'ailleurs', { camera: 'autre', merged_into: 'x' }),
        ev(c(), 'jamais-vu'),
      ])
    }
    if (path.includes('/nouveau-fichier/clip.mp4')) return new Response('V', { headers: { 'X-Clip-Start': '9' } })
    if (path.includes('/survivant/clip.mp4')) return new Response('V', { headers: { 'X-Clip-Start': '9' } })
    return new Response('', { status: 503 })
  })
  ref.ctx = ctx
  seed(ctx, 'absorbe')
  seed(ctx, 'absorbe2')
  seed(ctx, 'sauve')
  seed(ctx, 'orphelin')
  for (const suffix of ['.mp4', '.h264.mp4', '.aac', '.shapes.json']) writeFileSync(`${ctx.dir}/clips/cam/absorbe${suffix}`, 'x')
  seed(ctx, 'survivant')
  seed(ctx, 'complet')
  seed(ctx, 'sans-clip')
  seed(ctx, 'en-cours')
  seed(ctx, 'nouveau-fichier', { ended_at: null })
  seed(ctx, 'indispo')
  ctx.db.exec("UPDATE events SET clip_web_path = 'w', clip_audio_path = 'a', clip_shapes_path = 's' WHERE id = 'survivant'")
  putState(ctx.db, 'saved-clips', JSON.stringify({ ids: ['sauve'] }))
  putState(ctx.db, 'claude-empty-clips', JSON.stringify({ clips: { [`${now(ctx) - 100}.5-cam`]: { at: 1, model: 'sonnet' }, '5-cam': { at: 1, model: 'sonnet' } } }))
  assert.equal(await events.syncMerges(BASE, ['cam']), 4)
  assert.equal(row(ctx, 'absorbe'), undefined)
  assert.equal(row(ctx, 'absorbe2'), undefined)
  assert.notEqual(row(ctx, 'sauve'), undefined, 'un absorbé sauvegardé reste tel quel')
  assert.notEqual(row(ctx, 'orphelin'), undefined, 'sans survivant dans la base, rien n\u2019est retiré')
  for (const suffix of ['.mp4', '.h264.mp4', '.aac', '.shapes.json']) assert.equal(existsSync(`${ctx.dir}/clips/cam/absorbe${suffix}`), false)
  const merges = ctx.db.prepare('SELECT absorbed_id, kept_id, merged_at, absorbed_ended_at FROM merges ORDER BY absorbed_id').all()
  assert.deepEqual(merges.map((m) => [m.absorbed_id, m.kept_id, m.merged_at === 1234 || m.absorbed_id === 'absorbe2' ? 'ok' : 'x', m.absorbed_ended_at === null]), [
    ['absorbe', 'survivant', 'ok', false],
    ['absorbe2', 'survivant', 'ok', true],
  ])
  assert.equal(row(ctx, 'survivant')?.clip_path, 'clips/cam/survivant.mp4')
  assert.equal(row(ctx, 'survivant')?.clip_web_path, null)
  assert.equal(row(ctx, 'survivant')?.clip_audio_path, null)
  assert.equal(row(ctx, 'survivant')?.clip_shapes_path, null)
  assert.equal(row(ctx, 'complet')?.clip_path, null)
  assert.equal(row(ctx, 'nouveau-fichier')?.clip_path, 'clips/cam/nouveau-fichier.mp4')
  assert.equal(row(ctx, 'indispo')?.clip_path, null)
  assert.equal(row(ctx, 'jamais-vu'), undefined)
  // La liste envoyée : les identifiants récents seulement.
  const guard = ctx.calls.find((call) => call.url.endsWith('/api/merge-guard'))
  assert.equal(guard?.method, 'PUT')
  assert.deepEqual(JSON.parse(guard?.body ?? '{}'), { saved: [], gone: [`${now(ctx) - 100}.5-cam`] })
})

test('syncMerges : sans liste lisible des clips sauvegardés ou vides, rien n\u2019est envoyé et aucun absorbé n\u2019est retiré', async () => {
  const ref: { ctx?: TestContext } = {}
  const { ctx, events } = setup((path) => (path.startsWith('/api/events?merged_after=') ? Response.json([ev(ref.ctx as TestContext, 'absorbe', { merged_into: 'survivant' })]) : new Response('', { status: 503 })))
  ref.ctx = ctx
  seed(ctx, 'absorbe')
  seed(ctx, 'survivant')
  putState(ctx.db, 'saved-clips', '{pas du json')
  assert.equal(await events.syncMerges(BASE, ['cam']), 0)
  assert.notEqual(row(ctx, 'absorbe'), undefined)
  putState(ctx.db, 'saved-clips', JSON.stringify({ ids: [] }))
  putState(ctx.db, 'claude-empty-clips', '{pas du json')
  assert.equal(await events.syncMerges(BASE, ['cam']), 1)
  assert.equal(ctx.calls.filter((call) => call.url.endsWith('/api/merge-guard')).length, 0, 'une liste illisible : rien n’est envoyé')
})

test('syncMerges : un refus de l\u2019enregistreur remonte, une liste non reçue n\u2019empêche rien', async () => {
  const { events } = setup(() => new Response('', { status: 500 }))
  await assert.rejects(events.syncMerges(BASE, ['cam']), /events fusionnés : HTTP 500/)
  const down = setup((path) => {
    if (path === '/api/merge-guard') throw new Error('coupé')
    return Response.json([])
  })
  assert.equal(await down.events.syncMerges(BASE, ['cam']), 0)
})

test('syncLabels : recopie l\'étiquette calculée, efface le fichier des contours à recopier, ignore les inconnus et les noms louches', async () => {
  const ref: { ctx?: TestContext } = {}
  const c = () => ref.ctx as TestContext
  const { ctx, events } = setup(() =>
    Response.json([
      ev(c(), 'change', { label: 'rain', labelled_at: 1234.5 }),
      ev(c(), 'pareil', { label: 'foliage', labelled_at: 1300 }),
      ev(c(), 'deja', { label: 'x', labelled_at: 2000 }),
      ev(c(), 'sans-instant', { label: 'x' }),
      ev(c(), 'ailleurs', { camera: 'autre', label: 'rain' }),
      ev(c(), '../louche', { label: 'rain' }),
      ev(c(), 'jamais-vu', { label: 'rain' }),
    ]),
  )
  ref.ctx = ctx
  seed(ctx, 'change')
  seed(ctx, 'pareil')
  seed(ctx, 'deja')
  seed(ctx, 'sans-instant')
  ctx.db.exec("UPDATE events SET label = 'foliage' WHERE id = 'pareil'")
  ctx.db.exec("UPDATE events SET labelled_at = 999 WHERE id = 'deja'")
  ctx.db.exec("UPDATE events SET clip_shapes_path = 's' WHERE id IN ('change', 'pareil')")
  assert.equal(await events.syncLabels(BASE, ['cam']), 1)
  assert.equal(row(ctx, 'change')?.label, 'rain')
  assert.equal(row(ctx, 'change')?.clip_shapes_path, null)
  assert.equal(row(ctx, 'pareil')?.clip_shapes_path, 's')
  // L'instant du calcul est noté une fois (l'étiquette a changé ou non), jamais remplacé.
  assert.equal(row(ctx, 'change')?.labelled_at, 1234)
  assert.equal(row(ctx, 'pareil')?.labelled_at, 1300)
  assert.equal(row(ctx, 'deja')?.labelled_at, 999)
  assert.equal(row(ctx, 'sans-instant')?.labelled_at, null)
  assert.match(ctx.calls[0]?.url ?? '', /\/api\/events\?labelled_after=\d+&limit=10000$/)
})

test('syncLabels : un refus de l\'enregistreur remonte', async () => {
  const { events } = setup(() => new Response('', { status: 500 }))
  await assert.rejects(events.syncLabels(BASE, ['cam']), /étiquettes : HTTP 500/)
})

test('syncEvents : un clip vide supprimé (document claude-empty-clips) n’est jamais recopié de l’enregistreur', async () => {
  const ref: { ctx?: TestContext } = {}
  const { ctx, events } = setup((path) => {
    if (path.includes('/clip.mp4')) return new Response('V')
    return Response.json([ev(ref.ctx as TestContext, 'vide'), ev(ref.ctx as TestContext, 'neuf')])
  })
  ref.ctx = ctx
  putState(ctx.db, 'claude-empty-clips', JSON.stringify({ clips: { vide: { at: 1, model: 'sonnet' } } }))
  assert.equal(await events.syncEvents(BASE, ['cam']), 1)
  assert.equal(row(ctx, 'vide'), undefined)
  assert.equal(row(ctx, 'neuf')?.clip_path, 'clips/cam/neuf.mp4')
})

test('syncEvents : liste des clips vides illisible : rien n’est sauté', async () => {
  const ref: { ctx?: TestContext } = {}
  const { ctx, events } = setup((path) => (path.includes('/clip.mp4') ? new Response('V') : Response.json([ev(ref.ctx as TestContext, 'vide')])))
  ref.ctx = ctx
  putState(ctx.db, 'claude-empty-clips', '{pas du json')
  assert.equal(await events.syncEvents(BASE, ['cam']), 1)
})
