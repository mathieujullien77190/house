import assert from 'node:assert/strict'
import { once } from 'node:events'
import { writeFileSync } from 'node:fs'
import http from 'node:http'
import http2 from 'node:http2'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { PassThrough, Readable } from 'node:stream'
import { test } from 'node:test'
import { createAppServer, createRelay, stopServer } from './server.ts'
import { listen, withTempDir } from './testing/helpers.ts'

const app: http.RequestListener = (_req, res) => void res.end('ok')

/** Répond ce que la requête relayée porte : méthode, chemin, en-têtes, corps et adresse de la connexion. */
const echo: http.RequestListener = (req, res) => {
  let body = ''
  req.on('data', (chunk: Buffer) => (body += chunk.toString()))
  req.on('end', () => {
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ method: req.method, url: req.url, headers: req.headers, body, peer: req.socket.remoteAddress }))
  })
}

interface Echoed {
  method: string
  url: string
  headers: Record<string, string>
  body: string
  peer: string
}

/** Un relais HTTP/1.1 vers `inner` : l'adresse du relais, de quoi tout fermer. */
const relayTo = async (inner: http.RequestListener) => {
  const backend = await listen(inner)
  const front = await listen(createRelay(() => Number(new URL(backend.url).port), new http.Agent({ keepAlive: false })))
  return {
    url: front.url,
    close: async () => {
      await front.close()
      await backend.close()
    },
  }
}

test('sans certificat, le serveur est en HTTP et répond', async () => {
  const server = createAppServer({ tls: null }, app)
  assert.ok(server instanceof http.Server)
  await new Promise<void>((done) => server.listen(0, done))
  try {
    const { port } = (server as http.Server).address() as AddressInfo
    assert.equal(await (await fetch(`http://127.0.0.1:${port}`)).text(), 'ok')
  } finally {
    server.closeAllConnections()
    await new Promise<void>((done) => server.close(() => done()))
  }
})

test('avec un certificat : HTTP/2 avec le certificat et la clé lus, chaque requête relayée vers Express sur 127.0.0.1', async (t) => {
  await withTempDir(async (dir) => {
    const cert = join(dir, 'cert.pem')
    const key = join(dir, 'key.pem')
    writeFileSync(cert, 'CERTIFICAT')
    writeFileSync(key, 'CLE')
    // Un serveur HTTP/2 en clair à la place du serveur TLS : le relais est le même, sans vrai certificat.
    const front = http2.createServer()
    front.on('connection', (socket) => front.emit('secureConnection', socket))
    const create = t.mock.method(http2, 'createSecureServer', () => front as unknown as http2.Http2SecureServer)
    const server = createAppServer({ tls: { cert, key } }, echo)
    const options = create.mock.calls[0].arguments[0] as http2.SecureServerOptions
    assert.equal(String(options.cert), 'CERTIFICAT')
    assert.equal(String(options.key), 'CLE')
    assert.equal(options.allowHTTP1, true)

    await new Promise<void>((done) => server.listen(0, done))
    const { port } = front.address() as AddressInfo
    const session = http2.connect(`http://127.0.0.1:${port}`)
    try {
      const stream = session.request({ ':path': '/x?y=1', 'x-forwarded-for': '6.6.6.6', 'x-forwarded-host': 'ailleurs' })
      let text = ''
      stream.on('data', (chunk: Buffer) => (text += chunk.toString()))
      const [headers] = (await once(stream, 'response')) as [http2.IncomingHttpHeaders]
      await once(stream, 'end')
      assert.equal(headers[':status'], 200)
      assert.equal(headers['content-type'], 'application/json')
      const seen = JSON.parse(text) as Echoed
      assert.equal(seen.url, '/x?y=1')
      assert.equal(seen.peer, '127.0.0.1')
      assert.equal(seen.headers.host, `127.0.0.1:${port}`)
      // Le serveur écoute en IPv4 et IPv6 : l'adresse IPv4 du client peut s'écrire ::ffff:127.0.0.1.
      assert.match(seen.headers['x-forwarded-for'], /^(::ffff:)?127\.0\.0\.1$/)
      assert.equal(seen.headers['x-forwarded-proto'], 'https')
      assert.equal(seen.headers['x-forwarded-host'], undefined)
    } finally {
      // Une connexion encore ouverte est coupée par l'arrêt, qui ne l'attend pas.
      const closed = once(session, 'close')
      server.closeAllConnections()
      await closed
      await new Promise<void>((done) => server.close(done))
    }
  })
})

test('le relais HTTP/1.1 recopie la requête et son corps, l’hôte reçu, et remplace les X-Forwarded-* par les siens', async () => {
  const relay = await relayTo(echo)
  try {
    const response = await fetch(`${relay.url}/ordre`, { method: 'POST', body: 'corps', headers: { 'x-forwarded-for': '6.6.6.6', 'x-forwarded-proto': 'http' } })
    assert.equal(response.status, 200)
    const seen = (await response.json()) as Echoed
    assert.deepEqual([seen.method, seen.url, seen.body], ['POST', '/ordre', 'corps'])
    assert.equal(seen.headers.host, new URL(relay.url).host)
    assert.equal(seen.headers['x-forwarded-for'], '127.0.0.1')
    assert.equal(seen.headers['x-forwarded-proto'], 'https')
  } finally {
    await relay.close()
  }
})

test('une réponse coupée par Express coupe aussi le client', async () => {
  const relay = await relayTo((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/plain' })
    res.write('début')
    setTimeout(() => res.destroy(), 20)
  })
  try {
    const response = await fetch(relay.url)
    assert.equal(response.status, 200)
    await assert.rejects(response.text())
  } finally {
    await relay.close()
  }
})

test('le client parti, la requête relayée est coupée', async () => {
  let left: () => void = () => undefined
  const gone = new Promise<void>((done) => (left = done))
  const relay = await relayTo((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/plain' })
    res.write('flux')
    res.on('close', () => left())
  })
  try {
    const request = http.get(relay.url, (response) => response.once('data', () => request.destroy()))
    request.on('error', () => undefined)
    await gone
  } finally {
    await relay.close()
  }
})

test('Express injoignable : 502', async () => {
  const closed = await listen(app)
  const port = Number(new URL(closed.url).port)
  await closed.close()
  const front = await listen(createRelay(() => port, new http.Agent({ keepAlive: false })))
  try {
    assert.equal((await fetch(front.url)).status, 502)
  } finally {
    await front.close()
  }
})

/** Joue le relais sans réseau : la requête relayée est un faux, la réponse arrive quand le test le décide. */
const fakeRelay = (t: { mock: { method: typeof test.mock.method } }) => {
  const upstream = new PassThrough()
  const calls: { options: http.RequestOptions; answer: (response: http.IncomingMessage) => void }[] = []
  t.mock.method(http, 'request', (options: http.RequestOptions, answer: (response: http.IncomingMessage) => void) => {
    calls.push({ options, answer })
    return upstream
  })
  const codes: number[] = []
  const client = Object.assign(new PassThrough(), {
    headersSent: false,
    writeHead: (code: number) => {
      client.headersSent = true
      codes.push(code)
      return client
    },
  })
  const req = Object.assign(Readable.from([]), { headers: { host: 'maison' }, socket: {}, method: 'GET', url: '/' })
  createRelay(() => 1, new http.Agent())(req as unknown as http.IncomingMessage, client as unknown as http.ServerResponse)
  const respond = (fields: { statusCode: number | undefined; complete: boolean }) => {
    const response = Object.assign(new PassThrough(), { headers: { 'content-type': 'text/plain', connection: 'close' }, ...fields })
    calls[0].answer(response as unknown as http.IncomingMessage)
    return response
  }
  return { upstream, calls, codes, client, respond }
}

test('le relais : sans adresse du client, X-Forwarded-For vide ; une réponse sans code devient 502 et, interrompue, coupe le client', async (t) => {
  const { calls, codes, client, respond } = fakeRelay(t)
  const headers = calls[0].options.headers as http.OutgoingHttpHeaders
  assert.deepEqual([headers.host, headers['x-forwarded-for']], ['maison', ''])
  const response = respond({ statusCode: undefined, complete: false })
  assert.deepEqual(codes, [502])
  response.destroy()
  await once(client, 'close')
  assert.equal(client.destroyed, true)
})

test('le relais : une réponse finie ne coupe rien, une erreur après l’en-tête coupe le client', async (t) => {
  const { upstream, codes, client, respond } = fakeRelay(t)
  const response = respond({ statusCode: 200, complete: true })
  response.end()
  await once(response, 'close')
  assert.deepEqual([codes, client.destroyed], [[200], false])
  upstream.emit('error', new Error('coupé'))
  assert.equal(client.destroyed, true)
})

test('l’arrêt coupe les connexions ouvertes puis quitte', () => {
  const steps: string[] = []
  const server = {
    close: (callback: () => void) => {
      steps.push('close')
      callback()
    },
    closeAllConnections: () => void steps.push('closeAll'),
  }
  stopServer(server, (code) => void steps.push(`exit ${code}`))
  assert.deepEqual(steps, ['close', 'exit 0', 'closeAll'])
})
