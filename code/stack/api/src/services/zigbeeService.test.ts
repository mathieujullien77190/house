import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { ALERT_EVERY_MS, createGateNotice, createZigbeeService, openingMessage, OPENINGS, PAIR_SECONDS } from './zigbeeService.ts'

const setup = (initial: string | null = null, readError: string | null = null) => {
  const state = { at: 1_000_000, away: false }
  const published: [string, unknown][] = []
  const opened: string[] = []
  const alerts: [string, number][] = []
  let handler = (_topic: string, _payload: string): void => undefined
  const store = memoryDoc(initial, readError)
  const zigbee = createZigbeeService({
    bus: {
      publish: (topic, payload) => void published.push([topic, payload]),
      listen: (next) => void (handler = next),
    },
    store,
    away: () => state.away,
    onOpen: (id) => opened.push(id),
    onAlert: (opening, at) => alerts.push([opening.name, at]),
    now: () => state.at,
  })
  const send = (path: string, message: unknown): void => handler(`zigbee2mqtt/${path}`, typeof message === 'string' ? message : JSON.stringify(message))
  const opening = (id: string) => zigbee.get().openings.find((item) => item.id === id)
  return { zigbee, state, published, opened, alerts, store, send, opening }
}

test('au départ : hors ligne, tous les emplacements, rien d’associé ni d’ouvert', () => {
  const { zigbee } = setup()
  const { online, pairing, openings } = zigbee.get()
  assert.deepEqual([online, pairing], [false, null])
  assert.equal(openings.length, OPENINGS.length)
  assert.deepEqual(openings[1], { id: 'portillon', name: 'Portillon', paired: false, open: null, battery: null, at: null, alert: false })
})

test('la passerelle dit si elle est en ligne et quels capteurs elle connaît', () => {
  const { zigbee, send, opening } = setup()
  send('bridge/state', { state: 'online' })
  assert.equal(zigbee.get().online, true)
  send('bridge/state', 'pas du json')
  assert.equal(zigbee.get().online, false)
  send('bridge/devices', [{ friendly_name: 'portail' }, null])
  send('bridge/devices', { friendly_name: 'portillon' })
  assert.equal(opening('portail')?.paired, true)
  assert.equal(opening('portillon')?.paired, false)
})

test('un capteur : état gardé, pile retenue, date seulement au changement ; une ouverture est annoncée', () => {
  const { state, send, opening, opened, alerts, store } = setup()
  send('portail', { contact: false, battery: 90 })
  assert.deepEqual(opening('portail'), { id: 'portail', name: 'Portail', paired: false, open: true, battery: 90, at: 1_000_000, alert: false })
  state.at += 5000
  send('portail', { contact: false })
  assert.deepEqual([opening('portail')?.at, opening('portail')?.battery], [1_000_000, 90])
  send('portail', { contact: true })
  assert.deepEqual([opening('portail')?.open, opening('portail')?.at], [false, 1_005_000])
  assert.deepEqual(opened, ['portail'])
  assert.deepEqual(alerts, [])
  assert.match(store.text() ?? '', /"portail"/)
  send('portail', { battery: 10 })
  send('inconnu', { contact: false })
  send('portillon', 'x')
  assert.equal(opening('portail')?.battery, 90)
  assert.equal(opening('portillon')?.open, null)
})

test('en absence : une alerte par capteur et par minute, signalée tant qu’il est ouvert', () => {
  const { state, send, opening, alerts } = setup()
  state.away = true
  const toggle = (): void => {
    send('portail', { contact: true })
    send('portail', { contact: false })
  }
  toggle()
  assert.equal(opening('portail')?.alert, true)
  state.at += ALERT_EVERY_MS - 1
  toggle()
  state.at += 1
  toggle()
  send('portillon', { contact: false })
  assert.deepEqual(alerts, [
    ['Portail', 1_000_000],
    ['Portail', 1_000_000 + ALERT_EVERY_MS],
    ['Portillon', 1_000_000 + ALERT_EVERY_MS],
  ])
  state.away = false
  assert.equal(opening('portail')?.alert, false)
})

test('associer : le premier capteur interrogé avec succès prend le nom de l’emplacement, puis le réseau se referme', () => {
  const { zigbee, send, published } = setup()
  assert.equal(zigbee.pair('cave'), false)
  send('bridge/devices', [{ friendly_name: 'portillon' }])
  assert.equal(zigbee.pair('portillon'), false)
  assert.deepEqual(published, [])
  assert.equal(zigbee.pair('portail'), true)
  assert.equal(zigbee.get().pairing, 'portail')
  assert.deepEqual(published, [['zigbee2mqtt/bridge/request/permit_join', { time: PAIR_SECONDS }]])
  const interview = { type: 'device_interview', data: { ieee_address: '0x1', status: 'successful' } }
  send('bridge/event', { ...interview, type: 'device_joined' })
  send('bridge/event', { ...interview, data: { ieee_address: '0x1', status: 'started' } })
  send('bridge/event', { ...interview, data: { status: 'successful' } })
  send('bridge/event', { type: 'device_interview' })
  assert.equal(published.length, 1)
  send('bridge/event', interview)
  assert.deepEqual(published.slice(1), [
    ['zigbee2mqtt/bridge/request/device/rename', { from: '0x1', to: 'portail' }],
    ['zigbee2mqtt/bridge/request/permit_join', { time: 0 }],
  ])
  assert.equal(zigbee.get().pairing, null)
  send('bridge/event', interview)
  assert.equal(published.length, 3)
})

test('l’association expire avec le réseau, ou s’annule', () => {
  const { zigbee, state, send, published } = setup()
  zigbee.pair('portail')
  state.at += PAIR_SECONDS * 1000
  assert.equal(zigbee.get().pairing, null)
  send('bridge/event', { type: 'device_interview', data: { ieee_address: '0x1', status: 'successful' } })
  assert.equal(published.length, 1)
  zigbee.pair('portail')
  zigbee.cancel()
  assert.equal(zigbee.get().pairing, null)
  assert.deepEqual(published.at(-1), ['zigbee2mqtt/bridge/request/permit_join', { time: 0 }])
})

test('un document illisible ou absent : aucun état connu', () => {
  for (const { zigbee } of [setup('pas du json'), setup('3'), setup(null, 'EISDIR')]) assert.equal(zigbee.get().openings[0].open, null)
})

test('sans écoute d’ouverture ni d’alerte, rien ne casse', () => {
  let handler = (_topic: string, _payload: string): void => undefined
  const zigbee = createZigbeeService({ bus: { publish: () => undefined, listen: (next) => void (handler = next) }, store: memoryDoc(), away: () => true })
  handler('zigbee2mqtt/portail', '{"contact":false}')
  assert.equal(zigbee.get().openings.find((item) => item.id === 'portail')?.alert, true)
})

test('le message d’une ouverture pendant l’absence, à l’heure de Paris', () => {
  assert.equal(openingMessage({ name: 'Portail' }, Date.parse('2026-12-13T21:05:00Z')), '🚨 **Ouverture pendant l’absence** · Portail · 13/12/2026 22:05')
})

test('le message du portail et du portillon, au plus un par minute et par capteur, rien pour les autres', () => {
  let at = Date.parse('2026-12-13T21:05:00Z')
  const notice = createGateNotice(() => at)
  assert.equal(notice('porte-entree'), null)
  assert.equal(notice('portail'), '🚪 **Portail ouvert** · 22:05')
  at += 59_000
  assert.equal(notice('portail'), null)
  assert.equal(notice('portillon'), '🚪 **Portillon ouvert** · 22:05')
  at += 1_000
  assert.equal(notice('portail'), '🚪 **Portail ouvert** · 22:06')
})
