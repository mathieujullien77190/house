import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import type { DocStore } from '../lib/docStore.ts'
import { createWifiGuard, wifiBlockedMessage, WIFI_GUARD_TICK_MS } from './wifiGuardService.ts'

const HOUSE = 'AA:00:00:00:00:01'
const STRANGER = 'AA:00:00:00:00:02'
const UNNOTED = 'AA:00:00:00:00:03'

const setup = ({ enabled = true, home = [HOUSE] } = {}) => {
  let text = JSON.stringify({ enabled })
  const store: DocStore = { read: () => text, write: (next) => void (text = next) }
  const excluded: string[] = []
  const box = {
    stations: async () => [HOUSE, STRANGER, UNNOTED],
    macFilter: async () => ({ state: 'blacklist', entries: excluded.map((mac) => ({ id: mac, mac, type: 'blacklist' })) }),
    setExcluded: async (mac: string) => {
      excluded.push(mac)
      return { excluded: true }
    },
  }
  const repo = { homeList: () => home.map((mac) => ({ mac })), guestList: () => [{ mac: STRANGER }] }
  return { guard: createWifiGuard({ box, repo, store } as unknown as Parameters<typeof createWifiGuard>[0]), excluded }
}

test('exclut une seule fois le nouvel appareil noté, jamais la maison', async () => {
  const { guard, excluded } = setup()
  assert.deepEqual(await guard.tick(), [STRANGER])
  assert.deepEqual(await guard.tick(), [])
  assert.deepEqual(excluded, [STRANGER])
})

test('chaque appareil exclu est signalé avec son nom, ou son adresse', async () => {
  for (const [name, expected] of [['Téléphone', 'Téléphone'], [undefined, STRANGER]]) {
    const blocked: unknown[] = []
    const box = { stations: async () => [STRANGER], macFilter: async () => ({ entries: [] }), setExcluded: async () => undefined }
    const repo = { homeList: () => [{ mac: HOUSE }], guestList: () => [{ mac: STRANGER, name }] }
    const store: DocStore = { read: () => '{"enabled":true}', write: () => undefined }
    await createWifiGuard({ box, repo, store, onBlock: (device: unknown) => blocked.push(device) } as unknown as Parameters<typeof createWifiGuard>[0]).tick()
    assert.deepEqual(blocked, [{ mac: STRANGER, name: expected }])
  }
})

test('le message du chat : le nom et l’adresse, ou l’adresse seule, à l’heure de Paris', () => {
  const at = Date.parse('2026-12-13T21:05:00Z')
  assert.equal(wifiBlockedMessage({ mac: STRANGER, name: 'Téléphone' }, at), `📵 **Nouvel appareil WiFi bloqué** · Téléphone (${STRANGER}) · 13/12/2026 22:05`)
  for (const name of [STRANGER, '']) assert.equal(wifiBlockedMessage({ mac: STRANGER, name }, at), `📵 **Nouvel appareil WiFi bloqué** · ${STRANGER} · 13/12/2026 22:05`)
  assert.match(wifiBlockedMessage({ mac: STRANGER, name: '' }), /bloqué/)
})

test('un appareil autorisé reste ; « Exclure » retire l’autorisation', async () => {
  const { guard } = setup()
  guard.allow(STRANGER, true)
  assert.deepEqual(await guard.tick(), [])
  guard.allow(STRANGER, false)
  assert.deepEqual(await guard.tick(), [STRANGER])
})

test('coupé, ou sans liste de la maison : personne', async () => {
  for (const options of [{ enabled: false }, { home: [] as string[] }]) {
    const { guard, excluded } = setup(options)
    await guard.tick()
    assert.deepEqual(excluded, [])
  }
})

test('l’interrupteur : coupé par défaut, document illisible coupé, les autorisés sont gardés', async () => {
  let text = 'pas du json'
  const store: DocStore = { read: () => text, write: (next) => void (text = next) }
  const guard = createWifiGuard({ store } as unknown as Parameters<typeof createWifiGuard>[0])
  assert.deepEqual(guard.get(), { enabled: false })
  text = '{"enabled":"oui","allowed":"x"}'
  assert.deepEqual(guard.get(), { enabled: false })
  guard.allow(STRANGER, true)
  assert.deepEqual(guard.setEnabled(true), { enabled: true })
  assert.deepEqual(JSON.parse(text), { enabled: true, allowed: [STRANGER] })
})

test('aucun inconnu connecté : la box n’est pas interrogée sur son filtrage', async () => {
  const box = {
    stations: async () => [HOUSE],
    macFilter: async () => {
      throw new Error('inutile')
    },
  }
  const repo = { homeList: () => [{ mac: HOUSE }], guestList: () => [] }
  const store: DocStore = { read: () => '{"enabled":true}', write: () => undefined }
  assert.deepEqual(await createWifiGuard({ box, repo, store } as unknown as Parameters<typeof createWifiGuard>[0]).tick(), [])
})

test('start : un tour toutes les 5 s, jamais deux à la fois, les erreurs sont notées', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  const log = mock.method(console, 'error', () => undefined)
  try {
    const failures: unknown[] = [new Error('box muette'), 'refus']
    let turns = 0
    let fail = (_reason: unknown): void => undefined
    const box = {
      stations: () => {
        turns += 1
        return new Promise<string[]>((_resolve, reject) => (fail = reject))
      },
    }
    const repo = { homeList: () => [{ mac: HOUSE }], guestList: () => [] }
    const store: DocStore = { read: () => '{"enabled":true}', write: () => undefined }
    createWifiGuard({ box, repo, store } as unknown as Parameters<typeof createWifiGuard>[0]).start()
    for (const failure of failures) {
      t.mock.timers.tick(WIFI_GUARD_TICK_MS)
      t.mock.timers.tick(WIFI_GUARD_TICK_MS)
      fail(failure)
      await new Promise((resolve) => setImmediate(resolve))
    }
    assert.equal(turns, 2)
    assert.deepEqual(log.mock.calls.map((call) => call.arguments), [['wifi-guard', 'box muette'], ['wifi-guard', 'refus']])
  } finally {
    log.mock.restore()
  }
})
