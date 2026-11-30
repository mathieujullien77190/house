// Tests de ce que House Sync commande : détection, sensibilité, zone, cadence des directs.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createControl } from './control.ts'
import { putState, testContext } from './testing.ts'

const BASE = 'http://rec1:8080'
const SQUARE = [[0, 0], [1, 0], [0, 1]]

test('syncDetection : envoie détection, sensibilité, durée minimale et zone, puis seulement quand ça change ou chaque minute', async () => {
  const ctx = testContext(() => new Response('ok'))
  putState(ctx.db, 'zones', JSON.stringify({ cam: SQUARE }))
  const control = createControl(ctx)
  await control.syncDetection(BASE, ['cam', 'autre'])
  assert.deepEqual(
    ctx.calls.filter((c) => c.url.includes('/cam/')).map((c) => [c.method, c.url.replace(BASE, ''), c.body]),
    [
      ['PUT', '/api/cameras/cam/detection?enabled=1', undefined],
      ['PUT', '/api/cameras/cam/eyes?enabled=0', undefined],
      ['PUT', '/api/cameras/cam/link?enabled=0', undefined],
      ['PUT', '/api/cameras/cam/foliage?zones=0', undefined],
      ['PUT', '/api/cameras/cam/rain?zones=0&height=10', undefined],
      ['PUT', '/api/cameras/cam/sensitivity?level=3', undefined],
      ['PUT', '/api/cameras/cam/min-seconds?seconds=1', undefined],
      ['PUT', '/api/cameras/cam/zone', JSON.stringify({ points: SQUARE })],
    ],
  )
  assert.match(ctx.calls.map((c) => c.url).join(' '), /autre\/zone/)
  // L'état envoyé à l'enregistreur est rangé pour l'API (symbole du direct).
  const motionNow = () => (ctx.db.prepare('SELECT motion_now FROM settings WHERE camera = ?').get('cam') as { motion_now: number | null } | undefined)?.motion_now
  const sent = ctx.calls.length
  await control.syncDetection(BASE, ['cam'])
  assert.equal(ctx.calls.length, sent)
  // Après une minute, tout est renvoyé.
  ctx.time.advance(60_000)
  await control.syncDetection(BASE, ['cam'])
  assert.equal(ctx.calls.length, sent + 8)
  // Un réglage qui change est renvoyé tout de suite.
  ctx.settings.saveCameraSettings({ camera: 'cam', mode: 'off', fps: 25, light: 25, fpsMobile: 25, lightMobile: 25, sensitivity: 5, minSeconds: 4, seconds: 60, orientation: 'landscape' })
  putState(ctx.db, 'zones', '{}')
  await control.syncDetection(BASE, ['cam'])
  const last = ctx.calls.slice(sent + 8)
  assert.deepEqual(last.map((c) => c.url.replace(BASE, '')), ['/api/cameras/cam/detection?enabled=0', '/api/cameras/cam/sensitivity?level=5', '/api/cameras/cam/min-seconds?seconds=4', '/api/cameras/cam/zone'])
  assert.equal(last[3]?.body, '{"points":null}')
  assert.equal(motionNow(), 0)
})

test('syncDetection : un enregistreur muet ou qui refuse sera réessayé au tour suivant ; sans zones lisibles, la zone n\'est pas envoyée', async () => {
  let answer: () => Response = () => {
    throw new Error('hors ligne')
  }
  const ctx = testContext(() => answer())
  ctx.db.exec('DROP TABLE house_state')
  const control = createControl(ctx)
  await control.syncDetection(BASE, ['cam'])
  assert.equal(ctx.calls.length, 7)
  answer = () => new Response('', { status: 500 })
  await control.syncDetection(BASE, ['cam'])
  assert.equal(ctx.calls.length, 14)
  answer = () => new Response('ok')
  await control.syncDetection(BASE, ['cam'])
  assert.equal(ctx.calls.length, 21)
  await control.syncDetection(BASE, ['cam'])
  assert.equal(ctx.calls.length, 21)
})

test('syncDetection : une zone dont l\'envoi échoue est renvoyée', async () => {
  let ok = false
  let calls = 0
  const ctx = testContext((url) => {
    if (!url.endsWith('/zone') || ok) return new Response('ok')
    calls += 1
    if (calls === 2) throw new Error('hors ligne')
    return new Response('', { status: 500 })
  })
  const control = createControl(ctx)
  await control.syncDetection(BASE, ['cam'])
  const zoneCalls = () => ctx.calls.filter((c) => c.url.endsWith('/zone')).length
  assert.equal(zoneCalls(), 1)
  await control.syncDetection(BASE, ['cam'])
  assert.equal(zoneCalls(), 2)
  ok = true
  await control.syncDetection(BASE, ['cam'])
  await control.syncDetection(BASE, ['cam'])
  assert.equal(zoneCalls(), 3)
})

test('syncDetection : la recherche des yeux ne tourne que la nuit, réglage allumé et détection en route ; le feuillage suit son réglage', async () => {
  const failing = new Set<string>()
  const ctx = testContext((url) => (Array.from(failing).some((part) => url.includes(part)) ? new Response('', { status: 500 }) : new Response('ok')))
  const control = createControl(ctx)
  const save = (extra: object) => ctx.settings.saveCameraSettings({ camera: 'cam', mode: 'always', fps: 25, light: 25, fpsMobile: 25, lightMobile: 25, sensitivity: 3, seconds: 60, orientation: 'landscape', ...extra })
  const urls = () => ctx.calls.map((c) => c.url.replace(BASE, ''))
  const eyesNow = () => ctx.db.prepare('SELECT eyes_now FROM settings WHERE camera = ?').get('cam')?.eyes_now
  // de jour, même allumée : pas de recherche
  save({ eyes: 'on', foliage: 8 })
  await control.syncDetection(BASE, ['cam'])
  assert.ok(urls().includes('/api/cameras/cam/eyes?enabled=0'))
  assert.ok(urls().includes('/api/cameras/cam/foliage?zones=8'))
  // la nuit : elle part, et se range pour l'API ; l'échec n'est pas retenu
  ctx.time.set(Date.UTC(2026, 10, 9, 22, 0, 0))
  failing.add('/eyes')
  failing.add('/foliage')
  ctx.calls.length = 0
  await control.syncDetection(BASE, ['cam'])
  assert.ok(urls().includes('/api/cameras/cam/eyes?enabled=1'))
  assert.equal(eyesNow(), 0)
  failing.clear()
  ctx.calls.length = 0
  await control.syncDetection(BASE, ['cam'])
  assert.ok(urls().includes('/api/cameras/cam/eyes?enabled=1'))
  assert.ok(urls().includes('/api/cameras/cam/foliage?zones=8'))
  assert.equal(eyesNow(), 1)
  // le clip lié : envoyé au changement, l'échec n'est pas retenu
  save({ link: 'on', foliage: 8 })
  failing.add('/link')
  ctx.calls.length = 0
  await control.syncDetection(BASE, ['cam'])
  assert.ok(urls().includes('/api/cameras/cam/link?enabled=1'))
  failing.clear()
  ctx.calls.length = 0
  await control.syncDetection(BASE, ['cam'])
  assert.ok(urls().includes('/api/cameras/cam/link?enabled=1'))
  ctx.calls.length = 0
  await control.syncDetection(BASE, ['cam'])
  assert.ok(!urls().some((u) => u.includes('/link')))
  save({ eyes: 'on', foliage: 8 })
  // les clips coupés : la détection s'arrête, les yeux aussi
  save({ mode: 'off', eyes: 'on', foliage: 8 })
  ctx.calls.length = 0
  await control.syncDetection(BASE, ['cam'])
  assert.ok(urls().includes('/api/cameras/cam/eyes?enabled=0'))
  assert.equal(eyesNow(), 0)
})

const streamUrl = (name: string) => `http://go2rtc:1984/api/streams?src=${name}`

test('syncLiveFps : règle à chaud les six flux de chaque caméra, au plus une fois par minute', async () => {
  const ctx = testContext((url, init) => {
    if (init?.method === 'PATCH') return new Response('', { status: 200 })
    if (url === streamUrl('cam_main_mjpeg')) return new Response('["ffmpeg:cam_main#video=mjpeg10"]')
    if (url === streamUrl('cam_sub_mjpeg')) return new Response('["ffmpeg:cam_sub#video%3Dmjpeg5"]')
    if (url === streamUrl('cam_main_mjpeg_m')) return new Response('', { status: 404 })
    if (url === streamUrl('cam_sub_mjpeg_m')) return new Response('["cam_sub"]')
    return new Response('["ffmpeg:cam_sub#video=mjpeg2"]')
  })
  ctx.settings.saveCameraSettings({ camera: 'cam', mode: 'always', fps: 10, light: 25, fpsMobile: 25, lightMobile: 12, sensitivity: 3, seconds: 60, orientation: 'landscape' })
  const control = createControl(ctx)
  await control.syncLiveFps(['cam'])
  const patches = ctx.calls.filter((c) => c.method === 'PATCH').map((c) => decodeURIComponent(c.url.replace('http://go2rtc:1984/api/streams?', '')))
  assert.deepEqual(patches, ['name=cam_sub_mjpeg&src=ffmpeg:cam_sub#video=mjpeg', 'name=cam_sub_mjpeg_m&src=ffmpeg:cam_sub#video=mjpeg12'])

  assert.match(ctx.logs.join('\n'), /Direct léger de cam : 25 images\/s \(go2rtc : HTTP 200\)/)
  assert.match(ctx.logs.join('\n'), /Direct léger \(téléphone\) de cam : 12 images\/s/)
  const count = ctx.calls.length
  await control.syncLiveFps(['cam'])
  assert.equal(ctx.calls.length, count)
  ctx.time.advance(60_000)
  await control.syncLiveFps(['cam'])
  assert.ok(ctx.calls.length > count)
})

test('syncLiveFps : une caméra déjà en portrait a ses flux 4K réduits à 2040 points de haut', async () => {
  // les flux de la page invité sont à 2 images/s (défaut), les autres à 25
  let capped = false
  const ctx = testContext((url, init) => {
    if (init?.method === 'PATCH') return new Response('', { status: 200 })
    return new Response(`["ffmpeg:x#video=mjpeg${url.includes('guest') ? 2 : 25}${capped && url.includes('_main_') ? '#height=2040' : ''}"]`)
  })
  ctx.settings.saveCameraSettings({ camera: 'cam', mode: 'always', fps: 25, light: 25, fpsMobile: 25, lightMobile: 25, sensitivity: 3, seconds: 60, orientation: 'upright' })
  const control = createControl(ctx)
  const patches = () => ctx.calls.filter((c) => c.method === 'PATCH').map((c) => decodeURIComponent(c.url.replace('http://go2rtc:1984/api/streams?', '')))
  // la bonne cadence mais pas la hauteur : les trois flux 4K sont repris, pas les légers
  await control.syncLiveFps(['cam'])
  assert.deepEqual(patches(), [
    'name=cam_main_mjpeg&src=ffmpeg:cam_main#video=mjpeg#height=2040',
    'name=cam_main_mjpeg_m&src=ffmpeg:cam_main#video=mjpeg#height=2040',
    'name=cam_guest_main_mjpeg&src=ffmpeg:cam_main#video=mjpeg2#height=2040',
  ])
  // déjà réduits : rien à faire
  capped = true
  ctx.calls.length = 0
  control.resetLiveFpsCheck()
  await control.syncLiveFps(['cam'])
  assert.deepEqual(patches(), [])
  // redevenue paysage : la réduction est retirée
  ctx.settings.saveCameraSettings({ camera: 'cam', mode: 'always', fps: 25, light: 25, fpsMobile: 25, lightMobile: 25, sensitivity: 3, seconds: 60, orientation: 'landscape' })
  control.resetLiveFpsCheck()
  await control.syncLiveFps(['cam'])
  assert.deepEqual(patches(), [
    'name=cam_main_mjpeg&src=ffmpeg:cam_main#video=mjpeg',
    'name=cam_main_mjpeg_m&src=ffmpeg:cam_main#video=mjpeg',
    'name=cam_guest_main_mjpeg&src=ffmpeg:cam_main#video=mjpeg2',
  ])
})

test('syncLiveFps : go2rtc qui refuse ou ne répond pas est réessayé sans attendre une minute', async () => {
  let mode: 'refuse' | 'muet' | 'bon' = 'refuse'
  const ctx = testContext((_url, init) => {
    if (mode === 'muet') throw new Error('hors ligne')
    if (init?.method === 'PATCH') return new Response('', { status: mode === 'refuse' ? 500 : 200 })
    return new Response('["x#video=mjpeg3"]')
  })
  const control = createControl(ctx)
  await control.syncLiveFps(['cam'])
  assert.ok(ctx.logs.some((line) => /HTTP 500/.test(line)))
  const first = ctx.calls.length
  // L'échec a effacé la mémoire de la vérification : le tour suivant recommence.
  await control.syncLiveFps(['cam'])
  assert.ok(ctx.calls.length > first)
  mode = 'muet'
  control.resetLiveFpsCheck()
  await control.syncLiveFps(['cam'])
  mode = 'bon'
  control.resetLiveFpsCheck()
  const before = ctx.calls.length
  await control.syncLiveFps(['cam'])
  assert.ok(ctx.calls.length > before)
})

test('resetLiveFpsCheck : la prochaine vérification n\'attend pas', async () => {
  const ctx = testContext(() => new Response('["x#video=mjpeg25"]'))
  const control = createControl(ctx)
  await control.syncLiveFps(['cam'])
  const count = ctx.calls.length
  control.resetLiveFpsCheck()
  await control.syncLiveFps(['cam'])
  assert.equal(ctx.calls.length, count * 2)
})
