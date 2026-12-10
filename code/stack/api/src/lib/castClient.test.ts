import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { duplexPair, type Duplex } from 'node:stream'
import { test } from 'node:test'
import { createServer } from 'node:tls'
import { selfSignedIdentity } from '../testing/certificate.ts'
import { createCastClient, decodeMessage, encodeMessage, NS_CONNECTION, NS_HEARTBEAT, NS_MEDIA, NS_RECEIVER, type CastClientOptions, type CastMessage } from './castClient.ts'

const URL_ = 'http://192.168.1.139:8083/cast/jeton-secret/stream.m3u8'

type Sent = Record<string, unknown> & { type: string }

/** Un faux Chromecast au bout d'une paire de flux : ce qu'il reçoit, et de quoi répondre. */
const fakeTv = (options: Partial<CastClientOptions> = {}) => {
  const [mine, theirs] = duplexPair()
  const received: (CastMessage & { body: Sent })[] = []
  const waiting: (() => void)[] = []
  let buffer = Buffer.alloc(0)
  theirs.on('data', (chunk: Buffer) => {
    buffer = Buffer.concat([buffer, chunk])
    while (buffer.length >= 4 && buffer.length >= 4 + buffer.readUInt32BE(0)) {
      const size = buffer.readUInt32BE(0)
      const message = decodeMessage(buffer.subarray(4, 4 + size))
      buffer = buffer.subarray(4 + size)
      received.push({ ...message, body: JSON.parse(message.payload) as Sent })
    }
    waiting.splice(0).forEach((wake) => wake())
  })
  const client = createCastClient({
    host: 'tele',
    connect: (_host, _port, ready): Duplex => {
      setImmediate(ready)
      return mine
    },
    ...options,
  })
  const next = async (type: string): Promise<CastMessage & { body: Sent }> => {
    for (;;) {
      const found = received.find((message) => message.body.type === type)
      if (found) return found
      await new Promise<void>((resolve) => waiting.push(resolve))
    }
  }
  const frame = (namespace: string, payload: unknown, source = 'receiver-0') =>
    encodeMessage({ source, destination: 'sender-0', namespace, payload: typeof payload === 'string' ? payload : JSON.stringify(payload) })
  const reply = (namespace: string, payload: unknown, source?: string) => theirs.write(frame(namespace, payload, source))
  const status = (applications?: unknown[]) => reply(NS_RECEIVER, { type: 'RECEIVER_STATUS', status: { applications } })
  const media = (state: Record<string, unknown>) => reply(NS_MEDIA, { type: 'MEDIA_STATUS', status: [state] })
  const launched = { appId: 'CC1AD845', sessionId: 's1', transportId: 't1' }
  return { client, theirs, received, next, reply, frame, status, media, launched }
}

const playing = async (options: Partial<CastClientOptions> = {}) => {
  const tv = fakeTv(options)
  let ended = 0
  const promise = tv.client.play(URL_, 'cam', () => {
    ended += 1
  })
  await tv.next('LAUNCH')
  tv.status([tv.launched])
  await tv.next('LOAD')
  tv.media({ playerState: 'BUFFERING' })
  const session = await promise
  return { ...tv, session, ended: () => ended }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

test('un message aller-retour, champs longs compris ; un protobuf faux est refusé', () => {
  const message = { source: 'a', destination: 'b', namespace: 'n', payload: 'é'.repeat(200) }
  assert.deepEqual(decodeMessage(encodeMessage(message).subarray(4)), message)
  assert.deepEqual(decodeMessage(Buffer.alloc(0)), { source: '', destination: '', namespace: '', payload: '' })
  assert.throws(() => decodeMessage(Buffer.from([0x08, 0x80])), /bad message/)
  assert.throws(() => decodeMessage(Buffer.from([0x09])), /bad message/)
})

test('lancement : connexion, lecteur standard, vidéo en direct ; puis arrêt', async () => {
  const tv = fakeTv()
  const promise = tv.client.play(URL_, 'voliere', () => assert.fail('pas de fin subie'))
  assert.equal((await tv.next('LAUNCH')).body.appId, 'CC1AD845')
  assert.equal(tv.received[0].namespace, NS_CONNECTION)
  // avant le lecteur : un autre type, aucun lecteur, un autre lecteur, un lecteur incomplet
  tv.reply(NS_RECEIVER, { type: 'AUTRE' })
  tv.reply(NS_RECEIVER, { type: 'RECEIVER_STATUS' })
  tv.status()
  tv.status([{ appId: 'netflix' }, { appId: 'CC1AD845' }])
  tv.status([{ appId: 'CC1AD845', sessionId: 's1' }])
  tv.reply(NS_HEARTBEAT, 'pas du json')
  tv.reply(NS_HEARTBEAT, 'null')
  tv.reply('autre', {})
  tv.status([tv.launched])
  const load = await tv.next('LOAD')
  assert.equal(load.destination, 't1')
  assert.deepEqual(load.body.media, { contentId: URL_, contentType: 'application/x-mpegURL', streamType: 'LIVE', metadata: { metadataType: 0, title: 'voliere' } })
  tv.reply(NS_MEDIA, { type: 'AUTRE' })
  tv.reply(NS_MEDIA, { type: 'MEDIA_STATUS' })
  tv.reply(NS_MEDIA, { type: 'MEDIA_STATUS', status: [] })
  tv.media({ playerState: 'IDLE' })
  tv.media({ playerState: 'PLAYING' })
  const session = await promise
  // la suite : la télé demande si on est là, un état de plus, et le lecteur toujours ouvert
  tv.reply(NS_HEARTBEAT, { type: 'PING' })
  assert.equal((await tv.next('PONG')).namespace, NS_HEARTBEAT)
  tv.media({ playerState: 'PLAYING' })
  tv.status([tv.launched])
  tv.reply(NS_CONNECTION, { type: 'AUTRE' })
  await settle()
  session.stop()
  session.stop()
  assert.equal((await tv.next('STOP')).body.sessionId, 's1')
  assert.equal(tv.received.filter((message) => message.body.type === 'STOP').length, 1)
})

test('les morceaux d’un message arrivent en plusieurs fois', async () => {
  const tv = fakeTv()
  const promise = tv.client.play(URL_, 'cam', () => undefined)
  await tv.next('LAUNCH')
  const bytes = tv.frame(NS_RECEIVER, { type: 'LAUNCH_ERROR' })
  tv.theirs.write(bytes.subarray(0, 2))
  await settle()
  tv.theirs.write(bytes.subarray(2, 10))
  await settle()
  tv.theirs.write(bytes.subarray(10))
  await assert.rejects(promise, /launch refused/)
})

test('lancement raté : vidéo refusée, lecteur fermé, connexion close, message illisible, délai', async () => {
  const cases: [RegExp, (tv: ReturnType<typeof fakeTv>) => void][] = [
    [/load failed/, (tv) => tv.reply(NS_MEDIA, { type: 'LOAD_FAILED' })],
    [/load failed/, (tv) => tv.reply(NS_MEDIA, { type: 'LOAD_CANCELLED' })],
    [/load failed/, (tv) => tv.reply(NS_MEDIA, { type: 'INVALID_REQUEST' })],
    [/playback ended/, (tv) => tv.media({ playerState: 'IDLE', idleReason: 'ERROR' })],
    [/receiver closed/, (tv) => tv.status([])],
    [/connection closed/, (tv) => tv.reply(NS_CONNECTION, { type: 'CLOSE' })],
    [/bad message/, (tv) => tv.theirs.write(Buffer.from([0, 0, 0, 1, 0x09]))],
    [/bad message/, (tv) => tv.theirs.write(Buffer.from([0xff, 0, 0, 0]))],
  ]
  for (const [expected, act] of cases) {
    const tv = fakeTv()
    const promise = tv.client.play(URL_, 'cam', () => assert.fail('pas de fin avant le début'))
    await tv.next('LAUNCH')
    tv.status([tv.launched])
    await tv.next('LOAD')
    act(tv)
    const error = await promise.then(
      () => assert.fail('devait échouer'),
      (reason: Error) => reason,
    )
    assert.match(error.message, expected)
    assert.doesNotMatch(error.message, /jeton/)
  }
  await assert.rejects(fakeTv({ timeoutMs: 10 }).client.play(URL_, 'cam', () => undefined), /timeout/)
})

test('une fois lancée, la fin subie prévient : autre application, fin de lecture, connexion', async () => {
  const ends: ((tv: Awaited<ReturnType<typeof playing>>) => void)[] = [
    (tv) => tv.status([{ appId: 'netflix', sessionId: 's2' }]),
    (tv) => tv.media({ playerState: 'IDLE', idleReason: 'CANCELLED' }),
    (tv) => tv.reply(NS_CONNECTION, { type: 'CLOSE' }),
    (tv) => tv.theirs.end(),
  ]
  for (const act of ends) {
    const tv = await playing()
    act(tv)
    await settle()
    assert.equal(tv.ended(), 1)
    tv.session.stop()
  }
})

test('le battement : un PING régulier, et la connexion muette est perdue', async () => {
  const tv = await playing({ heartbeatMs: 10 })
  await tv.next('PING')
  await new Promise((resolve) => setTimeout(resolve, 150))
  assert.equal(tv.ended(), 1)
})

test('la connexion par défaut est en TLS, sans vérifier le certificat ; refusée : échec', async () => {
  const server = createServer(selfSignedIdentity(), (socket) => socket.resume().end())
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  await assert.rejects(createCastClient({ host: '127.0.0.1', port }).play(URL_, 'cam', () => undefined), /connection/)
  await new Promise((resolve) => server.close(resolve))
  await assert.rejects(createCastClient({ host: '127.0.0.1', port }).play(URL_, 'cam', () => undefined), /connection error/)
})

test('un son pour l\'enceinte : type de média donné, volume mis au maximum une fois le lecteur lancé, puis remis comme avant à la fin', async () => {
  const tv = fakeTv()
  let ended = 0
  const promise = tv.client.play(URL_, 'Alarme', () => void (ended += 1), { contentType: 'audio/wav', streamType: 'BUFFERED', volume: 1 })
  // L'état est demandé d'abord : le volume du moment (0,3) est noté, puis le lecteur est lancé.
  await tv.next('GET_STATUS')
  assert.equal(tv.received.some((message) => message.body.type === 'LAUNCH'), false)
  tv.reply(NS_RECEIVER, { type: 'RECEIVER_STATUS', status: { volume: { level: 0.3 } } })
  await tv.next('LAUNCH')
  assert.equal(tv.received.some((message) => message.body.type === 'SET_VOLUME'), false)
  tv.status([tv.launched])
  const setting = await tv.next('SET_VOLUME')
  assert.deepEqual(setting.body.volume, { level: 1, muted: false })
  const load = await tv.next('LOAD')
  assert.deepEqual(load.body.media, { contentId: URL_, contentType: 'audio/wav', streamType: 'BUFFERED', metadata: { metadataType: 0, title: 'Alarme' } })
  tv.media({ playerState: 'PLAYING' })
  await promise
  tv.media({ playerState: 'IDLE', idleReason: 'FINISHED' })
  await settle()
  assert.equal(ended, 1)
  const volumes = tv.received.filter((message) => message.body.type === 'SET_VOLUME').map((message) => message.body.volume)
  assert.deepEqual(volumes, [{ level: 1, muted: false }, { level: 0.3, muted: false }])
})

test('un son en boucle recommence à chaque fin, et s\'arrête sur un ordre vocal (autre raison qu\'une fin)', async () => {
  const tv = fakeTv()
  let ended = 0
  const promise = tv.client.play(URL_, 'Alarme', () => void (ended += 1), { contentType: 'audio/wav', streamType: 'BUFFERED', loop: true })
  await tv.next('LAUNCH')
  tv.status([tv.launched])
  await tv.next('LOAD')
  tv.media({ playerState: 'PLAYING' })
  await promise
  const loads = () => tv.received.filter((message) => message.body.type === 'LOAD').length
  tv.media({ playerState: 'IDLE', idleReason: 'FINISHED' })
  await settle()
  assert.equal(loads(), 2)
  assert.equal(ended, 0)
  tv.media({ playerState: 'IDLE', idleReason: 'FINISHED' })
  await settle()
  assert.equal(loads(), 3)
  tv.media({ playerState: 'IDLE', idleReason: 'CANCELLED' })
  await settle()
  assert.equal(loads(), 3)
  assert.equal(ended, 1)
})

test('un son pour l\'enceinte : un état sans rien dedans, rien n\'est remis', async () => {
  const tv = fakeTv()
  const promise = tv.client.play(URL_, 'Alarme', () => undefined, { contentType: 'audio/wav', streamType: 'BUFFERED', volume: 1 })
  await tv.next('GET_STATUS')
  tv.reply(NS_RECEIVER, { type: 'RECEIVER_STATUS' })
  await tv.next('LAUNCH')
  tv.status([tv.launched])
  await tv.next('LOAD')
  tv.media({ playerState: 'PLAYING' })
  const session = await promise
  session.stop()
  await settle()
  assert.equal(tv.received.filter((message) => message.body.type === 'SET_VOLUME').length, 1)
})

test('un son pour l\'enceinte : sans volume lu dans son état, rien n\'est remis', async () => {
  const tv = fakeTv()
  const promise = tv.client.play(URL_, 'Alarme', () => undefined, { contentType: 'audio/wav', streamType: 'BUFFERED', volume: 1 })
  await tv.next('GET_STATUS')
  tv.reply(NS_RECEIVER, { type: 'RECEIVER_STATUS', status: {} })
  await tv.next('LAUNCH')
  tv.status([tv.launched])
  await tv.next('LOAD')
  tv.media({ playerState: 'PLAYING' })
  const session = await promise
  session.stop()
  await settle()
  assert.equal(tv.received.filter((message) => message.body.type === 'SET_VOLUME').length, 1)
})
