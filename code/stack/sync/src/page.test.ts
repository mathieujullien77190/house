// Tests de la page de House Sync : session, réglages, services de données, fichiers du disque backup, serveur.
import assert from 'node:assert/strict'
import fsModule from 'node:fs'
import https from 'node:https'
import { Readable } from 'node:stream'
import { syncBuiltinESMExports } from 'node:module'
import { mkdirSync, utimesSync, writeFileSync } from 'node:fs'
import { afterEach, mock, test } from 'node:test'
import { DEFAULT_SERVOS } from './servos.ts'
import { apiTargetOf, createPage, createPageServer, type CurrentWatts } from './page.ts'
import { fakeRequest, fakeResponse, putState, testContext, type FakeResponse, type TestContext } from './testing.ts'

afterEach(() => {
  mock.restoreAll()
  syncBuiltinESMExports()
})

interface Call {
  method?: string
  url: string
  body?: unknown
  rawBody?: string
  cookie?: string
  range?: string
  key?: string
  ip?: string | undefined
}

const setup = (env: Record<string, string> = {}, prepare: (ctx: TestContext) => void = () => undefined) => {
  const ctx = testContext(undefined, env)
  prepare(ctx)
  const resets: string[] = []
  const hueCalls: string[] = []
  const commands: string[] = []
  const sunset: { next: number | null } = { next: null }
  const watts: CurrentWatts = { cameras: () => new Map([['cam', 6.5]]), lamps: () => new Map([['Spot', 4]]), machine: () => 12.5, cameraOn: () => new Map([['cam', true]]), lampOn: () => new Map([['Spot', false]]), ac: () => new Map([['salon', 20]]), acOn: () => new Map([['salon', true]]), acNames: () => new Map([['salon', 'Salon']]) }
  const page = createPage(ctx, {
    live: () => [{ source: 'rack', at: 60, watts: 42 }],
    hueLog: { list: (params) => (hueCalls.push(params.toString()), { status: { configured: false, listening: false, lastEventAt: null }, entries: [] }), command: (target) => void commands.push(target) },
    resetLiveFpsCheck: () => void resets.push('reset'),
    watts,
    sunsetNext: () => sunset.next,
  })
  const call = async (spec: Call): Promise<FakeResponse> => {
    const headers: Record<string, string> = {}
    if (spec.cookie) headers.cookie = spec.cookie
    if (spec.range) headers.range = spec.range
    if (spec.key) headers['x-house-key'] = spec.key
    const req = fakeRequest({ method: spec.method, url: spec.url, headers, body: spec.rawBody ?? (spec.body === undefined ? undefined : JSON.stringify(spec.body)), ...('ip' in spec ? { ip: spec.ip } : {}) })
    const res = fakeResponse()
    await page.handlePage(req, res)
    await res.done
    return res
  }
  const login = async (): Promise<string> => {
    const res = await call({ method: 'POST', url: '/login', body: { key: 'secret-key-123' } })
    return String(res.sentHeaders['Set-Cookie']).split(';')[0] ?? ''
  }
  return { ctx, page, call, login, resets, hueCalls, commands, sunset, watts }
}

const json = (res: FakeResponse): unknown => JSON.parse(res.text())
const withCamera = (ctx: TestContext) => ctx.db.exec("INSERT INTO last_images VALUES ('cam', 'http://x')")

test('la page compilée est servie ; hors du dossier ou absente, 404', async () => {
  const { ctx, call } = setup()
  mkdirSync(ctx.config.webDir, { recursive: true })
  writeFileSync(`${ctx.config.webDir}/index.html`, '<html></html>')
  writeFileSync(`${ctx.config.webDir}/app.js`, 'x')
  writeFileSync(`${ctx.config.webDir}/data.bin`, 'x')
  const home = await call({ url: '/' })
  assert.equal(home.status, 200)
  assert.equal(home.sentHeaders['Content-Type'], 'text/html; charset=utf-8')
  assert.equal(home.text(), '<html></html>')
  assert.equal((await call({ url: '/app.js' })).sentHeaders['Content-Type'], 'text/javascript; charset=utf-8')
  assert.equal((await call({ url: '/data.bin' })).sentHeaders['Content-Type'], 'application/octet-stream')
  assert.equal((await call({ url: '/absent.css' })).status, 404)
  assert.equal((await call({ url: undefined as unknown as string })).status, 200)
})

test('un dossier de la page mal écrit (« / » final) ne laisse rien sortir : garde-fou contre les chemins hors du dossier', async () => {
  const { ctx, call } = setup({}, (c) => (c.config.webDir = `${c.dir}/web/`))
  mkdirSync(`${ctx.dir}/web`, { recursive: true })
  writeFileSync(`${ctx.dir}/web/index.html`, '<html></html>')
  assert.equal((await call({ url: '/' })).status, 404)
})

test('connexion : la bonne clé ouvre une session, une mauvaise est refusée, 10 échecs bloquent', async () => {
  const { call, ctx } = setup()
  const ok = await call({ method: 'POST', url: '/login', body: { key: 'secret-key-123' } })
  assert.equal(ok.status, 200)
  assert.match(String(ok.sentHeaders['Set-Cookie']), /^house_sync=\d+\.[0-9a-f]+; Path=\/; Max-Age=2592000; HttpOnly; Secure/)
  assert.equal((await call({ method: 'POST', url: '/login', body: { key: 'mauvaise-cle' } })).status, 401)
  assert.equal((await call({ method: 'POST', url: '/login', body: { key: 3 } })).status, 401)
  assert.equal((await call({ method: 'POST', url: '/login', rawBody: 'pas du json' })).status, 401)
  for (let i = 0; i < 8; i += 1) await call({ method: 'POST', url: '/login', body: { key: 'x' } })
  assert.equal((await call({ method: 'POST', url: '/login', body: { key: 'secret-key-123' } })).status, 429)
  ctx.time.advance(16 * 60_000)
  assert.equal((await call({ method: 'POST', url: '/login', body: { key: 'secret-key-123' } })).status, 200)
})

test('connexion : sans adresse connue, une clé trop courte n\'ouvre rien', async () => {
  const { call } = setup({ HOUSE_KEY: 'court' })
  assert.equal((await call({ method: 'POST', url: '/login', body: { key: 'court' } })).status, 401)
  const sans = setup({ HOUSE_KEY: '' })
  assert.equal((await sans.call({ method: 'POST', url: '/login', body: { key: '' }, ip: undefined })).status, 401)
  assert.equal((await sans.call({ url: '/api/settings', cookie: 'house_sync=1.2' })).status, 401)
})

test('déconnexion : le cookie est vidé', async () => {
  const { call } = setup()
  const res = await call({ method: 'POST', url: '/logout' })
  assert.equal(res.status, 200)
  assert.match(String(res.sentHeaders['Set-Cookie']), /^house_sync=; Path=\/; Max-Age=0/)
})

test('les services demandent la session, lue dans le bon cookie', async () => {
  const { call, login } = setup()
  assert.equal((await call({ url: '/api/settings' })).status, 401)
  assert.equal((await call({ url: '/files/clips/cam/x.mp4' })).status, 401)
  const cookie = await login()
  assert.equal((await call({ url: '/api/settings', cookie: 'autre=1; house_sync_x=2' })).status, 401)
  assert.equal((await call({ url: '/api/settings', cookie: `autre=1; ${cookie}` })).status, 200)
  assert.equal((await call({ method: 'DELETE', url: '/api/settings' })).status, 405)
})

test('les services de données', async () => {
  const { ctx, call, login, hueCalls } = setup({ DOCKER_FILE: '', COMPOSE_FILE: '' })
  const cookie = await login()
  const get = async (url: string) => call({ url, cookie })
  withCamera(ctx)
  // La page invité publique est supprimée : plus de /api/guest.
  assert.equal((await get('/api/guest')).status, 404)
  const settings = json(await get('/api/settings')) as { camera: string }[]
  assert.deepEqual(settings.map((s) => s.camera), ['cam'])
  const full = json(await get('/api/overview')) as { database: { tables: unknown[]; size: number }; backup: { disk: { total: number } } }
  assert.equal(full.database.tables.length, 18)
  assert.ok(full.backup.disk.total > 0)
  const light = json(await get('/api/overview?part=database')) as typeof full
  assert.equal(light.backup.disk.total, 0)
  assert.deepEqual(json(await get('/api/docker')), { serviceAvailable: false, containers: [], global: null, compose: null, ageSeconds: 0 })
  assert.equal(typeof (json(await get('/api/specs')) as { kernel: string }).kernel, 'string')
  assert.equal((json(await get('/api/hue')) as { configured: boolean }).configured, false)
  assert.deepEqual((json(await get('/api/hue-log?origin=switch')) as { entries: unknown[] }).entries, [])
  assert.deepEqual(hueCalls, ['origin=switch'])
  assert.ok(Array.isArray(json(await get('/api/network'))))
  assert.ok('memory' in (json(await get('/api/system')) as object))
  const energy = json(await get('/api/camera-energy')) as { since: string | null; cameras: unknown[]; total: { kwh: number } }
  assert.deepEqual(energy, { since: null, cameras: [], total: { kwh: 0, cost: 0 } })
  assert.deepEqual(json(await get('/api/lamp-energy')), { since: null, lamps: [], total: { kwh: 0, cost: 0 } })
  assert.deepEqual(json(await get('/api/machine-energy')), { since: null, kwh: 0, cost: 0, onSeconds: null, onSince: null, watts: 12.5, on: true })
  assert.deepEqual(json(await get('/api/heating-energy')), { since: null, kwh: 0, cost: 0, onSeconds: null, onSince: null, watts: 0, on: false })
  assert.deepEqual(json(await get('/api/temperatures?days=3')), { points: [] })
  assert.deepEqual(json(await get('/api/temperatures')), { points: [] })
  ctx.db.exec("INSERT INTO camera_energy (camera, hour, wh_offpeak, wh_peak, cost, seconds_on) VALUES ('cam', 'h', 1, 0, 0.1, 600), ('autre', 'h', 1, 0, 0.1, NULL)")
  ctx.db.exec("INSERT INTO lamp_energy (lamp, hour, wh_offpeak, wh_peak, cost, seconds_on) VALUES ('Spot', 'h', 1, 0, 0.1, 30), ('Eteinte', 'h', 0.5, 0, 0.1, NULL)")
  const cameras = (json(await get('/api/camera-energy')) as { cameras: { camera: string; watts: number | null; on: boolean | null; onSeconds: number | null; onSince: string | null }[] }).cameras
  assert.deepEqual(cameras.map((c) => [c.camera, c.watts, c.on, c.onSeconds, c.onSince]), [['autre', null, null, null, null], ['cam', 6.5, true, 600, null]])
  const lamps = (json(await get('/api/lamp-energy')) as { lamps: { lamp: string; watts: number | null; on: boolean | null; onSeconds: number | null }[] }).lamps
  assert.deepEqual(lamps.map((l) => [l.lamp, l.watts, l.on, l.onSeconds]), [['Spot', 4, false, 30], ['Eteinte', null, null, null]])
  // Les pompes à chaleur : le nom, la puissance et l'état du dernier relevé ; une unité plus vue depuis le démarrage garde son identifiant pour nom.
  assert.deepEqual(json(await get('/api/ac-energy')), { since: null, units: [], total: { kwh: 0, cost: 0 } })
  ctx.db.exec("INSERT INTO ac_energy (unit, hour, wh_offpeak, wh_peak, cost, seconds_on) VALUES ('salon', 'h', 1, 0, 0.1, 30), ('muette', 'h', 0.5, 0, 0.1, NULL)")
  const units = (json(await get('/api/ac-energy')) as { units: { unit: string; name: string; watts: number | null; on: boolean | null; onSeconds: number | null }[] }).units
  assert.deepEqual(units.map((u) => [u.unit, u.name, u.watts, u.on, u.onSeconds]), [['salon', 'Salon', 20, true, 30], ['muette', 'muette', null, null, null]])
  assert.equal((await get('/api/inconnu')).status, 404)
  assert.equal((await get('/files/autre/chose.txt')).status, 404)
})

test('la baie réseau et le chauffage mesurés : sans relevé, puis avec la puissance des prises', async () => {
  const { ctx, call, login, watts } = setup({ DOCKER_FILE: '', COMPOSE_FILE: '' })
  const cookie = await login()
  const get = async (url: string) => json(await call({ url, cookie }))
  const empty = { since: null, kwh: 0, cost: 0, onSeconds: null, onSince: null }
  assert.deepEqual(await get('/api/rack-energy'), { ...empty, inside: { kwh: 0, cost: 0 }, watts: null, on: null })
  watts.rack = () => null
  watts.heating = () => null
  assert.deepEqual(await get('/api/rack-energy'), { ...empty, inside: { kwh: 0, cost: 0 }, watts: null, on: null })
  assert.deepEqual(await get('/api/heating-energy'), { ...empty, watts: 0, on: false })
  watts.rack = () => 41.5
  watts.heating = () => 1800
  ctx.db.exec("INSERT INTO app_settings (key, value) VALUES ('rack_energy_since', '2026-12-07T02:30:00.000Z')")
  ctx.db.exec("INSERT INTO machine_energy (device, hour, wh_offpeak, wh_peak, cost, seconds_on) VALUES ('baie', '2026-12-07T02:00:00.000Z', 20, 0, 0.5, 1800), ('mini-pc', '2026-12-07T02:00:00.000Z', 5, 0, 0.25, 1800)")
  assert.deepEqual(await get('/api/rack-energy'), { since: '2026-12-07T02:30:00.000Z', kwh: 0.02, cost: 0.5, onSeconds: 1800, onSince: '2026-12-07T02:30:00.000Z', inside: { kwh: 0.005, cost: 0.25 }, watts: 41.5, on: true })
  assert.deepEqual(await get('/api/heating-energy'), { ...empty, watts: 1800, on: true })
  // Une prise qui mesure 0 W : éteinte, même si le journal dit une activation en cours.
  watts.heating = () => 0
  ctx.db.exec(`INSERT INTO heating_log (started_at, origin, minutes) VALUES (${Math.floor(Date.now() / 1000) - 10}, 'auto', 5)`)
  assert.deepEqual([(await get('/api/heating-energy') as { watts: number }).watts, (await get('/api/heating-energy') as { on: boolean }).on], [0, false])
})

test('/api/energy-series : les points et les chauffes de la fenêtre, 7 jours par défaut, le détail des chauffes seulement pour une fenêtre courte', async () => {
  const { ctx, call, login } = setup({ DOCKER_FILE: '', COMPOSE_FILE: '' })
  const cookie = await login()
  const get = async (url: string) => json(await call({ url, cookie })) as { points: { source: string; at: number; wh: number; cost: number }[]; runs: { at: number; seconds: number; watts: number[]; mean: number | null }[] }
  const now = Math.floor(Date.now() / 1000)
  const hour = Math.floor((now - 3600) / 3600) * 3600
  ctx.db.exec(`INSERT INTO lamp_energy (lamp, hour, wh_offpeak, wh_peak, cost) VALUES ('Spot', '${new Date(hour * 1000).toISOString()}', 4, 0, 0.5), ('Spot', '${new Date((hour - 30 * 86_400) * 1000).toISOString()}', 8, 0, 1)`)
  ctx.db.exec("INSERT INTO app_settings (key, value) VALUES ('heating_measured_since', '2020-01-01T00:00:00.000Z')")
  ctx.db.exec(`INSERT INTO heating_log (started_at, origin, minutes, watts) VALUES (${hour}, 'auto', 2, '1800, 1900')`)
  const run = { at: hour, seconds: 120, watts: [1800, 1900], mean: 1850 }
  assert.deepEqual(await get('/api/energy-series'), { points: [{ source: 'lamps', at: hour, wh: 4, cost: 0.5 }], runs: [run] })
  assert.deepEqual(await get(`/api/energy-series?from=${hour}&to=${hour + 60}`), { points: [{ source: 'lamps', at: hour, wh: 4, cost: 0.5 }], runs: [run] })
  // Les bornes inversées : la plus petite sert de début.
  assert.deepEqual(await get(`/api/energy-series?from=${hour + 7200}&to=${hour + 60}`), { points: [{ source: 'lamps', at: hour, wh: 4, cost: 0.5 }], runs: [run] })
  const long = await get(`/api/energy-series?from=${hour - 31 * 86_400}&to=${hour + 60}`)
  assert.deepEqual(long.points.map((point) => point.wh), [8, 4])
  assert.deepEqual(long.runs, [{ ...run, watts: [] }])
})

test('/api/energy-live : les puissances de la dernière heure', async () => {
  const { call, login } = setup()
  const cookie = await login()
  assert.deepEqual(json(await call({ url: '/api/energy-live', cookie })), { points: [{ source: 'rack', at: 60, watts: 42 }] })
})

test('/api/table : une page d\'une table, ou 404', async () => {
  const { ctx, call, login } = setup()
  const cookie = await login()
  withCamera(ctx)
  const table = json(await call({ url: '/api/table?name=last_images&page=0&size=5', cookie })) as { total: number; items: { camera: string }[] }
  assert.equal(table.total, 1)
  assert.equal(table.items[0]?.camera, 'cam')
  assert.equal((await call({ url: '/api/table?name=inconnue', cookie })).status, 404)
  assert.equal((await call({ url: '/api/table', cookie })).status, 404)
})

test('/api/clips : un clip par événement, avec ses filtres et la liste des sauvegardés', async () => {
  const { ctx, call, login } = setup()
  const cookie = await login()
  mkdirSync(`${ctx.dir}/clips/cam`, { recursive: true })
  mkdirSync(`${ctx.dir}/clips/autre`, { recursive: true })
  for (const name of ['clips/cam/100.5-cam.mp4', 'clips/cam/100.5-cam.h264.mp4', 'clips/cam/200.1-cam.mp4', 'clips/autre/300.2-autre.mp4']) writeFileSync(`${ctx.dir}/${name}`, 'x')
  putState(ctx.db, 'saved-clips', JSON.stringify({ ids: ['200.1-cam'] }))
  const list = async (query: string) => json(await call({ url: `/api/clips${query}`, cookie })) as { items: { id: string }[]; total: number; cameras: string[] }
  const all = await list('')
  assert.equal(all.total, 3)
  assert.deepEqual(all.cameras, ['autre', 'cam'])
  assert.deepEqual((await list('?saved=1')).items.map((i) => i.id), ['clips/cam/200.1-cam'])
  assert.equal((await list('?saved=0')).total, 2)
  assert.equal((await list('?camera=cam')).total, 2)
  assert.equal((await list('?camera=cam&from=150')).total, 1)
  assert.equal((await list('?page=1&size=2')).items.length, 1)
  // Liste des sauvegardés illisible : elle compte pour vide.
  ctx.db.exec('DROP TABLE house_state')
  assert.equal((await list('?saved=1')).total, 0)
  assert.equal((await list('?saved=0')).total, 3)
})

test('/files : le fichier entier, un morceau, un intervalle faux, un fichier absent ou illisible', async () => {
  const { ctx, call, login } = setup()
  const cookie = await login()
  mkdirSync(`${ctx.dir}/clips/cam`, { recursive: true })
  mkdirSync(`${ctx.dir}/snapshots/cam`, { recursive: true })
  mkdirSync(`${ctx.dir}/clips/cam/dossier.mp4`)
  writeFileSync(`${ctx.dir}/clips/cam/a.mp4`, '0123456789')
  writeFileSync(`${ctx.dir}/snapshots/cam/1.jpg`, 'JPEG')
  const whole = await call({ url: '/files/clips/cam/a.mp4', cookie })
  assert.deepEqual([whole.status, whole.text(), whole.sentHeaders['Content-Type'], whole.sentHeaders['Content-Length']], [200, '0123456789', 'video/mp4', 10])
  const part = await call({ url: '/files/clips/cam/a.mp4', cookie, range: 'bytes=2-4' })
  assert.deepEqual([part.status, part.text(), part.sentHeaders['Content-Range'], part.sentHeaders['Content-Length']], [206, '234', 'bytes 2-4/10', 3])
  const wrong = await call({ url: '/files/clips/cam/a.mp4', cookie, range: 'bytes=50-' })
  assert.deepEqual([wrong.status, wrong.sentHeaders['Content-Range']], [416, 'bytes */10'])
  const image = await call({ url: '/files/snapshots/cam/1.jpg', cookie })
  assert.deepEqual([image.status, image.sentHeaders['Content-Type']], [200, 'image/jpeg'])
  assert.equal((await call({ url: '/files/clips/cam/absent.mp4', cookie })).status, 404)
  // Un « fichier » qui est un dossier : l'en-tête est parti, la lecture échoue, la connexion est fermée.
  const broken = await call({ url: '/files/clips/cam/dossier.mp4', cookie })
  assert.equal(broken.status, 200)
  assert.equal(broken.destroyed, true)
  mock.method(fsModule, 'createReadStream', () => new Readable({ read() { this.destroy(new Error('lecture coupée')) } }))
  syncBuiltinESMExports()
  const brokenRange = await call({ url: '/files/clips/cam/a.mp4', cookie, range: 'bytes=0-3' })
  assert.equal(brokenRange.status, 206)
  assert.equal(brokenRange.destroyed, true)
})

const putSettings = (body: unknown) => ({ method: 'PUT', url: '/api/settings', body })

test('PUT /api/settings : la session, le JSON, la caméra et chaque réglage sont vérifiés', async () => {
  const { ctx, call, login, resets } = setup()
  const cookie = await login()
  withCamera(ctx)
  assert.equal((await call(putSettings({ camera: 'cam' }))).status, 401)
  assert.equal((await call({ ...putSettings(undefined), rawBody: 'x', cookie })).status, 400)
  assert.equal((await call({ ...putSettings({ camera: 'inconnue' }), cookie })).status, 404)
  assert.equal((await call({ ...putSettings({}), cookie })).status, 404)
  const refused: Record<string, unknown>[] = [
    { clips_mode: 'souvent' },
    { clips_mode: 3 },
    { live_fps: 0 },
    { light_fps: 26 },
    { live_fps_mobile: 'x' },
    { light_fps_mobile: 1.5 },
    { motion_sensitivity: 6 },
    { motion_min_seconds: 31 },
    { motion_min_seconds: -1 },
    { motion_min_seconds: 1.5 },
    { orientation: 'diagonale' },
    { orientation: 1 },
    { rain_mode: 'auto' },
    { rain_mode: 1 },
    { wind_mode: 'auto' },
    { wind_mode: 1 },
    { fog_mode: 'auto' },
    { fog_mode: 1 },
    { eyes_mode: 'auto' },
    { eyes_mode: 1 },
    { clip_retention_days: 0 },
    { clip_retention_days: 3651 },
    { guest_fps: 0 },
    { guest_fps: 26 },
    { foliage_zones: -1 },
    { foliage_zones: 61 },
    { streak_zones: -1 },
    { streak_zones: 61 },
    { streak_height: 0 },
    { streak_height: 101 },
  ]
  for (const patch of refused) assert.equal((await call({ ...putSettings({ camera: 'cam', ...patch }), cookie })).status, 400, JSON.stringify(patch))
  assert.equal(resets.length, 0)
  const res = await call({ ...putSettings({ camera: 'cam', clips_mode: 'night', snapshot_seconds: 120, live_fps: 10, light_fps: 5, live_fps_mobile: 4, light_fps_mobile: 3, motion_sensitivity: 5, motion_min_seconds: 6, orientation: 'portrait' }), cookie })
  assert.equal(res.status, 200)
  assert.deepEqual(json(res), { camera: 'cam', clips_mode: 'night', live_fps: 10, light_fps: 5, live_fps_mobile: 4, light_fps_mobile: 3, motion_sensitivity: 5, motion_min_seconds: 6, orientation: 'portrait', rain_mode: 'off', rain_now: 'off', wind_mode: 'off', fog_mode: 'off', eyes_mode: 'off', clip_retention_days: 15, guest_fps: 2, foliage_zones: 0, streak_zones: 0, streak_height: 10 })
  assert.equal(resets.length, 1)
  assert.match(ctx.logs.at(-1) ?? '', /Réglages de cam : clips night, direct 4K à 10 images\/s/)
  // Un second envoi partiel garde le reste.
  const again = json(await call({ ...putSettings({ camera: 'cam', live_fps: 8 }), cookie })) as { clips_mode: string; live_fps: number }
  assert.deepEqual([again.clips_mode, again.live_fps], ['night', 8])
  // Le mode pluie : allumé, puis gardé par un envoi qui n'en parle pas.
  assert.equal((json(await call({ ...putSettings({ camera: 'cam', rain_mode: 'on' }), cookie })) as { rain_mode: string }).rain_mode, 'on')
  assert.equal((json(await call({ ...putSettings({ camera: 'cam', live_fps: 9 }), cookie })) as { rain_mode: string }).rain_mode, 'on')
  // Le vent, les yeux, la durée de garde, les images par seconde invité et le feuillage : propres à la caméra, gardés par un envoi qui n'en parle pas.
  const own = json(await call({ ...putSettings({ camera: 'cam', wind_mode: 'on', fog_mode: 'on', eyes_mode: 'on', clip_retention_days: 30, guest_fps: 6, foliage_zones: 12 }), cookie })) as Record<string, unknown>
  assert.deepEqual([own.wind_mode, own.fog_mode, own.eyes_mode, own.clip_retention_days, own.guest_fps, own.foliage_zones], ['on', 'on', 'on', 30, 6, 12])
  const kept = json(await call({ ...putSettings({ camera: 'cam', live_fps: 7 }), cookie })) as Record<string, unknown>
  assert.deepEqual([kept.wind_mode, kept.fog_mode, kept.eyes_mode, kept.clip_retention_days, kept.guest_fps, kept.foliage_zones], ['on', 'on', 'on', 30, 6, 12])
  // Le réglage pluie : propre à la caméra, gardé par un envoi qui n'en parle pas.
  const streak = json(await call({ ...putSettings({ camera: 'cam', streak_zones: 8, streak_height: 25 }), cookie })) as Record<string, unknown>
  assert.deepEqual([streak.streak_zones, streak.streak_height], [8, 25])
  const streakKept = json(await call({ ...putSettings({ camera: 'cam', live_fps: 7 }), cookie })) as Record<string, unknown>
  assert.deepEqual([streakKept.streak_zones, streakKept.streak_height], [8, 25])
})

test('/api/intrusion-alert : lecture, remise à zéro avec session, refus sans session', async () => {
  const { ctx, call, login } = setup()
  assert.equal((await call({ url: '/api/intrusion-alert' })).status, 401)
  assert.equal((await call({ method: 'POST', url: '/api/intrusion-alert/reset' })).status, 401)
  const cookie = await login()
  assert.deepEqual(json(await call({ url: '/api/intrusion-alert', cookie })), { since: null })
  ctx.db.prepare("INSERT INTO house_state (key, value, updated_at) VALUES ('intrusion-alert', '{\"since\":1700000000}', 1)").run()
  assert.deepEqual(json(await call({ url: '/api/intrusion-alert', cookie })), { since: 1700000000 })
  const reset = await call({ method: 'POST', url: '/api/intrusion-alert/reset', cookie })
  assert.equal(reset.status, 200)
  assert.deepEqual(json(reset), { since: null })
  assert.deepEqual(json(await call({ url: '/api/intrusion-alert', cookie })), { since: null })
})

test('/api/sunset-lights : lecture, interrupteur, refus', async () => {
  const { ctx, call, login, sunset } = setup()
  const put = (body: unknown, cookie?: string) => call({ method: 'PUT', url: '/api/sunset-lights', body, cookie })
  assert.equal((await call({ url: '/api/sunset-lights' })).status, 401)
  assert.equal((await put({ enabled: false })).status, 401)
  const cookie = await login()
  const before = json(await call({ url: '/api/sunset-lights', cookie })) as Record<string, unknown>
  assert.deepEqual([before.enabled, before.next_run, before.catch_up_minutes, before.offset_minutes], [true, null, 60, 0])
  assert.deepEqual(before.lights, ctx.config.sunsetLights)
  sunset.next = Date.UTC(2026, 10, 18, 16, 30, 0) / 1000
  assert.equal((json(await call({ url: '/api/sunset-lights', cookie })) as { next_run: string }).next_run, '2026-11-18T16:30:00.000Z')
  assert.equal((await call({ method: 'PUT', url: '/api/sunset-lights', rawBody: '[', cookie })).status, 400)
  assert.equal((await put({ enabled: 'non' }, cookie)).status, 400)
  assert.equal((await put({ enabled: false, autre: 1 }, cookie)).status, 400)
  const off = await put({ enabled: false }, cookie)
  assert.equal(off.status, 200)
  assert.equal((json(off) as { enabled: boolean }).enabled, false)
  assert.equal(ctx.settings.sunsetLightsEnabled(), false)
  assert.match(ctx.logs.at(-1) ?? '', /coupé/)
  await put({ enabled: true }, cookie)
  assert.match(ctx.logs.at(-1) ?? '', /activé/)
})

test('/api/servos : lecture, fusion, écriture, refus', async () => {
  const { ctx, call, login } = setup()
  const put = (body: unknown, cookie?: string) => call({ method: 'PUT', url: '/api/servos', body, cookie })
  assert.equal((await put({})).status, 401)
  assert.equal((await call({ url: '/api/servos' })).status, 401)
  const cookie = await login()
  assert.deepEqual(json(await call({ url: '/api/servos', cookie })), DEFAULT_SERVOS)
  assert.equal((await call({ method: 'PUT', url: '/api/servos', rawBody: '[', cookie })).status, 400)
  assert.equal((await put({ shutters: { '9': {} } }, cookie)).status, 400)
  const saved = json(await put({ shutters: { '5': { up: { end: 30 } } } }, cookie)) as typeof DEFAULT_SERVOS
  assert.equal(saved.shutters['5'].up.end, 30)
  assert.equal(((json(await call({ url: '/api/servos', cookie }))) as typeof DEFAULT_SERVOS).shutters['5'].up.end, 30)
  assert.ok(ctx.logs.includes('Servos des volets : réglages enregistrés'))
  ctx.db.exec('DROP TABLE house_state')
  assert.equal((await put({}, cookie)).status, 500)
})

test('/api/lan-access : lecture, fusion, écriture, refus', async () => {
  const { ctx, call, login } = setup()
  const put = (body: unknown, cookie?: string) => call({ method: 'PUT', url: '/api/lan-access', body, cookie })
  assert.equal((await put({})).status, 401)
  assert.equal((await call({ url: '/api/lan-access' })).status, 401)
  const cookie = await login()
  const off = { enabled: false, cameras: false, shutters: false, lights: false, ac: false, address: ctx.config.lanPageUrl }
  assert.deepEqual(json(await call({ url: '/api/lan-access', cookie })), off)
  assert.equal((await call({ method: 'PUT', url: '/api/lan-access', rawBody: '[', cookie })).status, 400)
  assert.equal((await put({ enabled: 'oui' }, cookie)).status, 400)
  assert.equal((await put({}, cookie)).status, 400)
  assert.deepEqual(json(await put({ enabled: true, ac: true }, cookie)), { ...off, enabled: true, ac: true })
  assert.deepEqual(json(await call({ url: '/api/lan-access', cookie })), { ...off, enabled: true, ac: true })
  assert.ok(ctx.logs.includes('Page invité du réseau : activée (caméras non, volets non, lampes non, clim oui)'))
  assert.deepEqual(json(await put({ enabled: false, cameras: true, shutters: true, lights: true }, cookie)), { ...off, cameras: true, shutters: true, lights: true, ac: true })
  assert.ok(ctx.logs.includes('Page invité du réseau : coupée (caméras oui, volets oui, lampes oui, clim oui)'))
  assert.equal((await put({ ac: false }, cookie)).status, 200)
  assert.ok(ctx.logs.includes('Page invité du réseau : coupée (caméras oui, volets oui, lampes oui, clim non)'))
  ctx.db.exec('DROP TABLE house_state')
  assert.equal((await put({ enabled: true }, cookie)).status, 500)
})

test('POST /api/servos/test : joue la séquence vers l ESP32, refuse le reste', async () => {
  let esp = false
  const { ctx, call, login } = setup({}, (made) => {
    const refuse = made.fetch
    made.fetch = async (url, init) => (esp ? new Response('{"ms":0}', { status: 200 }) : refuse(url, init))
  })
  const post = (body: unknown, cookie?: string) => call({ method: 'POST', url: '/api/servos/test', body, cookie })
  assert.equal((await post({ shutter: '2', command: 'up' })).status, 401)
  const cookie = await login()
  assert.equal((await call({ method: 'POST', url: '/api/servos/test', rawBody: '[', cookie })).status, 400)
  assert.equal((await post({ shutter: '9', command: 'up' }, cookie)).status, 400)
  assert.equal((await post({ shutter: 2, command: 'up' }, cookie)).status, 400)
  assert.equal((await post({ shutter: '2', command: 'haut' }, cookie)).status, 400)
  assert.equal((await post({ shutter: '2', command: 'up' }, cookie)).status, 502)
  assert.equal((await post({ shutter: '2', command: 'up', origin: true }, cookie)).status, 502)
  esp = true
  assert.deepEqual(json(await post({ shutter: '2', command: 'down', origin: true }, cookie)), { ok: true })
  assert.ok(ctx.logs.includes('Servos : origine 2 down'))
  assert.deepEqual(json(await post({ shutter: '5', command: 'stop' }, cookie)), { ok: true })
  assert.ok(ctx.logs.includes('Servos : test 5 stop'))
})

test('une erreur dans une requête répond 500 sans arrêter la page ; après l\'en-tête, la connexion est fermée', async () => {
  const { ctx, call, login } = setup()
  const cookie = await login()
  ctx.db.close()
  assert.equal((await call({ url: '/api/settings', cookie })).status, 500)
  assert.match(ctx.logs.at(-1) ?? '', /^Page : /)
  const { page } = setup()
  const res = fakeResponse()
  res.end = (() => {
    throw new Error('écriture coupée')
  }) as typeof res.end
  await page.handlePage(fakeRequest({ method: 'POST', url: '/logout' }), res)
  assert.equal(res.destroyed, true)
  const cut = setup()
  const other = fakeResponse()
  other.end = (() => {
    throw 'texte'
  }) as typeof other.end
  await cut.page.handlePage(fakeRequest({ method: 'POST', url: '/logout' }), other)
  assert.match(cut.ctx.logs.at(-1) ?? '', /Page : texte/)
})

test('apiTargetOf : la cible de l\'API seulement si tout est réglé', () => {
  const ctx = testContext(undefined, { API_URL: 'https://api:8080', API_SERVERNAME: 'maison' })
  assert.equal(apiTargetOf(ctx.config), null)
  ctx.config.apiCaFile = `${ctx.dir}/absent.pem`
  assert.equal(apiTargetOf(ctx.config), null)
  writeFileSync(`${ctx.dir}/ca.pem`, 'CA')
  ctx.config.apiCaFile = `${ctx.dir}/ca.pem`
  assert.deepEqual(apiTargetOf(ctx.config), { url: 'https://api:8080', key: 'secret-key-123', ca: 'CA', servername: 'maison' })
  ctx.config.houseKey = ''
  assert.equal(apiTargetOf(ctx.config), null)
  ctx.config.houseKey = 'secret-key-123'
  ctx.config.apiUrl = ''
  assert.equal(apiTargetOf(ctx.config), null)
})

test('createPageServer : HTTP sans certificat, HTTPS avec', () => {
  const ctx = testContext()
  const http = createPageServer(ctx.config, () => undefined)
  assert.equal(http.secure, false)
  http.server.close()
  writeFileSync(`${ctx.dir}/cert.pem`, 'CERT')
  writeFileSync(`${ctx.dir}/key.pem`, 'KEY')
  ctx.config.tlsCert = `${ctx.dir}/cert.pem`
  ctx.config.tlsKey = `${ctx.dir}/key.pem`
  const fake = { close: () => undefined }
  const create = mock.method(https, 'createServer', () => fake)
  syncBuiltinESMExports()
  const secure = createPageServer(ctx.config, () => undefined)
  assert.equal(secure.secure, true)
  assert.equal(secure.server, fake as unknown)
  assert.deepEqual(create.mock.calls[0]?.arguments[0], { cert: Buffer.from('CERT'), key: Buffer.from('KEY') })
  ctx.config.tlsKey = `${ctx.dir}/absent.pem`
  assert.equal(createPageServer(ctx.config, () => undefined).secure, false)
})

test('les dates des clips du disque sont lues du plus récent au plus ancien', async () => {
  const { ctx, call, login } = setup()
  const cookie = await login()
  mkdirSync(`${ctx.dir}/clips/cam`, { recursive: true })
  writeFileSync(`${ctx.dir}/clips/cam/1.0-cam.mp4`, 'x')
  writeFileSync(`${ctx.dir}/clips/cam/2.0-cam.mp4`, 'x')
  utimesSync(`${ctx.dir}/clips/cam/1.0-cam.mp4`, 5000, 5000)
  utimesSync(`${ctx.dir}/clips/cam/2.0-cam.mp4`, 1000, 1000)
  const list = json(await call({ url: '/api/clips', cookie })) as { items: { id: string }[] }
  assert.deepEqual(list.items.map((i) => i.id), ['clips/cam/1.0-cam', 'clips/cam/2.0-cam'])
})

test('/api/overview : compte les clips et les images du disque backup, et la taille de la base', async () => {
  const { ctx, call, login } = setup()
  const cookie = await login()
  mkdirSync(`${ctx.dir}/clips/cam`, { recursive: true })
  mkdirSync(`${ctx.dir}/snapshots/cam`, { recursive: true })
  writeFileSync(`${ctx.dir}/events.db`, '12345')
  writeFileSync(`${ctx.dir}/clips/cam/a.mp4`, 'aaaa')
  writeFileSync(`${ctx.dir}/clips/cam/b.mp4`, 'bb')
  writeFileSync(`${ctx.dir}/snapshots/cam/1.jpg`, 'c')
  const overview = json(await call({ url: '/api/overview', cookie })) as { database: { size: number }; backup: { clips: { count: number; size: number }; snapshots: { count: number; size: number } } }
  assert.equal(overview.database.size, 5)
  assert.deepEqual(overview.backup.clips, { count: 2, size: 6 })
  assert.deepEqual(overview.backup.snapshots, { count: 1, size: 1 })
})

test('une requête sans adresse est traitée comme « / »', async () => {
  const { ctx, page } = setup()
  mkdirSync(ctx.config.webDir, { recursive: true })
  writeFileSync(`${ctx.config.webDir}/index.html`, 'accueil')
  const req = fakeRequest()
  req.url = undefined
  const res = fakeResponse()
  await page.route(req, res)
  assert.equal(res.text(), 'accueil')
})

test('POST /api/journal : House API range une activation du chauffage et un ordre de volet, avec sa clé ou une session', async () => {
  const { ctx, call, login } = setup()
  const heating = { at: 1_800_000_000, origin: 'auto', minutes: 5, temperature: 2, note: null, cost: 0.0265 }
  const shutter = { at: 1_800_000_000, shutter: '1', name: 'Salon', command: 'up', ok: true, note: null }
  assert.equal((await call({ method: 'POST', url: '/api/journal/heating', body: heating })).status, 401)
  assert.equal((await call({ method: 'POST', url: '/api/journal/heating', body: heating, key: 'fausse' })).status, 401)
  const first = await call({ method: 'POST', url: '/api/journal/heating', body: heating, key: 'secret-key-123' })
  assert.deepEqual([first.status, json(first)], [200, { stored: true }])
  assert.deepEqual(json(await call({ method: 'POST', url: '/api/journal/heating', body: heating, key: 'secret-key-123' })), { stored: false })
  const cookie = await login()
  assert.deepEqual(json(await call({ method: 'POST', url: '/api/journal/shutters', body: shutter, cookie })), { stored: true })
  assert.deepEqual(json(await call({ method: 'POST', url: '/api/journal/shutters', body: { ...shutter, command: 'nope' }, cookie })), { stored: false })
  const opening = { at: 1_800_000_000, opening: 'portail', name: 'Portail', open: true, battery: 80, away: false }
  assert.deepEqual(json(await call({ method: 'POST', url: '/api/journal/openings', body: opening, key: 'secret-key-123' })), { stored: true })
  assert.equal((ctx.db.prepare('SELECT COUNT(*) AS n FROM opening_log').get() as { n: number }).n, 1)
  assert.equal((await call({ method: 'POST', url: '/api/journal/shutters', rawBody: '[', cookie })).status, 400)
  assert.equal((ctx.db.prepare('SELECT COUNT(*) AS n FROM heating_log').get() as { n: number }).n, 1)
  assert.equal((ctx.db.prepare('SELECT COUNT(*) AS n FROM shutter_log').get() as { n: number }).n, 1)
})

test('POST /api/journal/lights : House API prévient avant un ordre de lampe, rien n\'est rangé en base', async () => {
  const { call, login, commands } = setup()
  assert.equal((await call({ method: 'POST', url: '/api/journal/lights', body: { target: '/lights/5' } })).status, 401)
  assert.deepEqual(commands, [])
  assert.deepEqual(json(await call({ method: 'POST', url: '/api/journal/lights', body: { target: '/lights/5' }, key: 'secret-key-123' })), { stored: true })
  assert.deepEqual(json(await call({ method: 'POST', url: '/api/journal/lights', body: { target: '/groups/12' }, cookie: await login() })), { stored: true })
  assert.deepEqual(commands, ['/lights/5', '/groups/12'])
  for (const body of [{ target: '/lights/x' }, { target: '/sensors/1' }, { target: 5 }, {}]) {
    assert.deepEqual(json(await call({ method: 'POST', url: '/api/journal/lights', body, key: 'secret-key-123' })), { stored: false })
  }
  assert.deepEqual(commands, ['/lights/5', '/groups/12'])
  assert.equal((await call({ method: 'POST', url: '/api/journal/lights', rawBody: '[', key: 'secret-key-123' })).status, 400)
})

test('le frigo mesuré : sans relevé, puis avec la puissance de sa prise', async () => {
  const { ctx, call, login, watts } = setup({ DOCKER_FILE: '', COMPOSE_FILE: '' })
  const cookie = await login()
  const get = async () => json(await call({ url: '/api/fridge-energy', cookie }))
  const empty = { since: null, kwh: 0, cost: 0, onSeconds: null, onSince: null }
  assert.deepEqual(await get(), { ...empty, watts: null, on: null })
  watts.fridge = () => null
  assert.deepEqual(await get(), { ...empty, watts: null, on: null })
  watts.fridge = () => 62
  ctx.db.exec("INSERT INTO app_settings (key, value) VALUES ('fridge_energy_since', '2026-12-07T02:30:00.000Z')")
  ctx.db.exec("INSERT INTO machine_energy (device, hour, wh_offpeak, wh_peak, cost, seconds_on) VALUES ('frigo', '2026-12-07T02:00:00.000Z', 20, 0, 0.5, 1800)")
  assert.deepEqual(await get(), { since: '2026-12-07T02:30:00.000Z', kwh: 0.02, cost: 0.5, onSeconds: 1800, onSince: '2026-12-07T02:30:00.000Z', watts: 62, on: true })
})

test('la box télé et la télé : sans relevé, puis allumées ou en veille', async () => {
  const { ctx, call, login, watts } = setup({ DOCKER_FILE: '', COMPOSE_FILE: '' })
  const cookie = await login()
  const get = async () => json(await call({ url: '/api/tv-energy', cookie }))
  const empty = { since: null, kwh: 0, cost: 0, onSeconds: null, onSince: null }
  assert.deepEqual(await get(), { ...empty, watts: null, on: null })
  watts.tv = () => 1
  assert.deepEqual(await get(), { ...empty, watts: 1, on: false })
  watts.tv = () => 93
  ctx.db.exec("INSERT INTO app_settings (key, value) VALUES ('tv_energy_since', '2026-12-07T02:30:00.000Z')")
  ctx.db.exec("INSERT INTO machine_energy (device, hour, wh_offpeak, wh_peak, cost, seconds_on) VALUES ('television', '2026-12-07T02:00:00.000Z', 20, 0, 0.5, 1800)")
  assert.deepEqual(await get(), { since: '2026-12-07T02:30:00.000Z', kwh: 0.02, cost: 0.5, onSeconds: 1800, onSince: '2026-12-07T02:30:00.000Z', watts: 93, on: true })
})

test('le bureau et la machine à laver mesurés : sans relevé, puis avec la puissance de leur prise', async () => {
  const { ctx, call, login, watts } = setup({ DOCKER_FILE: '', COMPOSE_FILE: '' })
  const cookie = await login()
  const empty = { since: null, kwh: 0, cost: 0, onSeconds: null, onSince: null }
  for (const [name, device] of [['desk', 'bureau'], ['washer', 'lave-linge']] as const) {
    const get = async () => json(await call({ url: `/api/${name}-energy`, cookie }))
    assert.deepEqual(await get(), { ...empty, watts: null, on: null })
    watts[name] = () => null
    assert.deepEqual(await get(), { ...empty, watts: null, on: null })
    watts[name] = () => 42
    ctx.db.exec(`INSERT INTO app_settings (key, value) VALUES ('${name}_energy_since', '2026-12-07T02:30:00.000Z')`)
    ctx.db.exec(`INSERT INTO machine_energy (device, hour, wh_offpeak, wh_peak, cost, seconds_on) VALUES ('${device}', '2026-12-07T02:00:00.000Z', 20, 0, 0.5, 1800)`)
    assert.deepEqual(await get(), { since: '2026-12-07T02:30:00.000Z', kwh: 0.02, cost: 0.5, onSeconds: 1800, onSince: '2026-12-07T02:30:00.000Z', watts: 42, on: true })
  }
})
