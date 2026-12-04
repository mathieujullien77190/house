import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { X509Certificate } from 'node:crypto'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { test, type TestContext } from 'node:test'
import tls from 'node:tls'
import { createSwitchClient, parsePorts, unchunk } from './switchClient.ts'
import { selfSignedIdentity } from '../testing/certificate.ts'

interface Call {
  method: string
  path: string
  cookie: string | undefined
  body: string
  headers: Record<string, string | number>
  options: Record<string, unknown>
}

type Answer = { status?: number; text?: string; cookies?: string[] } | Error | 'timeout' | 'cut'

/** La page poe_port_config.cgi : huit ports, le premier coupé. */
const page = (state: number[] = [0, 1, 1, 1, 1, 1, 1, 1], extra = ''): string =>
  `<script>var portConfig = {\n state:[${state.join(',')}${extra}],\n power:[0, 55, 120, 0, 0, 0, 0, 0],\n powerstatus:[1, 2, 2, 1, 1, 1, 1, 1],\n priority:[2, 2, 2, 2, 2, 2, 2, 2],\n powerlimit:[300, 300, 150, 300, 300, 300, 300, 300] };</script>`

/** Remplace http.request par un faux switch : `answer` décide de la réponse à chaque demande. */
const fakeSwitch = (t: TestContext, answer: (call: Call) => Answer) => {
  const calls: Call[] = []
  let running = 0
  let maxRunning = 0
  t.mock.method(http, 'request', (options: Record<string, unknown>, callback: (res: EventEmitter) => void) => {
    let body = ''
    const request = Object.assign(new EventEmitter(), {
      write: (chunk: string) => void (body += chunk),
      destroy: (error?: Error) => void (error && setImmediate(() => request.emit('error', error))),
      end: () => {
        const headers = options.headers as Record<string, string | number>
        const call: Call = {
          method: String(options.method),
          path: String(options.path),
          cookie: headers.Cookie as string | undefined,
          body,
          headers,
          options,
        }
        calls.push(call)
        running += 1
        maxRunning = Math.max(maxRunning, running)
        setImmediate(() => {
          running -= 1
          const reply = answer(call)
          if (reply === 'timeout') return void request.emit('timeout')
          if (reply instanceof Error) return void request.emit('error', reply)
          const res = Object.assign(new EventEmitter(), {
            statusCode: reply === 'cut' ? 200 : reply.status,
            complete: reply !== 'cut',
            headers: reply !== 'cut' && reply.cookies ? { 'set-cookie': reply.cookies } : {},
            setEncoding: () => undefined,
          })
          callback(res)
          if (reply === 'cut') return void res.emit('close')
          res.emit('data', reply.text ?? '')
          res.emit('end')
          res.emit('close')
        })
      },
    })
    return request
  })
  return { calls, maxRunning: () => maxRunning }
}

/** Le comportement d'un switch qui accepte le compte et garde l'état de ses ports. */
const workingSwitch = () => {
  let state = [0, 1, 1, 1, 1, 1, 1, 1]
  return (call: Call): Answer => {
    if (call.path === '/logon.cgi') return { status: 200, text: 'allow = 1', cookies: ['session=abc; path=/', 'autre=1'] }
    if (call.path === '/logout.cgi') return { status: 200, text: '' }
    if (call.path.startsWith('/poe_port_config.cgi?')) {
      const query = new URLSearchParams(call.path.split('?')[1])
      const bit = Number(query.get('selBit'))
      state = state.map((value, index) => ((bit >> index) & 1 ? Number(query.get('poe_status')) : value))
    }
    return { status: 200, text: page(state) }
  }
}

test('la page des ports est lue : état, puissance, priorité, limite', () => {
  const { statuses, priority, limit } = parsePorts(page([0, 1, 1, 1, 1, 1, 1, 1], ', 1, 1'))
  assert.equal(statuses.length, 8)
  assert.deepEqual(statuses[0], { port: 1, enabled: false, powered: false, watts: 0 })
  assert.deepEqual(statuses[1], { port: 2, enabled: true, powered: true, watts: 5.5 })
  assert.deepEqual(statuses[2], { port: 3, enabled: true, powered: true, watts: 12 })
  assert.deepEqual(priority, [2, 2, 2, 2, 2, 2, 2, 2])
  assert.deepEqual(limit.slice(0, 3), [300, 300, 150])
  assert.deepEqual(parsePorts('var portConfig = { state:[ ], power:[], powerstatus:[], priority:[], powerlimit:[] };').statuses, [])
})

test('une page inattendue est refusée', () => {
  assert.throws(() => parsePorts('<html>login</html>'), /page PoE inattendue/)
  assert.throws(() => parsePorts('var portConfig = { state:[1] };'), /champ power introuvable/)
})

test('lire les ports : connexion, lecture, déconnexion, avec le cookie du switch', async (t) => {
  const fake = fakeSwitch(t, workingSwitch())
  const client = createSwitchClient({ url: 'http://192.168.1.33', user: 'admin', password: 'pw' })
  const ports = await client.ports()
  assert.equal(ports.length, 8)
  assert.deepEqual(
    fake.calls.map((call) => [call.method, call.path, call.cookie]),
    [
      ['POST', '/logon.cgi', undefined],
      ['GET', '/poe_port_config.cgi', 'session=abc; autre=1'],
      ['GET', '/logout.cgi', 'session=abc; autre=1'],
    ],
  )
  assert.equal(fake.calls[0].body, 'username=admin&password=pw&logon=Login')
  assert.equal(fake.calls[0].headers['Content-Type'], 'application/x-www-form-urlencoded')
  assert.equal(fake.calls[0].headers['Content-Length'], fake.calls[0].body.length)
  assert.equal(fake.calls[1].headers['Content-Length'], undefined)
  assert.equal(fake.calls[0].options.port, 80)
})

test('un port explicite dans l’adresse du switch est respecté', async (t) => {
  const fake = fakeSwitch(t, workingSwitch())
  await createSwitchClient({ url: 'http://192.168.1.33:8081', user: 'a', password: 'b' }).ports()
  assert.equal(fake.calls[0].options.port, '8081')
})

test('changer le PoE d’un port renvoie les réglages du port et relit son état', async (t) => {
  const fake = fakeSwitch(t, workingSwitch())
  const client = createSwitchClient({ url: 'http://192.168.1.33', user: 'a', password: 'b' })
  // port 1 : limite 30 W (classe 4) ; port 3 : 15 W (réglage manuel)
  const first = await client.setPoe(1, true)
  assert.deepEqual(first, { port: 1, enabled: true, powered: false, watts: 0 })
  const third = await client.setPoe(3, false)
  assert.equal(third.enabled, false)
  const changes = fake.calls
    .filter((call) => call.path.includes('poe_status'))
    .map((call) => Object.fromEntries(new URLSearchParams(call.path.split('?')[1])))
  assert.deepEqual(changes, [
    { poe_status: '1', poe_priority: '2', power_limit: '4', power_limit_value: '30', selBit: '1' },
    { poe_status: '0', poe_priority: '2', power_limit: '5', power_limit_value: '15', selBit: '4' },
  ])
})

test('un port qui ne change pas d’état est une erreur, et la session est fermée quand même', async (t) => {
  const fake = fakeSwitch(t, (call) => {
    if (call.path === '/logon.cgi') return { text: 'allow = 1', cookies: ['s=1'] }
    return { text: page() }
  })
  const client = createSwitchClient({ url: 'http://192.168.1.33', user: 'a', password: 'b' })
  await assert.rejects(() => client.setPoe(2, false), /le port 2 n'a pas changé d'état/)
  assert.equal(fake.calls.at(-1)?.path, '/logout.cgi')
})

test('après un refus de connexion, le switch n’est pas dérangé pendant une minute', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 })
  let accept = false
  const fake = fakeSwitch(t, (call) => (call.path === '/logon.cgi' ? { text: accept ? 'allow = 1' : 'allow = 0' } : { text: page() }))
  const client = createSwitchClient({ url: 'http://192.168.1.33', user: 'a', password: 'b' })
  await assert.rejects(() => client.ports(), /connexion refusée/)
  assert.equal(fake.calls.length, 1)
  await assert.rejects(() => client.ports(), /connexion refusée/)
  assert.equal(fake.calls.length, 1)
  t.mock.timers.tick(60_000)
  accept = true
  assert.equal((await client.ports()).length, 8)
})

/** Fait avancer les temporisations simul�es jusqu'� la fin de l'op�ration (les pauses entre deux essais de d�connexion). */
const settle = async <T>(t: TestContext, work: Promise<T>): Promise<T> => {
  let done = false
  const finished = work.finally(() => void (done = true))
  while (!done) {
    await new Promise((resolve) => setImmediate(resolve))
    t.mock.timers.tick(1_000)
  }
  return finished
}

test('la d�connexion est r�essay�e : r�ussie au premier coup, �chec puis r�ussite, trois �checs sans erreur', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let logouts = 0
  let failures = 0
  const fake = fakeSwitch(t, (call) => {
    if (call.path === '/logon.cgi') return { text: 'allow = 1', cookies: ['s=1'] }
    if (call.path === '/logout.cgi') {
      logouts += 1
      return logouts <= failures ? new Error('ECONNRESET') : { text: '' }
    }
    return { text: page() }
  })
  const client = createSwitchClient({ url: 'http://192.168.1.33', user: 'a', password: 'b' })
  const countLogouts = () => fake.calls.filter((call) => call.path === '/logout.cgi').length

  assert.equal((await settle(t, client.ports())).length, 8)
  assert.equal(countLogouts(), 1)

  logouts = 0
  failures = 1
  assert.equal((await settle(t, client.ports())).length, 8)
  assert.equal(countLogouts(), 3)

  logouts = 0
  failures = 99
  assert.equal((await settle(t, client.ports())).length, 8)
  assert.equal(countLogouts(), 6)
})

test('une panne du switch : pas de réponse, erreur réseau, réponse coupée ; la déconnexion qui échoue est ignorée', async (t) => {
  let failure: Answer = 'timeout'
  fakeSwitch(t, (call) =>
    call.path === '/logon.cgi' ? failure : call.path === '/logout.cgi' ? new Error('plus de session') : { text: page() },
  )
  const client = createSwitchClient({ url: 'http://192.168.1.33', user: 'a', password: 'b' })
  await assert.rejects(() => client.ports(), /pas de réponse/)
  failure = new Error('ECONNRESET')
  await assert.rejects(() => client.ports(), /ECONNRESET/)
  failure = 'cut'
  await assert.rejects(() => client.ports(), /réponse coupée/)
  // une réponse sans cookie ni statut est acceptée si la page dit allow = 1
  t.mock.timers.enable({ apis: ['setTimeout'] })
  failure = { text: 'allow = 1' }
  assert.equal((await settle(t, client.ports())).length, 8)
})

test('les opérations passent une par une', async (t) => {
  const fake = fakeSwitch(t, workingSwitch())
  const client = createSwitchClient({ url: 'http://192.168.1.33', user: 'a', password: 'b' })
  const results = await Promise.all([client.ports(), client.ports(), client.setPoe(2, true)])
  assert.equal(results.length, 3)
  assert.equal(fake.maxRunning(), 1)
  // chaque session est complète avant que la suivante ne commence
  const paths = fake.calls.map((call) => call.path)
  assert.deepEqual(paths.slice(0, 3), ['/logon.cgi', '/poe_port_config.cgi', '/logout.cgi'])
  assert.deepEqual(paths.slice(3, 6), ['/logon.cgi', '/poe_port_config.cgi', '/logout.cgi'])
})

test('une opération qui échoue ne bloque pas les suivantes', async (t) => {
  fakeSwitch(t, (call) => (call.path === '/logon.cgi' ? { text: 'allow = 0' } : { text: page() }))
  const client = createSwitchClient({ url: 'http://192.168.1.33', user: 'a', password: 'b' })
  const first = client.ports()
  const second = client.ports()
  await assert.rejects(first, /connexion refusée/)
  await assert.rejects(second, /connexion refusée/)
})

test('le corps d’une réponse découpée (chunked) est recollé ; coupé ou illisible : null', () => {
  assert.equal(unchunk(Buffer.from('4;ext=1\r\nabcd\r\n2\r\nef\r\n0\r\n\r\n'))?.toString(), 'abcdef')
  assert.equal(unchunk(Buffer.from('4\r\nabcd\r\n')), null)
  assert.equal(unchunk(Buffer.from('zz\r\nabcd\r\n0\r\n\r\n')), null)
  assert.equal(unchunk(Buffer.from('10\r\nabcd')), null)
})

interface SecureCall {
  method: string
  path: string
  cookie: string | undefined
  body: string
}

/** Un vrai serveur TLS (certificat auto-signé créé pour le test) : `answer` écrit la réponse brute à chaque demande. */
const secureSwitch = async (answer: (call: SecureCall) => string | Buffer) => {
  const identity = selfSignedIdentity()
  const calls: SecureCall[] = []
  let received = 0
  const server = tls.createServer({ key: identity.key, cert: identity.cert }, (socket) => {
    let raw = Buffer.alloc(0)
    socket.on('data', (chunk: Buffer) => {
      received += chunk.length
      raw = Buffer.concat([raw, chunk])
      const end = raw.indexOf('\r\n\r\n')
      if (end < 0) return
      const head = raw.subarray(0, end).toString('utf8').split('\r\n')
      const length = Number(/content-length:\s*(\d+)/i.exec(head.join('\n'))?.[1] ?? 0)
      const body = raw.subarray(end + 4).toString('utf8')
      if (body.length < length) return
      const [method, path] = head[0].split(' ')
      const cookie = head.find((line) => line.startsWith('Cookie: '))?.slice('Cookie: '.length)
      const call = { method, path, cookie, body }
      calls.push(call)
      socket.end(answer(call))
    })
    socket.on('error', () => undefined)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return {
    url: `https://127.0.0.1:${port}`,
    fingerprint: new X509Certificate(identity.cert).fingerprint256,
    calls,
    received: () => received,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}

/** Une réponse HTTP brute ; `chunked` découpe le corps en morceaux de 100 octets. */
const raw = (text: string, headers: string[] = [], chunked = false): string => {
  if (!chunked) return [`HTTP/1.1 200 OK`, `Content-Length: ${Buffer.byteLength(text)}`, ...headers, '', text].join('\r\n')
  const parts = (text.match(/[\s\S]{1,100}/g) ?? []).map((part) => `${Buffer.byteLength(part).toString(16)}\r\n${part}\r\n`)
  return [`HTTP/1.1 200 OK`, 'Transfer-Encoding: chunked', ...headers, '', `${parts.join('')}0\r\n\r\n`].join('\r\n')
}

test('en https, l’empreinte épinglée est vérifiée, puis la session passe sur la connexion chiffrée', async () => {
  const fake = await secureSwitch((call) => {
    if (call.path === '/logon.cgi') return raw('allow = 1', ['Set-Cookie: session=abc; path=/', 'Set-Cookie: autre=1'])
    if (call.path === '/logout.cgi') return raw('')
    return raw(page(), [], true)
  })
  try {
    // l'empreinte est acceptée avec ou sans deux-points, en majuscules ou minuscules
    for (const fingerprint of [fake.fingerprint, fake.fingerprint.replace(/:/g, ' ').toLowerCase()]) {
      const client = createSwitchClient({ url: fake.url, user: 'admin', password: 'pw', fingerprint })
      assert.equal((await client.ports()).length, 8)
    }
    assert.deepEqual(fake.calls.slice(0, 3), [
      { method: 'POST', path: '/logon.cgi', cookie: undefined, body: 'username=admin&password=pw&logon=Login' },
      { method: 'GET', path: '/poe_port_config.cgi', cookie: 'session=abc; autre=1', body: '' },
      { method: 'GET', path: '/logout.cgi', cookie: 'session=abc; autre=1', body: '' },
    ])
  } finally {
    await fake.close()
  }
})

test('en https, une autre empreinte ou aucune : rien n’est envoyé', async () => {
  const fake = await secureSwitch(() => raw('allow = 1'))
  try {
    const wrong = createSwitchClient({ url: fake.url, user: 'a', password: 'b', fingerprint: 'AB:CD' })
    await assert.rejects(() => wrong.ports(), /certificat inattendu/)
    const missing = createSwitchClient({ url: fake.url, user: 'a', password: 'b' })
    await assert.rejects(() => missing.ports(), /sans empreinte/)
    assert.equal(fake.received(), 0)
    assert.deepEqual(fake.calls, [])
  } finally {
    await fake.close()
  }
})

test('en https, une réponse coupée ou sans statut lisible', async () => {
  let reply = ''
  const fake = await secureSwitch(() => reply)
  try {
    const client = createSwitchClient({ url: fake.url, user: 'a', password: 'b', fingerprint: fake.fingerprint })
    // pas de fin d'en-têtes
    reply = 'HTTP/1.1 200 OK\r\nContent-Length: 9'
    await assert.rejects(() => client.ports(), /réponse coupée/)
    // morceaux incomplets
    reply = 'HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n9\r\nallow'
    await assert.rejects(() => client.ports(), /réponse coupée/)
    // corps plus court que Content-Length
    reply = 'HTTP/1.1 200 OK\r\nContent-Length: 90\r\n\r\nallow = 1'
    await assert.rejects(() => client.ports(), /réponse coupée/)
    // ni statut ni longueur : accepté si la page dit allow = 1 (la lecture des ports échoue ensuite sur la page)
    reply = 'X\r\n\r\nallow = 1'
    await assert.rejects(() => client.ports(), /page PoE inattendue/)
  } finally {
    await fake.close()
  }
})

test('en https : switch injoignable, pas de réponse, certificat sans empreinte, port 443 par défaut', async (t) => {
  const options: Record<string, unknown>[] = []
  let behaviour: 'timeout' | 'bare' = 'timeout'
  t.mock.method(tls, 'connect', (opts: Record<string, unknown>) => {
    options.push(opts)
    const socket = Object.assign(new EventEmitter(), {
      destroy: (error?: Error) => void (error && setImmediate(() => socket.emit('error', error))),
      getPeerCertificate: () => ({}),
    })
    setImmediate(() => socket.emit(behaviour === 'timeout' ? 'timeout' : 'secureConnect'))
    return socket
  })
  const client = createSwitchClient({ url: 'https://switch.local', user: 'a', password: 'b', fingerprint: 'ab' })
  await assert.rejects(() => client.ports(), /pas de réponse/)
  behaviour = 'bare'
  await assert.rejects(() => client.ports(), /certificat inattendu/)
  assert.equal(options[0].port, 443)
  assert.equal(options[0].rejectUnauthorized, false)
  t.mock.restoreAll()
  const fake = await secureSwitch(() => '')
  const url = fake.url
  await fake.close()
  await assert.rejects(() => createSwitchClient({ url, user: 'a', password: 'b', fingerprint: 'ab' }).ports(), /ECONNREFUSED/)
})
