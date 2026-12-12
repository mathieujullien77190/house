import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PortStatus, SwitchClient } from '../lib/switchClient.ts'
import { listen } from '../testing/helpers.ts'
import { createPoeService, UnknownCamera } from './poeService.ts'

const status = (port: number, enabled: boolean): PortStatus => ({ port, enabled, powered: enabled, watts: enabled ? 5.5 : 0 })

/** Un faux switch : trois ports, on compte ses lectures et ses ordres. */
const fakeSwitch = () => {
  const calls = { ports: 0, setPoe: [] as [number, boolean][] }
  const client = {
    ports: async () => {
      calls.ports += 1
      return [status(1, false), status(2, true), status(3, true)]
    },
    setPoe: async (port: number, on: boolean) => {
      calls.setPoe.push([port, on])
      return status(port, on)
    },
  } as unknown as SwitchClient
  return { client, calls }
}

/** Un faux go2rtc dont on choisit la réponse à /api/streams. */
const fakeGo2rtc = async () => {
  const reply: { status: number; body: string } = { status: 200, body: '{}' }
  const server = await listen((_req, res) => {
    res.writeHead(reply.status, { 'Content-Type': 'application/json' })
    res.end(reply.body)
  })
  return { server, reply }
}

const streams = (bytes: number | null) =>
  JSON.stringify({ cam1_main: { producers: bytes === null ? [{}, {}] : [{ bytes_recv: bytes }, { bytes_recv: 1 }] } })

test('la liste suit les octets reçus par go2rtc, et se garde 3 secondes', async (t) => {
  const { server, reply } = await fakeGo2rtc()
  try {
    t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 })
    const { client, calls } = fakeSwitch()
    const poe = createPoeService(client, { cam1: 2, cam2: 1 }, () => server.url)

    reply.body = streams(100)
    // première lecture : on suppose que oui s'il y a des octets
    assert.deepEqual(await poe.list(), [
      { camera: 'cam1', port: 2, on: true, powered: true, watts: 5.5, streaming: true },
      { camera: 'cam2', port: 1, on: false, powered: false, watts: 0, streaming: false },
    ])
    // dans les 3 secondes : le cache, sans interroger le switch
    t.mock.timers.tick(2999)
    await poe.list()
    assert.equal(calls.ports, 1)

    // les octets n'ont pas grandi : plus de flux
    t.mock.timers.tick(10_000)
    assert.equal((await poe.list())[0].streaming, false)
    // ils ont grandi
    reply.body = streams(500)
    t.mock.timers.tick(10_000)
    assert.equal((await poe.list())[0].streaming, true)
    // aucun octet compté (producteurs sans bytes_recv) : pas de flux
    reply.body = streams(null)
    t.mock.timers.tick(10_000)
    assert.equal((await poe.list())[0].streaming, false)
    // flux inconnu de go2rtc : pas de flux
    reply.body = '{}'
    t.mock.timers.tick(10_000)
    assert.equal((await poe.list())[0].streaming, false)
    // go2rtc répond une erreur : pas de flux
    reply.status = 500
    t.mock.timers.tick(10_000)
    assert.equal((await poe.list())[0].streaming, false)
    assert.equal(calls.ports, 6)
  } finally {
    await server.close()
  }
})

test('si go2rtc est injoignable, la caméra n’est pas en flux', async () => {
  const { client } = fakeSwitch()
  const poe = createPoeService(client, { cam1: 2 }, () => 'http://127.0.0.1:1')
  assert.equal((await poe.list())[0].streaming, false)
})

test('allumer ou couper une caméra connue commande son port et vide le cache', async () => {
  const { server, reply } = await fakeGo2rtc()
  try {
    reply.body = streams(10)
    const { client, calls } = fakeSwitch()
    const poe = createPoeService(client, { cam1: 3 }, () => server.url)
    await poe.list()
    // les octets n'ont pas grandi depuis la liste : pas de flux
    const power = await poe.set('cam1', false)
    assert.deepEqual(calls.setPoe, [[3, false]])
    assert.deepEqual(power, { camera: 'cam1', port: 3, on: false, powered: false, watts: 0, streaming: false })
    await poe.list()
    assert.equal(calls.ports, 2)
  } finally {
    await server.close()
  }
})

test('une caméra inconnue, même nommée comme une méthode d’objet, est refusée', async () => {
  const { client, calls } = fakeSwitch()
  const poe = createPoeService(client, { cam1: 3 }, () => 'http://127.0.0.1:1')
  await assert.rejects(() => poe.set('constructor', true), UnknownCamera)
  await assert.rejects(() => poe.set('absente', true), UnknownCamera)
  assert.deepEqual(calls.setPoe, [])
})

test('avec un deuxième switch : la liste réunit les deux, et chaque caméra est commandée sur son switch', async () => {
  const first = fakeSwitch()
  const second = fakeSwitch()
  const poe = createPoeService(first.client, { cam1: 2 }, () => 'http://127.0.0.1:1', [{ client: second.client, ports: { cam2: 3 } }])
  assert.deepEqual(
    (await poe.list()).map((power) => [power.camera, power.port]),
    [
      ['cam1', 2],
      ['cam2', 3],
    ],
  )
  assert.deepEqual([first.calls.ports, second.calls.ports], [1, 1])
  await poe.set('cam2', false)
  assert.deepEqual(first.calls.setPoe, [])
  assert.deepEqual(second.calls.setPoe, [[3, false]])
  await poe.set('cam1', true)
  assert.deepEqual(first.calls.setPoe, [[2, true]])
  await assert.rejects(() => poe.set('absente', true), UnknownCamera)
})

test('une caméra connue sur aucun port est listée sans mesure : son flux seul dit si elle marche', async () => {
  const { server, reply } = await fakeGo2rtc()
  try {
    reply.body = streams(100)
    const { client } = fakeSwitch()
    const poe = createPoeService(client, { cam2: 1 }, () => server.url, [], ['cam1', 'cam2'])
    assert.deepEqual(await poe.list(), [
      { camera: 'cam2', port: 1, on: false, powered: false, watts: 0, streaming: false },
      { camera: 'cam1', port: 0, on: true, powered: true, watts: 0, streaming: true },
    ])
    // elle n'est pas pilotable : pas de port
    await assert.rejects(() => poe.set('cam1', true), UnknownCamera)
  } finally {
    await server.close()
  }
})

test('une caméra sans enregistreur : sa page répond (ou non) en 2 s', async () => {
  const { server, reply } = await fakeGo2rtc()
  try {
    const { client } = fakeSwitch()
    const alive = await listen((_req, res) => res.end('ok'))
    const broken = await listen((_req, res) => {
      res.statusCode = 500
      res.end('non')
    })
    try {
      const probes = { salon: `${alive.url}/`, panne: `${broken.url}/`, absente: 'http://127.0.0.1:1/' }
      const poe = createPoeService(client, {}, () => server.url, [], ['salon', 'panne', 'absente'], probes)
      assert.deepEqual(await poe.list(), [
        { camera: 'salon', port: 0, on: true, powered: true, watts: 0, streaming: true },
        { camera: 'panne', port: 0, on: false, powered: false, watts: 0, streaming: false },
        { camera: 'absente', port: 0, on: false, powered: false, watts: 0, streaming: false },
      ])
      assert.equal(reply.status, 200)
      // Une caméra coupée par l'utilisateur (`wanted` faux) est éteinte sans interroger sa page ; voulue, elle répond comme avant.
      let on = false
      const gated = createPoeService(client, {}, () => server.url, [], ['salon'], { salon: `${alive.url}/` }, { salon: () => on })
      assert.equal((await gated.list())[0].on, false)
      on = true
      const again = createPoeService(client, {}, () => server.url, [], ['salon'], { salon: `${alive.url}/` }, { salon: () => on })
      assert.equal((await again.list())[0].on, true)
    } finally {
      await alive.close()
      await broken.close()
    }
  } finally {
    await server.close()
  }
})
