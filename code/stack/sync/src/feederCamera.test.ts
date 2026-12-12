// Tests de la caméra du salon : inscription, photos, mouvement, pauses, carte muette.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { createFeederCamera, createFeederTable, FEEDER_CAMERA, PIXEL_THRESHOLD, QUIET_SECONDS } from './feederCamera.ts'
import { putState, testContext } from './testing.ts'

const BASE = 'http://esp'
const TOKEN = 'a b&c'

/** Un contexte avec la carte : `state.changed` est la réponse de /diff, `state.diff` / `state.capture` la changent. */
const setup = (env: Record<string, string> = { FEEDER_URL: BASE, FEEDER_TOKEN: TOKEN }) => {
  const state: { changed: unknown; diff: 'ok' | 'http' | 'throw'; capture: 'ok' | 'http' | 'throw' } = { changed: 0, diff: 'ok', capture: 'ok' }
  const ctx = testContext((url) => {
    if (url.startsWith(`${BASE}/diff`)) {
      if (state.diff === 'throw') throw new Error('muette')
      if (state.diff === 'http') return new Response('', { status: 500 })
      return Response.json({ changed: state.changed })
    }
    if (url === `${BASE}/capture?k=${encodeURIComponent(TOKEN)}`) {
      if (state.capture === 'throw') throw new Error('muette')
      if (state.capture === 'http') return new Response('', { status: 500 })
      return new Response('JPEG')
    }
    return new Response('', { status: 404 })
  }, env)
  // L'interrupteur « Détection d'intrusion » de l'API est activé : sans lui, la caméra reste au repos.
  putState(ctx.db, 'motion-intrusion', '{"enabled":true}')
  return { ctx, state }
}
const rows = (ctx: ReturnType<typeof setup>['ctx']) => ctx.db.prepare('SELECT camera, started_at, ended_at, peak FROM feeder_motion ORDER BY id').all().map((row) => ({ ...row }))
const motionNow = (ctx: ReturnType<typeof setup>['ctx']) => ctx.db.prepare('SELECT motion_now FROM settings WHERE camera = ?').get(FEEDER_CAMERA)?.motion_now
const sec = (ctx: ReturnType<typeof setup>['ctx']) => Math.floor(ctx.now() / 1000)
/** Un tour, avance d'une seconde, et laisse finir la photo en cours. */
const step = async (ctx: ReturnType<typeof setup>['ctx'], feeder: ReturnType<typeof createFeederCamera>, count = 1) => {
  for (let i = 0; i < count; i += 1) {
    await feeder.tick()
    await new Promise((resolve) => setTimeout(resolve, 30))
    ctx.time.advance(1000)
  }
}
const calls = (ctx: ReturnType<typeof setup>['ctx'], part: string) => ctx.calls.filter((call) => call.url.includes(part)).length

test('inscription : la caméra est ajoutée aux images et aux directs, sans effet sans FEEDER_URL', async () => {
  const { ctx } = setup()
  createFeederCamera(ctx).register()
  const live = ctx.db.prepare('SELECT camera, url FROM live_streams').all().map((row) => ({ ...row }))
  assert.deepEqual(live, [{ camera: FEEDER_CAMERA, url: `${ctx.config.go2rtcUrl}/live?src=salon_sub` }])
  assert.equal(ctx.db.prepare('SELECT url FROM last_images WHERE camera = ?').get(FEEDER_CAMERA)?.url, `${ctx.config.go2rtcUrl}/api/frame.jpeg?src=salon_sub`)
  // un second appel met à jour sans doublon
  createFeederCamera(ctx).register()
  assert.equal(ctx.db.prepare('SELECT COUNT(*) AS n FROM live_streams').get()?.n, 1)
  const none = setup({})
  const feeder = createFeederCamera(none.ctx)
  feeder.register()
  await feeder.tick()
  assert.equal(none.ctx.calls.length, 0)
  assert.equal(none.ctx.db.prepare('SELECT COUNT(*) AS n FROM live_streams').get()?.n, 0)
})

test('photos : une toutes les 5 s, rangée sur le disque et dans la table snapshots ; carte muette ou refus : rien', async () => {
  const { ctx, state } = setup()
  const feeder = createFeederCamera(ctx)
  const first = sec(ctx)
  await step(ctx, feeder)
  assert.equal(existsSync(`${ctx.dir}/snapshots/salon/${first}.jpg`), true)
  assert.deepEqual(ctx.db.prepare('SELECT camera, taken_at, path FROM snapshots').all().map((row) => ({ ...row })), [{ camera: FEEDER_CAMERA, taken_at: first, path: `snapshots/salon/${first}.jpg` }])
  await step(ctx, feeder, 4)
  assert.equal(calls(ctx, '/capture'), 1)
  await step(ctx, feeder)
  assert.equal(calls(ctx, '/capture'), 2)
  assert.equal(ctx.db.prepare('SELECT COUNT(*) AS n FROM snapshots').get()?.n, 2)
  state.capture = 'http'
  await step(ctx, feeder, 5)
  assert.equal(ctx.db.prepare('SELECT COUNT(*) AS n FROM snapshots').get()?.n, 2)
  state.capture = 'throw'
  await step(ctx, feeder, 5)
  assert.equal(ctx.db.prepare('SELECT COUNT(*) AS n FROM snapshots').get()?.n, 2)
  state.capture = 'ok'
  await step(ctx, feeder, 5)
  assert.equal(ctx.db.prepare('SELECT COUNT(*) AS n FROM snapshots').get()?.n, 3)
})

test('une photo déjà en cours n’est pas doublée', async () => {
  const { ctx } = setup()
  const feeder = createFeederCamera(ctx)
  await Promise.all([feeder.tick(), feeder.tick()])
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(calls(ctx, '/capture'), 1)
})

test('mouvement : ouvert, pic, fermé après 5 s calmes à son dernier instant ; la page voit 1 puis 2 puis 1', async () => {
  const { ctx, state } = setup()
  const feeder = createFeederCamera(ctx)
  state.changed = 0.001
  await step(ctx, feeder)
  assert.equal(motionNow(ctx), 1)
  assert.deepEqual(rows(ctx), [])
  const start = sec(ctx)
  state.changed = 0.2
  await step(ctx, feeder)
  assert.equal(motionNow(ctx), 2)
  assert.match(ctx.logs.at(-1) ?? '', /mouvement \(20\.0 % de l'image\)/)
  state.changed = 0.5
  await step(ctx, feeder)
  state.changed = 0.1
  await step(ctx, feeder)
  assert.equal(calls(ctx, `/diff?px=${PIXEL_THRESHOLD}&k=${encodeURIComponent(TOKEN)}`), 4)
  state.changed = 0
  await step(ctx, feeder, QUIET_SECONDS - 1)
  assert.equal(rows(ctx)[0].ended_at, start + 2)
  assert.equal(motionNow(ctx), 2)
  await step(ctx, feeder)
  assert.deepEqual(rows(ctx), [{ camera: FEEDER_CAMERA, started_at: start, ended_at: start + 2, peak: 0.5 }])
  assert.equal(motionNow(ctx), 1)
})

test('durée minimale : un mouvement trop court est effacé, 0 garde tout ; sensibilité inconnue = celle par défaut', async () => {
  const { ctx, state } = setup()
  ctx.settings.saveMotionNow(FEEDER_CAMERA, false)
  ctx.db.prepare('UPDATE settings SET motion_min_seconds = 3 WHERE camera = ?').run(FEEDER_CAMERA)
  const feeder = createFeederCamera(ctx)
  state.changed = 0.5
  await step(ctx, feeder, 2)
  state.changed = 0
  await step(ctx, feeder, QUIET_SECONDS + 1)
  assert.deepEqual(rows(ctx), [])
  state.changed = 0.5
  await step(ctx, feeder, 4)
  state.changed = 0
  await step(ctx, feeder, QUIET_SECONDS + 1)
  assert.equal(rows(ctx).length, 1)
  // sensibilité hors table : le seuil par défaut (0,03)
  ctx.db.prepare('UPDATE settings SET motion_sensitivity = 9, motion_min_seconds = 0 WHERE camera = ?').run(FEEDER_CAMERA)
  state.changed = 0.02
  await step(ctx, feeder)
  assert.equal(rows(ctx).length, 1)
  state.changed = 0.04
  await step(ctx, feeder)
  assert.equal(rows(ctx).length, 2)
})

test('pause : un changement de lampe (10 s) ou un ordre à un volet (40 s) ne compte pas comme mouvement', async () => {
  const { ctx, state } = setup()
  const feeder = createFeederCamera(ctx)
  state.changed = 0.5
  const now = sec(ctx)
  ctx.db.prepare("INSERT INTO hue_events (happened_at, happened_ms, resource, resource_id, name, change, origin, detail) VALUES (?, ?, 'light', '1', 'Lampe', 'on', 'x', '')").run(now - 5, (now - 5) * 1000)
  await step(ctx, feeder)
  assert.deepEqual(rows(ctx), [])
  assert.equal(motionNow(ctx), 1)
  // les dix secondes passées : le mouvement compte
  await step(ctx, feeder, 7)
  assert.equal(rows(ctx).length, 1)
  // un détecteur de mouvement (pas une lampe) ne met rien en pause
  ctx.db.exec('DELETE FROM feeder_motion')
  const second = setup()
  const other = createFeederCamera(second.ctx)
  second.state.changed = 0.5
  second.ctx.db.prepare("INSERT INTO hue_events (happened_at, happened_ms, resource, resource_id, name, change, origin, detail) VALUES (?, ?, 'motion', '1', 'motion', 'on', 'x', '')").run(sec(second.ctx), 1)
  await step(second.ctx, other)
  assert.equal(rows(second.ctx).length, 1)
  // un volet
  const third = setup()
  const shutter = createFeederCamera(third.ctx)
  third.state.changed = 0.5
  third.ctx.db.prepare("INSERT INTO shutter_log (happened_at, shutter, name, command, ok) VALUES (?, 'k', 'Cuisine', 'down', 1)").run(sec(third.ctx) - 30)
  await step(third.ctx, shutter)
  assert.equal(rows(third.ctx).length, 0)
  await step(third.ctx, shutter, 11)
  assert.equal(rows(third.ctx).length, 1)
})

test('tables du pont et des volets absentes : aucune pause, aucune erreur', async () => {
  const { ctx, state } = setup()
  ctx.db.exec('DROP TABLE hue_events; DROP TABLE shutter_log')
  const feeder = createFeederCamera(ctx)
  state.changed = 0.5
  await step(ctx, feeder)
  assert.equal(rows(ctx).length, 1)
})

test('carte muette : rien ne s’ouvre ni ne se ferme, une seule ligne de journal par panne, la page voit 0', async () => {
  const { ctx, state } = setup()
  const feeder = createFeederCamera(ctx)
  state.changed = 0.5
  await step(ctx, feeder)
  state.diff = 'throw'
  await step(ctx, feeder, 3)
  assert.equal(rows(ctx).length, 1)
  assert.equal(rows(ctx)[0].ended_at, rows(ctx)[0].started_at)
  assert.equal(motionNow(ctx), 0)
  assert.equal(ctx.logs.filter((line) => line.includes('muette')).length, 1)
  state.diff = 'ok'
  state.changed = 0
  await step(ctx, feeder)
  state.diff = 'http'
  await step(ctx, feeder)
  assert.match(ctx.logs.at(-1) ?? '', /HTTP 500/)
  state.diff = 'ok'
  state.changed = 'bizarre'
  await step(ctx, feeder)
  assert.equal(ctx.logs.filter((line) => line.includes('Salon : ')).length, 3)
  state.changed = 0.5
  await step(ctx, feeder)
  assert.equal(motionNow(ctx), 2)
})

test('interrupteur coupé : ni mesure ni photo, le mouvement en cours est fermé ; réactivé, ça repart', async () => {
  const { ctx, state } = setup()
  const feeder = createFeederCamera(ctx)
  putState(ctx.db, 'motion-intrusion', '{"enabled":false}')
  state.changed = 0.5
  await step(ctx, feeder)
  assert.equal(calls(ctx, '/diff'), 0)
  assert.equal(calls(ctx, '/capture'), 0)
  assert.equal(motionNow(ctx), 0)
  putState(ctx.db, 'motion-intrusion', '{"enabled":true}')
  await step(ctx, feeder)
  await step(ctx, feeder)
  assert.equal(calls(ctx, '/diff'), 2)
  assert.equal(rows(ctx).length, 1)
  putState(ctx.db, 'motion-intrusion', 'pas du json')
  await step(ctx, feeder)
  assert.equal(calls(ctx, '/diff'), 2)
  assert.equal(rows(ctx)[0].ended_at, Number(rows(ctx)[0].started_at) + 1)
})

test('au démarrage, un mouvement resté ouvert est fermé à son début', () => {
  const { ctx } = setup()
  ctx.db.prepare("INSERT INTO feeder_motion (camera, started_at, ended_at, peak) VALUES ('salon', 100, NULL, 0.4), ('salon', 200, 210, 0.5)").run()
  createFeederTable(ctx.db)
  assert.deepEqual(rows(ctx).map((row) => row.ended_at), [100, 210])
})
