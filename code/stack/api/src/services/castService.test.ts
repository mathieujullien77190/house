import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { CastClient } from '../lib/castClient.ts'
import { createCastService, UnknownCastCamera } from './castService.ts'

const fakeClient = () => {
  const calls: { url: string; title: string; onEnd: () => void; stopped: number }[] = []
  const state = { fail: false, delay: 0 }
  const client: CastClient = {
    play: async (url, title, onEnd) => {
      const call = { url, title, onEnd, stopped: 0 }
      calls.push(call)
      if (state.delay) await new Promise((resolve) => setTimeout(resolve, state.delay))
      if (state.fail) throw new Error('cast: timeout')
      return { stop: () => void (call.stopped += 1) }
    },
  }
  return { client, calls, state }
}

const fakeRecorder = () => {
  const recordings: { camera: string; stopped: number }[] = []
  const record = (camera: string) => {
    const recording = { camera, stopped: 0 }
    recordings.push(recording)
    return { read: async (file: string) => Buffer.from(`${camera} ${file}`), stop: () => void (recording.stopped += 1) }
  }
  return { record, recordings }
}

const service = (client: CastClient, maxMs?: number) =>
  createCastService({ client, record: fakeRecorder().record, hasCamera: (camera) => camera !== 'absente', mediaUrl: 'http://10.0.0.2:8083', maxMs })

const tokenOf = (url: string): string => /^http:\/\/10\.0\.0\.2:8083\/cast\/([\w-]{32})\/index\.m3u8$/.exec(url)?.[1] ?? assert.fail(url)

test('diffuser, remplacer, arrêter : le jeton vaut pour sa caméra et meurt avec elle', async () => {
  const { client, calls } = fakeClient()
  const cast = service(client)
  assert.deepEqual(cast.status(), { camera: null })
  assert.equal(cast.open('x'), null)
  assert.deepEqual(await cast.start('a'), { camera: 'a' })
  assert.equal(calls[0].title, 'a')
  const first = tokenOf(calls[0].url)
  const grant = cast.open(first)
  assert.equal(grant?.camera, 'a')
  assert.equal(cast.open('x'), null)
  assert.equal(cast.open('x'.repeat(32)), null)

  assert.deepEqual(await cast.start('b'), { camera: 'b' })
  assert.equal(calls[0].stopped, 1)
  assert.equal(grant?.signal.aborted, true)
  assert.equal(cast.open(first), null)
  const second = tokenOf(calls[1].url)
  assert.notEqual(second, first)
  // la fin d'une ancienne diffusion ne touche pas la nouvelle
  calls[0].onEnd()
  assert.deepEqual(cast.status(), { camera: 'b' })

  assert.deepEqual(await cast.stop(), { camera: null })
  assert.equal(calls[1].stopped, 1)
  assert.equal(cast.open(second), null)
  assert.deepEqual(await cast.stop(), { camera: null })
})

test('caméra inconnue, télé injoignable, télé passée à autre chose', async () => {
  const { client, calls, state } = fakeClient()
  const cast = service(client)
  await assert.rejects(cast.start('absente'), UnknownCastCamera)
  state.fail = true
  await assert.rejects(cast.start('a'), /timeout/)
  assert.deepEqual(cast.status(), { camera: null })
  assert.equal(cast.open(tokenOf(calls[0].url)), null)
  state.fail = false
  await cast.start('a')
  calls[1].onEnd()
  assert.deepEqual(cast.status(), { camera: null })
  assert.equal(cast.open(tokenOf(calls[1].url)), null)
})

test('la durée maximale arrête la diffusion, même pendant le lancement', async () => {
  const { client, calls, state } = fakeClient()
  const cast = service(client, 10)
  await cast.start('a')
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.deepEqual(cast.status(), { camera: null })
  assert.equal(calls[0].stopped, 1)
  state.delay = 30
  assert.deepEqual(await cast.start('a'), { camera: null })
  assert.equal(calls[1].stopped, 1)
})

test('la télé compte comme spectateur et la vidéo est fabriquée du lancement à la révocation', async () => {
  const { client, calls } = fakeClient()
  const { record, recordings } = fakeRecorder()
  const seen: string[] = []
  const cast = createCastService({
    client,
    record,
    hasCamera: () => true,
    mediaUrl: 'http://10.0.0.2:8083',
    viewers: {
      open: (camera) => {
        seen.push(`ouvert ${camera}`)
        return () => void seen.push(`fermé ${camera}`)
      },
    },
  })
  await cast.start('a')
  assert.equal((await cast.open(tokenOf(calls[0].url))?.read('index.m3u8'))?.toString(), 'a index.m3u8')
  assert.deepEqual(seen, ['ouvert a'])
  await cast.start('b')
  await cast.stop()
  assert.deepEqual(seen, ['ouvert a', 'fermé a', 'ouvert b', 'fermé b'])
  assert.deepEqual(recordings, [
    { camera: 'a', stopped: 1 },
    { camera: 'b', stopped: 1 },
  ])
})
