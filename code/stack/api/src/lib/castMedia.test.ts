import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withServer } from '../testing/helpers.ts'
import { createCastMedia, type CastMediaOptions } from './castMedia.ts'

const TOKEN = 'a'.repeat(32)

const setup = (overrides: Partial<CastMediaOptions> = {}, read?: (file: string) => Promise<Buffer | null>) => {
  const revoked = new AbortController()
  const asked: string[] = []
  const handler = createCastMedia({
    allowedHost: '127.0.0.1',
    cast: {
      open: (token) =>
        token === TOKEN && !revoked.signal.aborted
          ? {
              camera: 'a',
              signal: revoked.signal,
              read: async (file) => {
                asked.push(file)
                return read ? read(file) : Buffer.from(file)
              },
            }
          : null,
    },
    ...overrides,
  })
  return { handler, revoked, asked }
}

test('la liste et les segments de la diffusion, avec CORS', async () => {
  const { handler, asked } = setup()
  await withServer(handler, async (url) => {
    const base = `${url}/cast/${TOKEN}`
    const list = await fetch(`${base}/index.m3u8`)
    assert.equal(list.status, 200)
    assert.equal(list.headers.get('content-type'), 'application/x-mpegURL')
    assert.equal(list.headers.get('access-control-allow-origin'), '*')
    assert.equal(list.headers.get('cache-control'), 'no-store')
    assert.equal(await list.text(), 'index.m3u8')
    const segment = await fetch(`${base}/segment7.ts`)
    assert.equal(segment.headers.get('content-type'), 'video/mp2t')
    assert.equal(await segment.text(), 'segment7.ts')
    assert.equal((await fetch(`${base}/index.m3u8`, { method: 'HEAD' })).status, 200)
    const options = await fetch(`${base}/index.m3u8`, { method: 'OPTIONS' })
    assert.equal(options.status, 204)
    assert.equal(options.headers.get('access-control-allow-origin'), '*')
    assert.deepEqual(asked, ['index.m3u8', 'segment7.ts'])
  })
})

test('rien d’autre n’est routé : autres chemins, requêtes, méthodes, mauvais jeton', async () => {
  const { handler, asked } = setup()
  await withServer(handler, async (url) => {
    const base = `/cast/${TOKEN}`
    const paths = ['/', '/direct', '/cast', base, `${base}/index.m3u8?src=autre`, `${base}/autre.m3u8`, `${base}/segment.ts`, `${base}/segment1.mp4`, `${base}/../index.m3u8`, `/cast/${'b'.repeat(32)}/index.m3u8`]
    for (const path of paths) assert.equal((await fetch(`${url}${path}`)).status, 404, path)
    assert.equal((await fetch(`${url}${base}/index.m3u8`, { method: 'POST' })).status, 404)
    assert.equal(asked.length, 0)
  })
})

test('une autre adresse que celle de la télé est coupée sans réponse', async () => {
  await withServer(setup({ allowedHost: '192.168.1.97' }).handler, async (url) => {
    await assert.rejects(fetch(`${url}/cast/${TOKEN}/index.m3u8`, { headers: { 'X-Forwarded-For': '192.168.1.97' } }))
  })
})

test('un fichier indisponible, ou une diffusion arrêtée pendant la lecture : 404', async () => {
  await withServer(setup({}, async () => null).handler, async (url) => {
    assert.equal((await fetch(`${url}/cast/${TOKEN}/index.m3u8`)).status, 404)
  })
  let abort = () => {}
  const { handler, revoked } = setup({}, async () => {
    abort()
    return Buffer.from('trop tard')
  })
  abort = () => revoked.abort()
  await withServer(handler, async (url) => {
    assert.equal((await fetch(`${url}/cast/${TOKEN}/index.m3u8`)).status, 404)
  })
})

test('sans diffusion pour la télé, même l\'adresse autorisée n\'a rien : 404', async () => {
  await withServer(setup({ cast: null }).handler, async (url) => {
    assert.equal((await fetch(`${url}/cast/${TOKEN}/index.m3u8`)).status, 404)
  })
})

test('les sons de l\'enceinte : WAV servi à son adresse seulement, rien d\'autre ; la télé ne les a pas', async () => {
  const wav = Buffer.from('RIFFxxxx')
  const alarm = { host: '127.0.0.1', sound: (id: number) => (id === 1 ? wav : null) }
  await withServer(setup({ allowedHost: null, alarm }).handler, async (url) => {
    const sound = await fetch(`${url}/alarm/1.wav`)
    assert.equal(sound.status, 200)
    assert.equal(sound.headers.get('content-type'), 'audio/wav')
    assert.equal(Buffer.from(await sound.arrayBuffer()).toString(), 'RIFFxxxx')
    const head = await fetch(`${url}/alarm/1.wav`, { method: 'HEAD' })
    assert.deepEqual([head.status, head.headers.get('content-length')], [200, String(wav.length)])
    assert.equal((await fetch(`${url}/alarm/1.wav`, { method: 'OPTIONS' })).status, 204)
    for (const path of ['/alarm/2.wav', '/alarm/1.mp3', '/alarm/x.wav', '/alarm/1.wav/..', `/cast/${TOKEN}/index.m3u8`]) assert.equal((await fetch(`${url}${path}`)).status, 404, path)
    assert.equal((await fetch(`${url}/alarm/1.wav`, { method: 'POST' })).status, 404)
  })
  await withServer(setup({ allowedHost: '127.0.0.1', alarm: { host: '192.168.1.50', sound: () => wav } }).handler, async (url) => {
    await assert.rejects(fetch(`${url}/alarm/1.wav`).then((reply) => (reply.status === 200 ? Promise.resolve(reply) : Promise.reject(new Error(String(reply.status))))), /404/)
  })
})
