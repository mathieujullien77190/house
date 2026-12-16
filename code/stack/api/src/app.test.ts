import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdirSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { join } from 'node:path'
import { mock, test } from 'node:test'
import { cameraWanted, createApp, createMotionSource, createPortalFrame, createTemperatureSource } from './app.ts'
import type { Config } from './config.ts'
import type { Database } from './db/database.ts'
import { createDocStore } from './lib/docStore.ts'
import type { HueClient, HueSensor } from './lib/hueClient.ts'
import { call, createDatabaseFile, FIXTURE_ROWS, listen, SCHEMA, withServer, withTempDir } from './testing/helpers.ts'
import type { ZigbeeBus } from './lib/zigbeeBus.ts'
import { startBroker, until } from './testing/mqttBroker.ts'

const KEY = 'une-cle-assez-longue'

const sensor = (name: string, type: string, presence?: boolean | null): HueSensor => ({
  name,
  type,
  state: presence === undefined ? {} : { presence },
  config: {},
})

test('le détecteur de la prise : l’état de mouvement du capteur nommé, ou null', async () => {
  const sensors: Record<string, HueSensor> = {
    '1': sensor('motion exterieur', 'ZLLPresence', true),
    '2': sensor('motion interieur', 'ZLLTemperature', true),
    '3': sensor('motion interieur', 'ZLLPresence', false),
  }
  const hue = { sensors: async () => sensors } as unknown as HueClient
  assert.equal(await createMotionSource(hue, 'motion interieur').presence(), false)
  assert.equal(await createMotionSource(hue, 'motion exterieur').presence(), true)
  assert.equal(await createMotionSource(hue, 'absent').presence(), null)
  sensors['3'] = sensor('motion interieur', 'ZLLPresence', null)
  assert.equal(await createMotionSource(hue, 'motion interieur').presence(), null)
  sensors['3'] = sensor('motion interieur', 'ZLLPresence')
  assert.equal(await createMotionSource(hue, 'motion interieur').presence(), null)
})

const baseConfig = (dir: string): Config => ({
  port: 0,
  webDir: join(dir, 'web'),
  dataDir: join(dir, 'data'),
  stateDir: join(dir, 'state'),
  apiKey: KEY,
  go2rtcUrls: ['http://127.0.0.1:1'],
  feederUrl: '',
  feederToken: '',
  switchPoe: null,
  switchPoe2: null,
  hue: null,
  plug: null,
  rackPlug: null,
  acUnits: [],
  cameraZooms: [],
  cameraSpotlights: [],
  fridgePlug: null,
  deskPlug: null,
  washerPlug: null,
  freebox: null,
  shutters: [],
  shuttersAuto: [],
  shuttersEspUrl: null,
  shuttersServo: [],
  syncUrl: '',
  syncServername: 'localhost',
  plugMotionSensor: 'motion interieur',
  plugTemperatureSensor: 'motion interieur',
  housePosition: { latitude: 48.6, longitude: 2.7 },
  cast: null,
  alarm: null,
  telegram: null,
  recorderUrl: null,
  tls: null,
  caCert: '',
  lanKey: '',
  lanHost: 'chezmatou.local',
  mqttUrl: '',
  lanIpv6Prefixes: [],
})

/** Ferme la base de l'application (sous Windows, un fichier ouvert empêche de supprimer le dossier). */
const serveApp = async (config: Config, work: (url: string) => Promise<void>): Promise<void> => {
  const app = createApp(config)
  try {
    await withServer(app, work)
  } finally {
    ;(app.locals.database as Database).close()
  }
}

const prepare = (dir: string, withDatabase = true): Config => {
  const config = baseConfig(dir)
  mkdirSync(config.webDir, { recursive: true })
  mkdirSync(config.dataDir, { recursive: true })
  writeFileSync(join(config.webDir, 'index.html'), '<h1>House</h1>')
  if (withDatabase) createDatabaseFile(join(config.dataDir, 'events.db'), SCHEMA + FIXTURE_ROWS)
  return config
}

test('l’application assemble les routes publiques, protégées, statiques et les erreurs', async () => {
  await withTempDir(async (dir) => {
    await serveApp(prepare(dir), async (url) => {
      const key = { 'X-House-Key': KEY }
      assert.equal((await call(`${url}/welcome`)).status, 200)
      assert.equal((await call(`${url}/welcome`)).headers.get('x-powered-by'), null)
      // protégé : refusé sans clé, accepté avec
      assert.equal((await call(`${url}/direct`)).status, 401)
      const direct = await call(`${url}/direct`, 'GET', undefined, key)
      assert.equal((direct.body as { camera: string }[])[0].camera, 'cam-a')
      // la WebApp compilée, puis une route inconnue en JSON
      assert.equal((await call(`${url}/`)).body, '<h1>House</h1>')
      assert.deepEqual((await call(`${url}/nimporte`)).body, { error: 'not found' })
      // services non configurés
      for (const path of ['/hue', '/plug', '/poe', '/shutters'])
        assert.equal((await call(`${url}${path}`, 'GET', undefined, key)).status, 503, path)
      assert.equal((await call(`${url}/record/cam-a`, 'GET', undefined, key)).status, 503)
      // la clé donne une session par cookie
      const auth = await call(`${url}/auth`, 'GET', undefined, key)
      const cookie = (auth.headers.get('set-cookie') ?? '').split(';')[0]
      assert.equal((await call(`${url}/image`, 'GET', undefined, { Cookie: cookie })).status, 200)
    })
  })
})

test('les alarmes : le planning se règle sans enceinte (rien ne sonne, essai en 503) ; avec une enceinte le serveur des sons existe', async () => {
  await withTempDir(async (dir) => {
    const key = { 'X-House-Key': KEY }
    const off = createApp(prepare(dir))
    assert.equal(off.locals.castMedia, undefined)
    await withServer(off, async (url) => {
      assert.equal((await call(`${url}/alarms`)).status, 401)
      const put = await call(`${url}/alarms`, 'PUT', { slots: { '08:00': 2 } }, key)
      assert.deepEqual((put.body as { slots: unknown; configured: boolean }).slots, { '08:00': 2 })
      assert.equal((put.body as { configured: boolean }).configured, false)
      assert.equal((await call(`${url}/alarms/ring`, 'POST', { sound: 1 }, key)).status, 503)
    })
    ;(off.locals.database as Database).close()
    const on = createApp({ ...baseConfig(dir), alarm: { host: '192.168.1.50', mediaHost: '192.168.1.139', mediaPort: 8083 } })
    assert.equal(typeof on.locals.castMedia, 'function')
    await withServer(on, async (url) => assert.equal(((await call(`${url}/alarms`, 'GET', undefined, key)).body as { configured: boolean }).configured, true))
    ;(on.locals.database as Database).close()
  })
})

test('la détection d’intrusion suit « Je pars » et le mode vacances', async () => {
  await withTempDir(async (dir) => {
    const key = { 'X-House-Key': KEY }
    const app = createApp(prepare(dir))
    const enabled = async (url: string) => ((await call(`${url}/intrusion/detection`, 'GET', undefined, key)).body as { enabled: boolean }).enabled
    await withServer(app, async (url) => {
      assert.equal(await enabled(url), false)
      await call(`${url}/absence`, 'PUT', { away: true }, key)
      assert.equal(await enabled(url), true)
      await call(`${url}/vacation`, 'PUT', { enabled: true }, key)
      await call(`${url}/absence`, 'PUT', { away: false }, key)
      assert.equal(await enabled(url), true)
      await call(`${url}/vacation`, 'PUT', { enabled: false }, key)
      assert.equal(await enabled(url), false)
    })
    ;(app.locals.database as Database).close()
  })
})

test('« Je pars » et « Je reviens » laissent un message dans le chat ; une conversation illisible ne gêne rien', async () => {
  await withTempDir(async (dir) => {
    const key = { 'X-House-Key': KEY }
    const app = createApp(prepare(dir))
    const database = app.locals.database as Database
    await withServer(app, async (url) => {
      await call(`${url}/absence`, 'PUT', { away: true }, key)
      await call(`${url}/absence`, 'PUT', { away: false }, key)
      const texts = ((await call(`${url}/ai`, 'GET', undefined, key)).body as { messages: { text: string }[] }).messages.map((message) => message.text)
      assert.equal(texts.length, 2)
      assert.match(texts[0], /Départ/)
      assert.match(texts[1], /Retour/)
      createDocStore(database, 'ai-chat').write('x')
      assert.equal((await call(`${url}/absence`, 'PUT', { away: true }, key)).status, 200)
    })
    database.close()
  })
})

test('la télé : sans configuration, 503 et aucun serveur de vidéo ; configurée, la route répond et le gestionnaire de vidéo existe', async () => {
  await withTempDir(async (dir) => {
    const key = { 'X-House-Key': KEY }
    const off = createApp(prepare(dir))
    assert.equal(off.locals.castMedia, undefined)
    await withServer(off, async (url) => assert.equal((await call(`${url}/cast`, 'GET', undefined, key)).status, 503))
    ;(off.locals.database as Database).close()
    const config: Config = { ...baseConfig(dir), cast: { host: '192.168.1.97', mediaHost: '192.168.1.139', mediaPort: 8083 } }
    const on = createApp(config)
    assert.equal(typeof on.locals.castMedia, 'function')
    await withServer(on, async (url) => {
      assert.equal((await call(`${url}/cast`)).status, 401)
      assert.deepEqual((await call(`${url}/cast`, 'GET', undefined, key)).body, { camera: null })
    })
    ;(on.locals.database as Database).close()
  })
})

test('sans base de House Sync, les routes qui la lisent répondent 503', async () => {
  await withTempDir(async (dir) => {
    await serveApp(prepare(dir, false), async (url) => {
      const reply = await call(`${url}/events`, 'GET', undefined, { 'X-House-Key': KEY })
      assert.deepEqual([reply.status, reply.body], [503, { error: 'database not ready' }])
    })
  })
})

test('la température de la volière : celle du détecteur nommé, ou null', async () => {
  const sensors: Record<string, HueSensor> = {
    '1': { ...sensor('motion interieur', 'ZLLPresence', false), uniqueid: 'aa:bb-02-0406' },
    '2': { ...sensor('motion interieur', 'ZLLTemperature'), uniqueid: 'aa:bb-02-0402', state: { temperature: 251 } },
  }
  const hue = { sensors: async () => sensors } as unknown as HueClient
  assert.equal(await createTemperatureSource(hue, 'motion interieur').read(), 2.5)
  assert.equal(await createTemperatureSource(hue, 'absent').read(), null)
})

test('une prise sans pont Hue : le journal se lit, la règle répond 503', async () => {
  await withTempDir(async (dir) => {
    const config: Config = { ...prepare(dir), plug: { host: '127.0.0.1', port: 1, tapo: null } }
    await serveApp(config, async (url) => {
      const key = { 'X-House-Key': KEY }
      assert.equal((await call(`${url}/plug/heating`, 'GET', undefined, key)).status, 503)
      assert.equal((await call(`${url}/plug/log`, 'GET', undefined, key)).status, 200)
    })
  })
})

test('les prises Tapo : celles du chauffage, de la baie et du frigo sont branchées ; injoignables, 502', async (t) => {
  // Aucun réseau : toute requête vers une prise échoue tout de suite.
  t.mock.method(http, 'request', () => {
    const request = Object.assign(new EventEmitter(), { end: () => void setImmediate(() => request.emit('error', new Error('ECONNREFUSED'))), destroy: () => undefined })
    return request
  })
  await withTempDir(async (dir) => {
    const account = { email: 'moi@exemple.fr', password: 'secret' }
    const config: Config = { ...prepare(dir), plug: { host: '192.0.2.1', port: 9999, tapo: account }, rackPlug: { host: '192.0.2.2', ...account }, fridgePlug: { host: '192.0.2.3', ...account }, deskPlug: { host: '192.0.2.4', ...account }, washerPlug: { host: '192.0.2.5', ...account } }
    await serveApp(config, async (url) => {
      const key = { 'X-House-Key': KEY }
      assert.equal((await call(`${url}/plug`, 'GET', undefined, key)).status, 502)
      assert.equal((await call(`${url}/rack`, 'GET', undefined, key)).status, 502)
      assert.equal((await call(`${url}/rack`)).status, 401)
      assert.equal((await call(`${url}/fridge`, 'GET', undefined, key)).status, 502)
      assert.equal((await call(`${url}/fridge`)).status, 401)
      assert.equal((await call(`${url}/desk`, 'GET', undefined, key)).status, 502)
      assert.equal((await call(`${url}/washer`, 'GET', undefined, key)).status, 502)
      assert.equal((await call(`${url}/desk`)).status, 401)
    })
  })
  // sans TAPO_* : 503
  await withTempDir(async (dir) => {
    await serveApp(prepare(dir), async (url) => {
      assert.equal((await call(`${url}/rack`, 'GET', undefined, { 'X-House-Key': KEY })).status, 503)
      assert.equal((await call(`${url}/fridge`, 'GET', undefined, { 'X-House-Key': KEY })).status, 503)
    })
  })
})

test('tous les services configurés : pont Hue, prise, switch, enregistreur', async () => {
  const log = mock.method(console, 'error', () => undefined)
  const bridge = await listen((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(req.url?.endsWith('/lights') ? JSON.stringify({ '1': { name: 'Lampe', state: { on: false, reachable: true } } }) : '{}')
  })
  try {
    await withTempDir(async (dir) => {
      const config: Config = {
        ...prepare(dir),
        hue: { url: bridge.url, key: 'cle' },
        plug: { host: '127.0.0.1', port: 1, tapo: null },
        switchPoe: { url: 'http://127.0.0.1:1', user: 'a', password: 'b', ports: { cam: 1 } },
        switchPoe2: { url: 'http://127.0.0.1:2', user: 'a', password: 'b', ports: { cam2: 1 }, fingerprint: '' },
        recorderUrl: 'http://127.0.0.1:1',
        caCert: join(dir, 'absent.crt'),
      }
      await serveApp(config, async (url) => {
        const key = { 'X-House-Key': KEY }
        const rooms = (await call(`${url}/hue`, 'GET', undefined, key)).body as { lights: { name: string }[] }[]
        assert.equal(rooms[0].lights[0].name, 'Lampe')
        assert.equal((await call(`${url}/hue/lights/1`, 'PUT', { on: true }, key)).status, 200)
        assert.equal((await call(`${url}/plug`, 'GET', undefined, key)).status, 502)
        assert.equal((await call(`${url}/plug/heating`, 'GET', undefined, key)).status, 200)
        assert.deepEqual((await call(`${url}/plug/log`, 'GET', undefined, key)).body, [])
        assert.equal((await call(`${url}/record/cam-a`, 'GET', undefined, key)).status, 502)
        assert.equal((await call(`${url}/poe`, 'GET', undefined, key)).status, 500)
        assert.equal((await call(`${url}/rootCA.crt`)).status, 404)
      })
    })
  } finally {
    await bridge.close()
    log.mock.restore()
  }
})

test('une Freebox configurée : les appareils se lisent dans la base, la liste de la maison est vide tant que House Sync n’a rien lu', async () => {
  await withTempDir(async (dir) => {
    const config: Config = { ...prepare(dir), freebox: { url: 'http://127.0.0.1:1', appId: 'app', appToken: 'jeton' } }
    await serveApp(config, async (url) => {
      const key = { 'X-House-Key': KEY }
      assert.deepEqual((await call(`${url}/box/known`, 'GET', undefined, key)).body, { home: [] })
      const state = (await call(`${url}/box`, 'GET', undefined, key)).body as { configured: boolean; reachable: boolean }
      assert.deepEqual([state.configured, state.reachable], [true, false])
    })
  })
})

test('les volets : simulation sans ESP32, action automatique seulement pour les volets listés', async () => {
  await withTempDir(async (dir) => {
    const config: Config = {
      ...prepare(dir),
      shutters: [
        { id: '1', name: 'Salon', shadeId: 1 },
        { id: '2', name: 'Chambre', shadeId: 2 },
      ],
      shuttersAuto: ['1', 'absent'],
    }
    await serveApp(config, async (url) => {
      const key = { 'X-House-Key': KEY }
      const list = (await call(`${url}/shutters`, 'GET', undefined, key)).body as { mock: boolean; shutters: { id: string; auto: unknown }[] }
      assert.equal(list.mock, true)
      assert.deepEqual(
        list.shutters.map((shutter) => [shutter.id, shutter.auto]),
        [
          ['1', { open: false, close: false }],
          ['2', null],
        ],
      )
      assert.equal((await call(`${url}/shutters/1`, 'POST', { command: 'up' }, key)).status, 200)
      assert.equal((await call(`${url}/shutters/2/auto`, 'PUT', { open: true }, key)).status, 404)
      assert.equal((await call(`${url}/shutters/1/auto`, 'PUT', { open: true }, key)).status, 200)
    })
  })
})

test('les climatisations : une unité configurée, module injoignable = reachable faux', async () => {
  await withTempDir(async (dir) => {
    const config: Config = { ...prepare(dir), acUnits: [{ id: 'salon', name: 'Salon', host: '127.0.0.1:1' }] }
    await serveApp(config, async (url) => {
      const reply = await call(`${url}/ac`, 'GET', undefined, { 'X-House-Key': KEY })
      assert.equal(reply.status, 200)
      assert.deepEqual((reply.body as { units: { reachable: boolean }[] }).units.map((unit) => unit.reachable), [false])
    })
  })
})

test('le zoom optique : derrière la clé ; caméra configurée mais injoignable = 502, caméra sans zoom = 404', async () => {
  await withTempDir(async (dir) => {
    const config: Config = { ...prepare(dir), cameraZooms: [{ camera: 'pommier', host: '127.0.0.1:1', user: 'admin', password: 'secret-zoom' }] }
    await serveApp(config, async (url) => {
      assert.equal((await call(`${url}/cameras/pommier/zoom`)).status, 401)
      const reply = await call(`${url}/cameras/pommier/zoom`, 'GET', undefined, { 'X-House-Key': KEY })
      assert.equal(reply.status, 502)
      assert.doesNotMatch(JSON.stringify(reply.body), /secret-zoom|127\.0\.0\.1/)
      assert.equal((await call(`${url}/cameras/voliere-toit/zoom`, 'GET', undefined, { 'X-House-Key': KEY })).status, 404)
    })
  })
})

test('le zoom optique avec un enregistreur : l’état de la pause des analyses lui est dit dès le démarrage', async () => {
  const asked: string[] = []
  const recorder = await listen((req, res) => {
    asked.push(`${req.method} ${req.url}`)
    res.end('{}')
  })
  try {
    await withTempDir(async (dir) => {
      const config: Config = { ...prepare(dir), recorderUrl: recorder.url, cameraZooms: [{ camera: 'pommier', host: '127.0.0.1:1', user: 'admin', password: 'secret-zoom' }] }
      const logged = mock.method(console, 'log', () => undefined)
      try {
        await serveApp(config, async () => {
          for (let tries = 0; tries < 100 && asked.length === 0; tries += 1) await new Promise((resolve) => setTimeout(resolve, 50))
          // La caméra ne répond pas : pas de pause connue, et c'est ce qui est dit à l'enregistreur.
          assert.deepEqual(asked, ['PUT /api/cameras/pommier/pause?enabled=0'])
          assert.doesNotMatch(JSON.stringify(logged.mock.calls.map((entry) => entry.arguments)), /secret-zoom|127\.0\.0\.1/)
        })
      } finally {
        logged.mock.restore()
      }
    })
  } finally {
    await recorder.close()
  }
})

test('le zoom optique d’une caméra qui répond : le réglage passe, et /direct dit la détection arrêtée pendant la pause', async () => {
  const camera = await listen((req, res) => {
    const zoomed = { code: 0, value: { ZoomFocus: { zoom: { pos: 0 } } }, range: { ZoomFocus: { zoom: { pos: { min: 0, max: 28 } } } } }
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify([String(req.url).includes('GetZoomFocus') ? zoomed : { code: 0 }]))
  })
  const recorder = await listen((_req, res) => res.end('{}'))
  try {
    await withTempDir(async (dir) => {
      const host = camera.url.replace('http://', '')
      const config: Config = { ...prepare(dir), recorderUrl: recorder.url, cameraZooms: [{ camera: 'cam-b', host, user: 'admin', password: 'x' }] }
      const logged = mock.method(console, 'log', () => undefined)
      try {
        await serveApp(config, async (url) => {
          const key = { 'X-House-Key': KEY }
          const set = await call(`${url}/cameras/cam-b/zoom`, 'PUT', { pos: 5 }, key)
          assert.deepEqual([set.status, (set.body as { pos: number }).pos, (set.body as { paused: boolean }).paused], [200, 5, true])
          const direct = (await call(`${url}/direct`, 'GET', undefined, key)).body as { camera: string; motion: boolean }[]
          assert.deepEqual(
            direct.map((row) => [row.camera, row.motion]),
            [
              ['cam-a', false],
              ['cam-b', false],
            ],
          )
        })
      } finally {
        logged.mock.restore()
      }
    })
  } finally {
    await camera.close()
    await recorder.close()
  }
})

test('le projecteur des caméras : derrière la clé ; liste vide sans caméra configurée', async () => {
  await withTempDir(async (dir) => {
    await serveApp(prepare(dir), async (url) => {
      const key = { 'X-House-Key': KEY }
      assert.equal((await call(`${url}/spotlights`)).status, 401)
      assert.equal((await call(`${url}/spotlights/pommier`, 'PUT', { on: true })).status, 401)
      assert.deepEqual((await call(`${url}/spotlights`, 'GET', undefined, key)).body, [])
      assert.equal((await call(`${url}/spotlights/pommier`, 'PUT', { on: true }, key)).status, 404)
    })
  })
})

test('le projecteur d’une caméra injoignable : état inconnu, puis 502 sans le détail', async () => {
  await withTempDir(async (dir) => {
    const config: Config = { ...prepare(dir), cameraSpotlights: [{ camera: 'pommier', host: '127.0.0.1:1', user: 'admin', password: 'secret-lamp' }] }
    await serveApp(config, async (url) => {
      const key = { 'X-House-Key': KEY }
      assert.deepEqual((await call(`${url}/spotlights`, 'GET', undefined, key)).body, [{ camera: 'pommier', on: null }])
      const reply = await call(`${url}/spotlights/pommier`, 'PUT', { on: true }, key)
      assert.equal(reply.status, 502)
      assert.doesNotMatch(JSON.stringify(reply.body), /secret-lamp|127\.0\.0\.1/)
    })
  })
})

test('les volets avec un ESP32 : le pilote réel, un ordre qui échoue rend 502', async () => {
  await withTempDir(async (dir) => {
    const config: Config = { ...prepare(dir), shutters: [{ id: '1', name: 'Salon', shadeId: 1 }], shuttersAuto: ['1'], shuttersEspUrl: 'http://127.0.0.1:1', shuttersServo: [1] }
    await serveApp(config, async (url) => {
      const key = { 'X-House-Key': KEY }
      assert.equal(((await call(`${url}/shutters`, 'GET', undefined, key)).body as { mock: boolean }).mock, false)
      assert.equal((await call(`${url}/shutters/1`, 'POST', { command: 'up' }, key)).status, 502)
    })
  })
})

test('les ordres des volets partent au journal de House Sync quand SYNC_URL et la CA sont configurés', async () => {
  const log = mock.method(console, 'error', () => undefined)
  try {
    await withTempDir(async (dir) => {
      const caCert = join(dir, 'rootCA.crt')
      writeFileSync(caCert, '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----\n')
      const config: Config = { ...prepare(dir), shutters: [{ id: '1', name: 'Salon', shadeId: 1 }], caCert, syncUrl: 'https://127.0.0.1:1', syncServername: 'localhost' }
      await serveApp(config, async (url) => {
        const key = { 'X-House-Key': KEY }
        assert.equal((await call(`${url}/shutters/1`, 'POST', { command: 'up' }, key)).status, 200)
        // House Sync ne répond pas : l'erreur est écrite dans le journal du conteneur, l'ordre a été donné
        for (let wait = 0; wait < 100 && log.mock.callCount() === 0; wait += 1) await new Promise((done) => setTimeout(done, 20))
        assert.match(String(log.mock.calls[0]?.arguments[0]), /^journal shutters : /)
      })
    })
  } finally {
    log.mock.restore()
  }
})

test('la page « Chez Matou » est la WebApp sans cache ni référent ; /invite y redirige en gardant la clé', async () => {
  await withTempDir(async (dir) => {
    await serveApp(prepare(dir), async (url) => {
      const page = await call(`${url}/chezmatou?k=abc`)
      assert.equal(page.body, '<h1>House</h1>')
      assert.equal(page.headers.get('cache-control'), 'no-store')
      assert.equal(page.headers.get('referrer-policy'), 'no-referrer')
      const redirect = await fetch(`${url}/invite?k=abc`, { redirect: 'manual' })
      assert.equal(redirect.status, 302)
      assert.equal(redirect.headers.get('location'), '/chezmatou?k=abc')
    })
  })
})

test('un seul switch PoE configuré : la liste des caméras éteintes ne dépend pas du second', async () => {
  const log = mock.method(console, 'error', () => undefined)
  try {
    await withTempDir(async (dir) => {
      const config: Config = { ...prepare(dir), switchPoe: { url: 'http://127.0.0.1:1', user: 'a', password: 'b', ports: { cam: 1 } }, feederUrl: 'http://127.0.0.1:1' }
      await serveApp(config, async (url) => {
        assert.equal((await call(`${url}/poe`, 'GET', undefined, { 'X-House-Key': KEY })).status, 500)
      })
    })
  } finally {
    log.mock.restore()
  }
})

test('l’image du portail : la caméra répond (octets rendus), répond mal ou se tait (null)', async () => {
  const seen: string[] = []
  const answer = (upstream: unknown) => ({
    frame: async (camera: string, signal: AbortSignal) => {
      seen.push(camera)
      assert.ok(signal instanceof AbortSignal)
      return upstream
    },
  })
  const body = new Response('jpeg').body
  assert.equal((await createPortalFrame(answer({ status: 200, body }) as never)())?.toString(), 'jpeg')
  assert.equal(await createPortalFrame(answer({ status: 502, body: new Response('x').body }) as never)(), null)
  assert.equal(await createPortalFrame(answer({ status: 200, body: null }) as never)(), null)
  assert.equal(await createPortalFrame(answer(null) as never)(), null)
  assert.deepEqual(seen, ['portail', 'portail', 'portail', 'portail'])
})

test('la caméra du salon est voulue seulement quand la détection d’intrusion est activée', () => {
  const state = { enabled: false }
  const wanted = cameraWanted({ get: () => state })
  assert.equal(wanted.salon(), false)
  state.enabled = true
  assert.equal(wanted.salon(), true)
})

test('les ouvertures, le night club, les appareils WiFi bloqués et Telegram sont branchés', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  const realFetch = globalThis.fetch
  const telegrams: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    if (!String(input).startsWith('https://api.telegram.org/')) return realFetch(input, init)
    telegrams.push((JSON.parse(init?.body as string) as { text: string }).text)
    return new Response('{}')
  })
  t.mock.method(console, 'error', () => undefined)
  const logged: string[] = []
  let logFails = false
  t.mock.method(console, 'log', (message: unknown) => {
    if (logFails && String(message).startsWith('intrusion :')) throw new Error('journal plein')
    logged.push(String(message))
  })
  const orders: string[] = []
  let bridgeFails = false
  const bridge = await listen((req, res) => {
    const url = req.url ?? ''
    if (req.method === 'PUT') orders.push(url)
    res.writeHead(bridgeFails ? 500 : 200, { 'Content-Type': 'application/json' })
    if (req.method !== 'GET') return void res.end('[]')
    if (url.endsWith('/sensors')) return void res.end(JSON.stringify({ '1': { name: 'Daylight', type: 'Daylight', state: { daylight: false }, config: {} }, '63': { name: 'night club', type: 'CLIPGenericStatus', state: { status: 0 }, config: {} } }))
    if (url.endsWith('/lights')) return void res.end(JSON.stringify({ '2': { name: 'Sas', state: { on: false, reachable: true } }, '15': { name: 'Entrée dehors', state: { on: false, reachable: true } } }))
    res.end('{}')
  })
  const stranger = 'AA:00:00:00:00:02'
  const freebox = await listen((req, res) => {
    const path = (req.url ?? '').replace('/api/v16', '')
    const results: Record<string, unknown> = {
      '/login/': { challenge: 'defi' },
      '/login/session/': { session_token: 'session' },
      '/wifi/ap/': [{ id: 0 }],
      '/wifi/ap/0/stations/': [{ mac: stranger }],
      '/wifi/config/': { mac_filter_state: 'blacklist' },
      '/wifi/mac_filter/': req.method === 'GET' ? [] : {},
    }
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ success: true, result: results[path] }))
  })
  const broker = await startBroker()
  try {
    await withTempDir(async (dir) => {
      const config: Config = {
        ...prepare(dir, false),
        hue: { url: bridge.url, key: 'cle' },
        freebox: { url: freebox.url, appId: 'app', appToken: 'jeton' },
        telegram: { token: 'jeton-bot', chatId: '42' },
        mqttUrl: broker.url,
      }
      const rows = `INSERT INTO box_known VALUES ('AA:00:00:00:00:01', 'PC', NULL);
        INSERT INTO box_guests VALUES ('${stranger}', 'Intrus', NULL, NULL, NULL, 1, 1);
        INSERT INTO house_state VALUES ('wifi-guard', '{"enabled":true}', 1);`
      createDatabaseFile(join(config.dataDir, 'events.db'), SCHEMA + rows)
      const app = createApp(config)
      try {
        await withServer(app, async (url) => {
          const key = { 'X-House-Key': KEY }
          const get = async <T>(path: string): Promise<T> => (await call(`${url}${path}`, 'GET', undefined, key)).body as T
          const texts = async () => (await get<{ messages: { text: string }[] }>('/ai')).messages.map((message) => message.text)
          assert.deepEqual(await get('/nightclub'), { enabled: false })

          // Un appareil inconnu sur le WiFi : exclu, message dans le chat et sur Telegram.
          t.mock.timers.tick(5_000)
          await until(() => telegrams.length === 1)
          assert.match(telegrams[0], /Nouvel appareil WiFi bloqué · Intrus/)
          assert.match((await texts())[0], /WiFi bloqué/)

          // Présent, la nuit : le portail ouvert allume la lampe de dehors, refermé il la rallume ; pont en panne : noté seulement.
          await until(() => broker.subscriptions.length === 1)
          const outside = () => orders.filter((path) => /lights\/15\/state/.test(path)).length
          broker.send('zigbee2mqtt/portail', { contact: false })
          await until(() => outside() === 1)
          await until(async () => (await texts()).some((text) => text.includes('Portail ouvert')))
          // Un tour de l'entrée, le portail resté ouvert.
          t.mock.timers.tick(3_000)
          await new Promise((done) => setTimeout(done, 100))
          broker.send('zigbee2mqtt/portail', { contact: true })
          await until(() => outside() === 2)
          bridgeFails = true
          broker.send('zigbee2mqtt/portail', { contact: false })
          broker.send('zigbee2mqtt/portail', { contact: true })
          broker.send('zigbee2mqtt/porte-sas', { contact: false })
          await until(async () => (await get<{ openings: { open: boolean | null }[] }>('/zigbee')).openings.filter((opening) => opening.open).length === 1)
          await new Promise((done) => setTimeout(done, 100))
          bridgeFails = false
          // Les vacances sont aussi une absence : l'état des ouvertures se lit depuis leur début.
          await call(`${url}/vacation`, 'PUT', { enabled: true }, key)
          assert.equal((await get<{ openings: { id: string; alert: boolean }[] }>('/zigbee')).openings.find((opening) => opening.id === 'porte-sas')?.alert, true)
          await call(`${url}/vacation`, 'PUT', { enabled: false }, key)

          // En absence : message, et l'intrusion part (une seule fois pour deux capteurs).
          await call(`${url}/absence`, 'PUT', { away: true }, key)
          broker.send('zigbee2mqtt/portillon', { contact: false })
          await until(async () => (await get<{ active: boolean }>('/intrusion')).active)
          broker.send('zigbee2mqtt/porte-entree', { contact: false })
          await until(async () => (await texts()).filter((text) => text.includes('Ouverture pendant l’absence')).length === 2)
          assert.equal(logged.filter((line) => line.startsWith('intrusion : alarme')).length, 1)
          assert.equal((await get<{ openings: { id: string; alert: boolean }[] }>('/zigbee')).openings.find((opening) => opening.id === 'porte-entree')?.alert, true)

          // Un départ d'intrusion qui échoue est noté, sans faire tomber l'API.
          await call(`${url}/intrusion`, 'PUT', { active: false }, key)
          await until(() => logged.some((line) => line.startsWith('intrusion : arrêtée')))
          logFails = true
          broker.send('zigbee2mqtt/portail', { contact: false })
          await until(async () => (await texts()).filter((text) => text.includes('Ouverture pendant l’absence')).length === 3)
          await new Promise((done) => setTimeout(done, 100))
          logFails = false
          await call(`${url}/intrusion`, 'PUT', { active: false }, key)
        })
      } finally {
        ;(app.locals.zigbeeBus as ZigbeeBus).close()
        ;(app.locals.database as Database).close()
      }
    })
  } finally {
    await broker.close()
    await bridge.close()
    await freebox.close()
  }
})

test('un pont Hue sans détecteurs d’ouverture : le tour de l’entrée lit les lampes sans rien retenir', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  t.mock.method(console, 'error', () => undefined)
  t.mock.method(console, 'log', () => undefined)
  const reads: string[] = []
  const bridge = await listen((req, res) => {
    reads.push(req.url ?? '')
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end('{}')
  })
  try {
    await withTempDir(async (dir) => {
      const config: Config = { ...prepare(dir, false), hue: { url: bridge.url, key: 'cle' } }
      createDatabaseFile(join(config.dataDir, 'events.db'), SCHEMA)
      const app = createApp(config)
      try {
        t.mock.timers.tick(3_000)
        await until(() => reads.some((url) => url.endsWith('/lights')))
        await new Promise((done) => setTimeout(done, 100))
      } finally {
        ;(app.locals.database as Database).close()
      }
    })
  } finally {
    await bridge.close()
  }
})
