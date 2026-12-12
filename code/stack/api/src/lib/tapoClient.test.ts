import assert from 'node:assert/strict'
import { createCipheriv, createDecipheriv, createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import http from 'node:http'
import { test } from 'node:test'
import { listen } from '../testing/helpers.ts'
import { createTapoClient, createTapoPlugClient, createTapoSwitchClient, type TapoConfig, type TapoPost, type TapoResponse } from './tapoClient.ts'

const CONFIG: TapoConfig = { host: '127.0.0.1', email: 'moi@exemple.fr', password: 'secret' }
const COOKIE = 'TP_SESSIONID=abc'

const sha256 = (...parts: Buffer[]): Buffer => createHash('sha256').update(Buffer.concat(parts)).digest()
const sha1 = (text: string): Buffer => createHash('sha1').update(text, 'utf8').digest()
const random = (size: number): Buffer => Buffer.alloc(size, 7)

type Result = Record<string, unknown>

/** Une fausse prise Tapo qui parle le protocole KLAP : poignées de main vérifiées, requêtes signées et chiffrées, une seule session à la fois. */
const fakePlug = (account: TapoConfig = CONFIG) => {
  const authHash = sha256(sha1(account.email), sha1(account.password))
  const remote = Buffer.alloc(16, 9)
  const state = {
    /** Ce que la prise dit d'elle. */
    device: { device_on: false, nickname: Buffer.from('Baie réseau').toString('base64'), model: 'P110', rssi: -51, on_time: 0, auto_off_status: 'off', auto_off_remain_time: 0 } as Result,
    energy: { current_power: 61500, today_energy: 1200, month_energy: 9000 } as Result,
    autoOff: { enable: false, delay_min: 0 } as Result,
    /** Les méthodes reçues, dans l'ordre, avec leurs paramètres. */
    received: [] as string[],
    handshakes: 0,
    /** Le code HTTP de la première poignée de main, de la seconde et des requêtes. */
    status: { handshake1: 200, handshake2: 200, request: 200 },
    /** Une première poignée de main trop courte. */
    short: false,
    /** Le code d'erreur rendu par une méthode (0 : tout va bien) ; une fonction pour décider selon les paramètres. */
    errors: {} as Record<string, number | ((params: Result | undefined) => number)>,
    /** Les méthodes qui répondent sans `result`. */
    noResult: new Set<string>(),
    /** La prise ne lance pas son décompte à l'allumage. */
    timerBroken: false,
  }
  let pending: Buffer | null = null
  let session: { key: Buffer; iv: Buffer; sig: Buffer } | null = null

  const handle = (method: string, params: Result | undefined): Result | undefined => {
    if (state.noResult.has(method)) return undefined
    if (method === 'get_energy_usage') return state.energy
    if (method === 'get_device_info') return state.device
    if (method === 'set_auto_off_config') state.autoOff = params ?? {}
    if (method === 'set_device_info') {
      const on = params?.device_on === true
      const counting = on && state.autoOff.enable === true && !state.timerBroken
      state.device = { ...state.device, device_on: on, auto_off_status: counting ? 'on' : 'off', auto_off_remain_time: counting ? Number(state.autoOff.delay_min) * 60 : 0 }
    }
    return {}
  }

  const answer = (status: number, body: Buffer = Buffer.alloc(0), cookie: string | null = null): TapoResponse => ({ status, cookie, body })

  const post: TapoPost = async (path, body, cookie) => {
    // comme un vrai échange, la réponse arrive après coup
    await new Promise<void>((done) => setImmediate(done))
    if (path === '/app/handshake1') {
      state.handshakes += 1
      session = null
      assert.equal(cookie, null)
      if (state.status.handshake1 !== 200) return answer(state.status.handshake1)
      if (state.short) return answer(200, remote)
      pending = body
      return answer(200, Buffer.concat([remote, sha256(body, remote, authHash)]), `${COOKIE};TIMEOUT=86400`.split(';')[0])
    }
    if (path === '/app/handshake2') {
      assert.equal(cookie, COOKIE)
      if (state.status.handshake2 !== 200 || !pending || !body.equals(sha256(remote, pending, authHash))) return answer(state.status.handshake2 === 200 ? 403 : state.status.handshake2)
      const iv = sha256(Buffer.from('iv'), pending, remote, authHash)
      session = { key: sha256(Buffer.from('lsk'), pending, remote, authHash).subarray(0, 16), iv: iv.subarray(0, 12), sig: sha256(Buffer.from('ldk'), pending, remote, authHash).subarray(0, 28) }
      return answer(200)
    }
    const seq = Number(/^\/app\/request\?seq=(-?\d+)$/.exec(path)?.[1])
    assert.ok(Number.isInteger(seq), path)
    if (!session || cookie !== COOKIE || state.status.request !== 200) return answer(session && cookie === COOKIE ? state.status.request : 403)
    const counter = Buffer.alloc(4)
    counter.writeInt32BE(seq)
    const iv = Buffer.concat([session.iv, counter])
    const data = body.subarray(32)
    assert.ok(body.subarray(0, 32).equals(sha256(session.sig, counter, data)), 'signature')
    const decipher = createDecipheriv('aes-128-cbc', session.key, iv)
    const { method, params } = JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')) as { method: string; params?: Result }
    state.received.push(params ? `${method} ${JSON.stringify(params)}` : method)
    const rule = state.errors[method] ?? 0
    const code = typeof rule === 'function' ? rule(params) : rule
    const result = code === 0 ? handle(method, params) : undefined
    const cipher = createCipheriv('aes-128-cbc', session.key, iv)
    const text = JSON.stringify(result === undefined ? { error_code: code } : { error_code: code, result })
    const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
    return answer(200, Buffer.concat([sha256(session.sig, counter, encrypted), encrypted]))
  }

  return {
    state,
    post,
    /** La prise oublie la session (redémarrage, délai) : la requête suivante est refusée. */
    forget: () => void (session = null),
  }
}

test('la baie : puissance en watts, énergie du jour et du mois, état, signal et modèle ; la session est gardée', async () => {
  const plug = fakePlug()
  const client = createTapoClient(CONFIG, plug.post, random)
  assert.deepEqual(await client.read(), { watts: 61.5, todayWh: 1200, monthWh: 9000, on: false, rssi: -51, model: 'P110' })
  plug.state.device = { device_on: true }
  plug.state.energy = { current_power: 0 }
  assert.deepEqual(await client.read(), { watts: 0, todayWh: 0, monthWh: 0, on: true, rssi: null, model: null })
  assert.equal(plug.state.handshakes, 1)
  // lecture seule : la prise de la baie ne reçoit jamais d'ordre
  assert.deepEqual(plug.state.received, ['get_energy_usage', 'get_device_info', 'get_energy_usage', 'get_device_info'])
  assert.deepEqual(Object.keys(client), ['read'])
})

test('une session oubliée par la prise est rouverte une fois ; une seconde panne remonte', async () => {
  const plug = fakePlug()
  const client = createTapoClient(CONFIG, plug.post, random)
  await client.read()
  plug.forget()
  assert.equal((await client.read()).watts, 61.5)
  assert.equal(plug.state.handshakes, 2)
  // la prise refuse toutes les requêtes : une réouverture, puis l'erreur
  plug.state.status.request = 500
  await assert.rejects(client.read(), /tapo request: status 500/)
  assert.equal(plug.state.handshakes, 3)
  plug.state.status.request = 200
  // la session rouverte n'a pas été gardée : la lecture suivante en ouvre une
  assert.equal((await client.read()).watts, 61.5)
  assert.equal(plug.state.handshakes, 4)
})

test('les poignées de main : refus de la prise, réponse trop courte, mauvais compte', async () => {
  const plug = fakePlug()
  const client = createTapoClient(CONFIG, plug.post, random)
  plug.state.status.handshake1 = 403
  await assert.rejects(client.read(), /tapo handshake1: status 403/)
  plug.state.status.handshake1 = 200
  plug.state.short = true
  await assert.rejects(client.read(), /tapo handshake1: status 200/)
  plug.state.short = false
  plug.state.status.handshake2 = 400
  await assert.rejects(client.read(), /tapo handshake2: status 400/)
  plug.state.status.handshake2 = 200
  // après ces échecs, la file n'est pas bloquée
  assert.equal((await client.read()).watts, 61.5)
  const stranger = createTapoClient({ ...CONFIG, password: 'autre' }, plug.post, random)
  await assert.rejects(stranger.read(), /tapo handshake1: credentials refused/)
  // le mot de passe et l'e-mail ne sont dans aucun message d'erreur
  await assert.rejects(stranger.read(), (error: Error) => !error.message.includes('autre') && !error.message.includes(CONFIG.email))
})

test('une réponse sans puissance ou en erreur est refusée', async () => {
  const plug = fakePlug()
  const client = createTapoClient(CONFIG, plug.post, random)
  plug.state.energy = {}
  await assert.rejects(client.read(), /tapo: no power in the answer/)
  plug.state.errors.get_energy_usage = -1008
  await assert.rejects(client.read(), /tapo get_energy_usage: error -1008/)
  plug.state.errors = {}
  // une réponse sans `result` vaut un résultat vide
  plug.state.noResult.add('get_energy_usage')
  await assert.rejects(client.read(), /tapo: no power in the answer/)
})

test('une suite de requêtes à la fois : deux lectures lancées ensemble ne se mêlent pas', async () => {
  const plug = fakePlug()
  const client = createTapoClient(CONFIG, plug.post, random)
  const [first, second] = await Promise.all([client.read(), client.read()])
  assert.equal(first.watts, 61.5)
  assert.equal(second.watts, 61.5)
  assert.equal(plug.state.handshakes, 1)
  assert.deepEqual(plug.state.received, ['get_energy_usage', 'get_device_info', 'get_energy_usage', 'get_device_info'])
})

test('la prise du chauffage : son état, comme la Kasa, avec la puissance mesurée', async () => {
  const plug = fakePlug()
  const client = createTapoPlugClient(CONFIG, plug.post, random)
  assert.deepEqual(await client.info(), { alias: 'Baie réseau', model: 'P110', on: false, rssi: -51, onTime: 0, timerSeconds: null, watts: 61.5 })
  // allumée avec un décompte en cours
  plug.state.device = { ...plug.state.device, device_on: true, on_time: 42, auto_off_status: 'on', auto_off_remain_time: 250 }
  plug.state.energy = { current_power: 1987000 }
  assert.deepEqual(await client.info(), { alias: 'Baie réseau', model: 'P110', on: true, rssi: -51, onTime: 42, timerSeconds: 250, watts: 1987 })
  // allumée sans décompte : décompte coupé, à zéro, ou illisible
  for (const auto of [{ auto_off_status: 'off', auto_off_remain_time: 250 }, { auto_off_status: 'on', auto_off_remain_time: 0 }, { auto_off_status: 'on', auto_off_remain_time: '250' }]) {
    plug.state.device = { ...plug.state.device, ...auto }
    assert.equal((await client.info()).timerSeconds, null)
  }
  // éteinte : ni durée ni décompte, même si la prise en garde un
  plug.state.device = { ...plug.state.device, device_on: false, auto_off_status: 'on', auto_off_remain_time: 250 }
  const off = await client.info()
  assert.deepEqual([off.on, off.onTime, off.timerSeconds], [false, 0, null])
  // une prise qui en dit peu, une mesure illisible : la prise se voit quand même
  plug.state.device = { device_on: true }
  plug.state.errors.get_energy_usage = -1
  assert.deepEqual(await client.info(), { alias: '', model: '', on: true, rssi: 0, onTime: 0, timerSeconds: null, watts: null })
  plug.state.errors = {}
  plug.state.energy = {}
  assert.equal((await client.info()).watts, null)
})

test('allumer ou éteindre pour de bon : l’extinction automatique est coupée avant d’allumer', async () => {
  const plug = fakePlug()
  const client = createTapoPlugClient(CONFIG, plug.post, random)
  await client.set(true)
  assert.equal(plug.state.device.device_on, true)
  await client.set(false)
  assert.equal(plug.state.device.device_on, false)
  assert.deepEqual(plug.state.received, ['set_auto_off_config {"enable":false,"delay_min":1}', 'set_device_info {"device_on":true}', 'set_device_info {"device_on":false}'])
})

test('le minuteur : éteinte, réglée (minutes entières, arrondies au-dessus), allumée, puis le décompte est vérifié', async () => {
  const plug = fakePlug()
  const client = createTapoPlugClient(CONFIG, plug.post, random)
  await client.startTimer(301)
  assert.deepEqual(plug.state.received, ['set_device_info {"device_on":false}', 'set_auto_off_config {"enable":true,"delay_min":6}', 'set_device_info {"device_on":true}', 'get_device_info'])
  assert.deepEqual([plug.state.device.device_on, plug.state.device.auto_off_remain_time], [true, 360])
  assert.equal((await client.info()).timerSeconds, 360)
  // jamais moins d'une minute
  await client.startTimer(0)
  assert.deepEqual(plug.state.autoOff, { enable: true, delay_min: 1 })
  await client.startTimer(120)
  assert.deepEqual(plug.state.autoOff, { enable: true, delay_min: 2 })
})

test('un minuteur qui ne tourne pas : la prise est rééteinte, jamais allumée sans fin', async () => {
  const plug = fakePlug()
  const client = createTapoPlugClient(CONFIG, plug.post, random)
  plug.state.timerBroken = true
  await assert.rejects(client.startTimer(300), /la prise a refusé le minuteur/)
  assert.equal(plug.state.device.device_on, false)
  assert.equal(plug.state.received.at(-1), 'set_device_info {"device_on":false}')
  plug.state.timerBroken = false
  // l'allumage refusé : l'erreur remonte, même si l'extinction de secours échoue aussi
  plug.state.errors.set_device_info = (params) => (params?.device_on === true ? -1 : 0)
  await assert.rejects(client.startTimer(300), /tapo set_device_info: error -1/)
  assert.equal(plug.state.device.device_on, false)
  let calls = 0
  plug.state.errors.set_device_info = () => ((calls += 1) % 3 === 1 ? 0 : -2)
  await assert.rejects(client.startTimer(300), /tapo set_device_info: error -2/)
  assert.equal(plug.state.device.device_on, false)
})

test('l’envoi réel : POST sur le port 80 de la prise, cookie de session rendu puis renvoyé, délai dépassé', async (t) => {
  const plug = fakePlug()
  let hang = false
  const server = await listen((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => {
      if (hang) return
      assert.equal(req.method, 'POST')
      assert.equal(Number(req.headers['content-length']), Buffer.concat(chunks).length)
      void plug.post(String(req.url), Buffer.concat(chunks), req.headers.cookie ?? null).then((reply) => {
        res.statusCode = reply.status
        if (reply.cookie) res.setHeader('Set-Cookie', `${reply.cookie};TIMEOUT=86400`)
        res.end(reply.body)
      })
    })
  })
  const target = new URL(server.url)
  const asked: http.RequestOptions[] = []
  const request = http.request
  // La prise écoute sur le port 80 : la requête est détournée vers le faux serveur, avec un délai court.
  t.mock.method(http, 'request', (options: http.RequestOptions, onResponse: (response: http.IncomingMessage) => void) => {
    asked.push(options)
    return request({ ...options, port: target.port, timeout: 100 }, onResponse)
  })
  try {
    const rack = createTapoClient({ ...CONFIG, host: target.hostname })
    assert.equal((await rack.read()).watts, 61.5)
    assert.deepEqual([asked[0].hostname, asked[0].port, asked[0].path, asked[0].method, asked[0].timeout], [target.hostname, undefined, '/app/handshake1', 'POST', 8000])
    const heater = createTapoPlugClient({ ...CONFIG, host: target.hostname })
    assert.equal((await heater.info()).alias, 'Baie réseau')
    hang = true
    await assert.rejects(heater.info(), /timeout/)
  } finally {
    await server.close()
  }
})

test('l’envoi réel : une réponse sans code HTTP vaut 0, la poignée de main échoue', async (t) => {
  t.mock.method(http, 'request', (_options: http.RequestOptions, onResponse: (response: EventEmitter & { headers: Record<string, never> }) => void) => {
    const request = Object.assign(new EventEmitter(), {
      end: () => {
        const response = Object.assign(new EventEmitter(), { headers: {} })
        onResponse(response)
        response.emit('end')
      },
    })
    return request
  })
  await assert.rejects(createTapoClient(CONFIG).read(), /tapo handshake1: status 0/)
})

test('la prise commandée : sa mesure se lit, elle s’allume et s’éteint', async () => {
  const plug = fakePlug()
  const client = createTapoSwitchClient(CONFIG, plug.post, random)
  assert.deepEqual(await client.read(), { watts: 61.5, todayWh: 1200, monthWh: 9000, on: false, rssi: -51, model: 'P110' })
  await client.set(false)
  assert.equal(plug.state.device.device_on, false)
  await client.set(true)
  assert.equal(plug.state.device.device_on, true)
  assert.ok(plug.state.received.includes('set_device_info {"device_on":false}'))
})
