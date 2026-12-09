import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Upstream } from '../services/liveService.ts'
import { withServer } from '../testing/helpers.ts'
import { createCastMedia, type CastMediaOptions } from './castMedia.ts'

const TOKEN = 'a'.repeat(32)

const upstream = (body: ReadableStream<Uint8Array> | null, status = 200): Upstream => ({ status, contentType: 'video/mp4', body })
const text = (content: string) => new Response(content).body

const setup = (overrides: Partial<CastMediaOptions> = {}) => {
  const revoked = new AbortController()
  const handler = createCastMedia({
    allowedHost: '127.0.0.1',
    cast: { open: (token) => (token === TOKEN ? { camera: 'a', signal: revoked.signal } : null) },
    video: async () => upstream(text('video')),
    ...overrides,
  })
  return { handler, revoked }
}

test('la vidéo du jeton, en GET et HEAD ; la télé compte comme spectateur', async () => {
  const seen: string[] = []
  const { handler } = setup({
    viewers: {
      open: (camera) => {
        seen.push(`ouvert ${camera}`)
        return () => void seen.push('fermé')
      },
    },
  })
  await withServer(handler, async (url) => {
    const reply = await fetch(`${url}/cast/${TOKEN}.mp4`)
    assert.equal(reply.status, 200)
    assert.equal(reply.headers.get('content-type'), 'video/mp4')
    assert.equal(reply.headers.get('cache-control'), 'no-store')
    assert.equal(await reply.text(), 'video')
    const head = await fetch(`${url}/cast/${TOKEN}.mp4`, { method: 'HEAD' })
    assert.equal(head.status, 200)
    assert.equal(head.headers.get('content-type'), 'video/mp4')
    await new Promise((resolve) => setTimeout(resolve, 20))
    assert.deepEqual(seen, ['ouvert a', 'fermé'])
  })
})

test('rien d’autre n’est routé : autres chemins, autres méthodes, mauvais jeton', async () => {
  await withServer(setup().handler, async (url) => {
    const paths = ['/', '/welcome', '/direct', '/cast', `/cast/${TOKEN}`, `/cast/${TOKEN}.mp4?x=1`, `/cast/${'b'.repeat(32)}.mp4`]
    for (const path of paths) assert.equal((await fetch(`${url}${path}`)).status, 404, path)
    assert.equal((await fetch(`${url}/cast/${TOKEN}.mp4`, { method: 'POST' })).status, 404)
  })
})

test('une autre adresse que celle de la télé est coupée sans réponse', async () => {
  await withServer(setup({ allowedHost: '192.168.1.97' }).handler, async (url) => {
    await assert.rejects(fetch(`${url}/cast/${TOKEN}.mp4`, { headers: { 'X-Forwarded-For': '192.168.1.97' } }))
  })
})

test('go2rtc muet, caméra sans flux ou en erreur : 502', async () => {
  const videos: CastMediaOptions['video'][] = [
    async () => {
      throw new Error('réseau')
    },
    async () => null,
    async () => upstream(text('erreur'), 500),
    async () => upstream(null),
    // le corps qu'on abandonne peut refuser de se fermer
    async () => upstream(new ReadableStream({ cancel: () => Promise.reject(new Error('déjà fermé')) }), 500),
  ]
  for (const video of videos)
    await withServer(setup({ video }).handler, async (url) => {
      assert.equal((await fetch(`${url}/cast/${TOKEN}.mp4`)).status, 502)
    })
})

test('la révocation du jeton coupe la vidéo en cours et la demande à go2rtc', async () => {
  let asked: AbortSignal | undefined
  const { handler, revoked } = setup({
    video: async (_camera, signal) => {
      asked = signal
      return upstream(new ReadableStream({ start: (controller) => controller.enqueue(new Uint8Array([1])) }))
    },
  })
  await withServer(handler, async (url) => {
    const reply = await fetch(`${url}/cast/${TOKEN}.mp4`)
    const reader = reply.body?.getReader()
    assert.deepEqual((await reader?.read())?.value, new Uint8Array([1]))
    revoked.abort()
    await assert.rejects(async () => {
      while (!(await reader?.read())?.done);
      throw new Error('terminé')
    })
    // la fermeture côté serveur peut arriver après celle vue par le client
    await new Promise((resolve) => setTimeout(resolve, 20))
    assert.equal(asked?.aborted, true)
  })
})

test('une coupure de go2rtc en cours de route termine la vidéo', async () => {
  const body = new ReadableStream<Uint8Array>({
    start: (controller) => {
      controller.enqueue(new Uint8Array([1]))
      setTimeout(() => controller.error(new Error('coupé')), 10)
    },
  })
  await withServer(setup({ video: async () => upstream(body) }).handler, async (url) => {
    assert.equal((await (await fetch(`${url}/cast/${TOKEN}.mp4`)).arrayBuffer()).byteLength, 1)
  })
})
