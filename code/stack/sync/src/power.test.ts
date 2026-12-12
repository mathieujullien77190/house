// Tests de la consommation : fichier du processeur et PoE des caméras (https simulé).
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import https from 'node:https'
import { syncBuiltinESMExports } from 'node:module'
import { writeFileSync } from 'node:fs'
import { afterEach, mock, test } from 'node:test'
import { fetchAcPower, fetchCameraPower, fetchDeskPower, fetchFridgePower, fetchWasherPower, fetchHeatingPower, fetchLampPower, fetchRackPower, parseAcPower, parseHeatingPower, parseRackPower, parseTvPower, fetchTvPower, TV_ON_WATTS, TV_OFF_WATTS, parseCameras, parseLamps, parseCpuPower, readCpuPower, sendApi, type ApiTarget } from './power.ts'
import { tempDir } from './testing.ts'

afterEach(() => {
  mock.restoreAll()
  syncBuiltinESMExports()
})

const target: ApiTarget = { url: 'https://api:8080', key: 'k', ca: 'CA', servername: 'localhost' }

/** Remplace https.request : `script` joue la réponse (ou l'erreur) quand la requête est envoyée. */
const fakeApi = (script: (req: EventEmitter & { destroy: (error?: Error) => void }, answer: (status: number, body: string) => void) => void) => {
  const calls: unknown[][] = []
  mock.method(https, 'request', (...args: unknown[]) => {
    calls.push(args)
    const callback = args[2] as (res: EventEmitter & { statusCode: number; setEncoding: () => void }) => void
    const req = Object.assign(new EventEmitter(), {
      destroy: (error?: Error) => void (error && req.emit('error', error)),
      end: () =>
        script(req, (status, body) => {
          const res = Object.assign(new EventEmitter(), { statusCode: status, setEncoding: () => undefined, resume: () => undefined })
          callback(res)
          res.emit('data', body)
          res.emit('end')
        }),
    })
    return req
  })
  syncBuiltinESMExports()
  return calls
}

test('parseCpuPower : watts et âge ; trop vieux ou incomplet = null', () => {
  assert.deepEqual(parseCpuPower(JSON.stringify({ watts: 12, at: 100 }), 130), { watts: 12, ageSeconds: 30 })
  assert.equal(parseCpuPower(JSON.stringify({ watts: 12, at: 100 }), 90)?.ageSeconds, 0)
  assert.equal(parseCpuPower(JSON.stringify({ watts: 12, at: 100 }), 161), null)
  assert.equal(parseCpuPower(JSON.stringify({ watts: 'x', at: 100 }), 100), null)
  assert.equal(parseCpuPower(JSON.stringify({ watts: 1, at: 'x' }), 100), null)
  assert.equal(parseCpuPower('{', 100), null)
})

test('readCpuPower lit le fichier de l\'hôte', async () => {
  const dir = tempDir()
  writeFileSync(`${dir}/cpu.json`, JSON.stringify({ watts: 9, at: Math.floor(Date.now() / 1000) }))
  assert.equal((await readCpuPower(`${dir}/cpu.json`))?.watts, 9)
  assert.equal(await readCpuPower(`${dir}/absent.json`), null)
})

test('parseCameras : les entrées complètes seulement', () => {
  assert.deepEqual(parseCameras([{ camera: 'a', watts: 4.5, powered: true }, { camera: 'b', watts: 0 }, { camera: 3, watts: 1 }, { camera: 'c', watts: 'x' }]), [
    { camera: 'a', watts: 4.5, powered: true },
    { camera: 'b', watts: 0, powered: false },
  ])
  assert.equal(parseCameras({}), null)
})

test('parseLamps : une fois par lampe, sans estimation ou « à placer » = laissée de côté', () => {
  const lamp = (id: unknown, name: unknown, watts: unknown, on?: unknown, reachable?: unknown) => ({ id, name, watts, on, reachable })
  assert.deepEqual(
    parseLamps([
      { lights: [lamp('3', 'Plafonnier', 4.5, true), lamp('4', 'Sans modèle', null), lamp(5, 'Numéro', 1, true, false), lamp('1', 'À placer', 2)] },
      { lights: [lamp('3', 'Plafonnier', 4.5, true), lamp('6', 7, 1), lamp(undefined, 'Sans id', 1)] },
      { lights: 'x' },
      null,
    ]),
    [
      { lamp: 'Plafonnier', watts: 4.5, on: true },
      { lamp: 'Numéro', watts: 1, on: false },
    ],
  )
  assert.equal(parseLamps({}), null)
})

test('fetchLampPower : lit /hue', async () => {
  const calls = fakeApi((_req, answer) => answer(200, JSON.stringify([{ lights: [{ id: '3', name: 'Spot', watts: 2, on: true, reachable: true }] }])))
  assert.deepEqual(await fetchLampPower(target), [{ lamp: 'Spot', watts: 2, on: true }])
  assert.equal(calls[0]?.[0], 'https://api:8080/hue')
})

test('parseAcPower : les unités qui répondent et donnent une puissance ; allumée = commandée en marche', () => {
  assert.deepEqual(
    parseAcPower({
      units: [
        { id: 'chambre-matou', name: 'Chambre Matou', reachable: true, power: false, watts: 540 },
        { id: 'salon', name: 'Salon', reachable: true, power: true, watts: 12 },
        { id: 'muette', name: 'Muette', reachable: false, power: false, watts: 3 },
        { id: 'sans-puissance', name: 'Sans puissance', reachable: true, power: true, watts: null },
        { id: 'infinie', name: 'Infinie', reachable: true, power: true, watts: Infinity },
        { id: 7, name: 'Numéro', reachable: true, watts: 1 },
        { id: 'sans-nom', reachable: true, watts: 1 },
        null,
      ],
    }),
    [
      { unit: 'chambre-matou', name: 'Chambre Matou', watts: 540, on: false },
      { unit: 'salon', name: 'Salon', watts: 12, on: true },
    ],
  )
  assert.equal(parseAcPower({ units: 'x' }), null)
  assert.equal(parseAcPower({}), null)
  assert.equal(parseAcPower(null), null)
})

test('fetchAcPower : lit /ac', async () => {
  const calls = fakeApi((_req, answer) => answer(200, JSON.stringify({ units: [{ id: 'salon', name: 'Salon', reachable: true, power: true, watts: 12 }] })))
  assert.deepEqual(await fetchAcPower(target), [{ unit: 'salon', name: 'Salon', watts: 12, on: true }])
  assert.equal(calls[0]?.[0], 'https://api:8080/ac')
})

test('parseRackPower : la puissance de la baie, ou null si elle n’est pas lisible', () => {
  assert.deepEqual(parseRackPower({ watts: 41.5, on: true, todayWh: 3 }), { watts: 41.5 })
  assert.equal(parseRackPower({ watts: '41' }), null)
  assert.equal(parseRackPower({ watts: Number.NaN }), null)
  assert.equal(parseRackPower(null), null)
})

test('parseHeatingPower : la puissance et l’état de la prise du chauffage ; une prise qui ne mesure pas = null', () => {
  assert.deepEqual(parseHeatingPower({ watts: 1800, on: true }), { watts: 1800, on: true })
  assert.deepEqual(parseHeatingPower({ watts: 0 }), { watts: 0, on: false })
  assert.equal(parseHeatingPower({ on: true, watts: null }), null)
  assert.equal(parseHeatingPower({ watts: Number.POSITIVE_INFINITY }), null)
  assert.equal(parseHeatingPower(null), null)
})

test('parseTvPower : la box active = télé allumée, sinon 1 W, pas de lecteur = null', () => {
  assert.deepEqual(parseTvPower({ devices: [{ type: 'tv' }, { type: 'freebox_pop', active: true }] }), { watts: TV_ON_WATTS, on: true })
  assert.deepEqual(parseTvPower({ devices: [{ type: 'freebox_pop', active: false }] }), { watts: TV_OFF_WATTS, on: false })
  assert.equal(parseTvPower({ devices: [{ type: 'tv' }, { name: 'x' }] }), null)
  assert.equal(parseTvPower({ devices: {} }), null)
  assert.equal(parseTvPower(null), null)
})

test('fetchTvPower : lit /box', async () => {
  const calls = fakeApi((_req, answer) => answer(200, JSON.stringify({ devices: [{ type: 'freebox_pop', active: true }] })))
  assert.deepEqual(await fetchTvPower(target), { watts: TV_ON_WATTS, on: true })
  assert.deepEqual(calls.map((call) => call[0]), ['https://api:8080/box'])
})

test('fetchFridgePower : lit /fridge', async () => {
  const calls = fakeApi((_req, answer) => answer(200, JSON.stringify({ watts: 62, on: true })))
  assert.deepEqual(await fetchFridgePower(target), { watts: 62 })
  assert.deepEqual(calls.map((call) => call[0]), ['https://api:8080/fridge'])
})

test('fetchRackPower : lit /rack ; fetchHeatingPower : lit /plug', async () => {
  const calls = fakeApi((_req, answer) => answer(200, JSON.stringify({ watts: 40, on: true })))
  assert.deepEqual(await fetchRackPower(target), { watts: 40 })
  assert.deepEqual(await fetchHeatingPower(target), { watts: 40, on: true })
  assert.deepEqual(calls.map((call) => call[0]), ['https://api:8080/rack', 'https://api:8080/plug'])
})

test('fetchCameraPower : réponse valable', async () => {
  const calls = fakeApi((_req, answer) => answer(200, JSON.stringify([{ camera: 'a', watts: 3, powered: true }])))
  assert.deepEqual(await fetchCameraPower(target), [{ camera: 'a', watts: 3, powered: true }])
  assert.equal(calls[0]?.[0], 'https://api:8080/poe')
})

test('fetchCameraPower : code refusé, réponse inattendue ou illisible', async () => {
  fakeApi((_req, answer) => answer(500, ''))
  await assert.rejects(fetchCameraPower(target), /réponse 500/)
  mock.restoreAll()
  fakeApi((_req, answer) => answer(200, '{}'))
  await assert.rejects(fetchCameraPower(target), /inattendue/)
  mock.restoreAll()
  fakeApi((_req, answer) => answer(200, 'pas du json'))
  await assert.rejects(fetchCameraPower(target), /illisible/)
})

test('fetchCameraPower : erreur réseau et délai dépassé', async () => {
  fakeApi((req) => req.emit('error', new Error('refusé')))
  await assert.rejects(fetchCameraPower(target), /API : refusé/)
  mock.restoreAll()
  fakeApi((req) => req.emit('timeout'))
  await assert.rejects(fetchCameraPower(target), /pas de réponse/)
})

test('sendApi : un ordre JSON avec la clé, réussi pour tout code 2xx', async () => {
  const calls = fakeApi((_req, answer) => answer(204, ''))
  await sendApi(target, 'PUT', '/hue/lights/3', { on: true })
  assert.equal(calls[0]?.[0], 'https://api:8080/hue/lights/3')
  const options = calls[0]?.[1] as { method: string; headers: Record<string, string | number>; ca: string }
  assert.deepEqual([options.method, options.headers['X-House-Key'], options.headers['Content-Type'], options.headers['Content-Length'], options.ca], ['PUT', 'k', 'application/json', 11, 'CA'])
})

test('sendApi : code refusé, erreur réseau et délai dépassé', async () => {
  fakeApi((_req, answer) => answer(500, ''))
  await assert.rejects(sendApi(target, 'POST', '/x', {}), /réponse 500/)
  mock.restoreAll()
  fakeApi((_req, answer) => answer(302, ''))
  await assert.rejects(sendApi(target, 'POST', '/x', {}), /réponse 302/)
  mock.restoreAll()
  fakeApi((req) => req.emit('error', new Error('refusé')))
  await assert.rejects(sendApi(target, 'PUT', '/x', {}), /API : refusé/)
  mock.restoreAll()
  fakeApi((req) => req.emit('timeout'))
  await assert.rejects(sendApi(target, 'PUT', '/x', {}), /pas de réponse/)
})

test('fetchDeskPower : lit /desk ; fetchWasherPower : lit /washer', async () => {
  const calls = fakeApi((_req, answer) => answer(200, JSON.stringify({ watts: 80, on: true })))
  assert.deepEqual(await fetchDeskPower(target), { watts: 80 })
  assert.deepEqual(await fetchWasherPower(target), { watts: 80 })
  assert.deepEqual(calls.map((call) => call[0]), ['https://api:8080/desk', 'https://api:8080/washer'])
})
