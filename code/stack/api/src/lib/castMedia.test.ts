import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { HlsPart, Upstream } from '../services/liveService.ts'
import { withServer } from '../testing/helpers.ts'
import { createCastMedia, type CastMediaOptions } from './castMedia.ts'

const TOKEN = 'a'.repeat(32)
const MASTER = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=192000\nhls/playlist.m3u8?id=Ab12'

const upstream = (body: ReadableStream<Uint8Array> | null, status = 200): Upstream => ({ status, contentType: 'video/mp4', body })
const text = (content: string) => new Response(content).body

const setup = (overrides: Partial<CastMediaOptions> = {}) => {
  const revoked = new AbortController()
  const sessions = new Set<string>()
  const asked: (HlsPart | undefined)[] = []
  const handler = createCastMedia({
    allowedHost: '127.0.0.1',
    cast: { open: (token) => (token === TOKEN && !revoked.signal.aborted ? { camera: 'a', signal: revoked.signal, sessions } : null) },
    hls: async (_camera, _signal, part) => {
      asked.push(part)
      return upstream(text(part ? part.file : MASTER))
    },
    ...overrides,
  })
  return { handler, revoked, sessions, asked }
}

test('la liste maîtresse puis ses morceaux, avec CORS ; l’adresse demandée à go2rtc est reconstruite', async () => {
  const { handler, asked } = setup()
  await withServer(handler, async (url) => {
    const base = `${url}/cast/${TOKEN}`
    const master = await fetch(`${base}/stream.m3u8`)
    assert.equal(master.status, 200)
    assert.equal(master.headers.get('content-type'), 'application/x-mpegURL')
    assert.equal(master.headers.get('access-control-allow-origin'), '*')
    assert.equal(master.headers.get('cache-control'), 'no-store')
    assert.equal(await master.text(), MASTER)
    assert.equal(await (await fetch(`${base}/hls/playlist.m3u8?id=Ab12`)).text(), 'playlist.m3u8')
    assert.equal((await fetch(`${base}/hls/init.mp4?id=Ab12`)).headers.get('content-type'), 'video/mp4')
    const segment = await fetch(`${base}/hls/segment.m4s?id=Ab12&n=7`)
    assert.equal(segment.headers.get('content-type'), 'video/iso.segment')
    assert.equal(await segment.text(), 'segment.m4s')
    assert.deepEqual(asked, [undefined, { file: 'playlist.m3u8', id: 'Ab12', n: undefined }, { file: 'init.mp4', id: 'Ab12', n: undefined }, { file: 'segment.m4s', id: 'Ab12', n: '7' }])
    const head = await fetch(`${base}/stream.m3u8`, { method: 'HEAD' })
    assert.equal(head.status, 200)
    const options = await fetch(`${base}/stream.m3u8`, { method: 'OPTIONS' })
    assert.equal(options.status, 204)
    assert.equal(options.headers.get('access-control-allow-origin'), '*')
    assert.equal(asked.length, 4)
  })
})

test('rien d’autre n’est routé : autres chemins, requêtes, méthodes, mauvais jeton, liste inconnue', async () => {
  const { handler, sessions, asked } = setup()
  sessions.add('Ab12')
  await withServer(handler, async (url) => {
    const base = `/cast/${TOKEN}`
    const paths = [
      '/',
      '/direct',
      '/cast',
      base,
      `${base}.mp4`,
      `${base}/stream.m3u8?src=autre`,
      `${base}/hls/playlist.m3u8`,
      `${base}/hls/playlist.m3u8?id=Ab12&src=autre`,
      `${base}/hls/playlist.m3u8?id=autre`,
      `${base}/hls/init.mp4?id=../x`,
      `${base}/hls/segment.m4s?id=Ab12`,
      `${base}/hls/segment.m4s?id=Ab12&n=-1`,
      `${base}/hls/autre.m3u8?id=Ab12`,
      `/cast/${'b'.repeat(32)}/stream.m3u8`,
    ]
    for (const path of paths) assert.equal((await fetch(`${url}${path}`)).status, 404, path)
    assert.equal((await fetch(`${url}${base}/stream.m3u8`, { method: 'POST' })).status, 404)
    assert.equal(asked.length, 0)
  })
})

test('une autre adresse que celle de la télé est coupée sans réponse', async () => {
  await withServer(setup({ allowedHost: '192.168.1.97' }).handler, async (url) => {
    await assert.rejects(fetch(`${url}/cast/${TOKEN}/stream.m3u8`, { headers: { 'X-Forwarded-For': '192.168.1.97' } }))
  })
})

test('go2rtc muet, caméra sans flux, en erreur ou liste sans identifiant : 502', async () => {
  const answers: CastMediaOptions['hls'][] = [
    async () => {
      throw new Error('réseau')
    },
    async () => null,
    async () => upstream(text('erreur'), 500),
    async () => upstream(null),
    async () => upstream(text('#EXTM3U')),
    // le corps qu'on abandonne peut refuser de se fermer
    async () => upstream(new ReadableStream({ cancel: () => Promise.reject(new Error('déjà fermé')) }), 500),
  ]
  for (const hls of answers)
    await withServer(setup({ hls }).handler, async (url) => {
      assert.equal((await fetch(`${url}/cast/${TOKEN}/stream.m3u8`)).status, 502)
    })
})

test('la révocation du jeton coupe la demande en cours, puis tout répond 404', async () => {
  const answers = [
    // la demande à go2rtc est abandonnée
    (signal: AbortSignal) => new Promise<Upstream>((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('abandon')))),
    // go2rtc a répondu juste avant la révocation
    (signal: AbortSignal) => new Promise<Upstream>((resolve) => signal.addEventListener('abort', () => resolve(upstream(text(MASTER))))),
  ]
  for (const answer of answers) {
    let started = () => {}
    const running = new Promise<void>((resolve) => (started = resolve))
    const { handler, revoked } = setup({
      hls: (_camera, signal) => {
        started()
        return answer(signal)
      },
    })
    await withServer(handler, async (url) => {
      const pending = fetch(`${url}/cast/${TOKEN}/stream.m3u8`)
      await running
      revoked.abort()
      assert.equal((await pending).status, 404)
      assert.equal((await fetch(`${url}/cast/${TOKEN}/stream.m3u8`)).status, 404)
    })
  }
})
