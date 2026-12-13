import assert from 'node:assert/strict'
import { test } from 'node:test'
import { startBroker, until } from '../testing/mqttBroker.ts'
import { createZigbeeBus } from './zigbeeBus.ts'

test('abonnement à zigbee2mqtt, messages reçus, demandes publiées en JSON, courtier perdu = hors ligne', async () => {
  const broker = await startBroker()
  const bus = createZigbeeBus(broker.url)
  const seen: [string, string][] = []
  try {
    bus.listen((topic, payload) => seen.push([topic, payload]))
    await until(() => broker.subscriptions.length === 1)
    assert.deepEqual(broker.subscriptions, ['zigbee2mqtt/#'])
    broker.send('zigbee2mqtt/portail', { contact: false })
    await until(() => seen.length === 1)
    assert.deepEqual(seen[0], ['zigbee2mqtt/portail', '{"contact":false}'])
    bus.publish('zigbee2mqtt/bridge/request/permit_join', { time: 0 })
    await until(() => broker.published.length === 1)
    assert.deepEqual(broker.published, [{ topic: 'zigbee2mqtt/bridge/request/permit_join', payload: { time: 0 } }])
    await broker.close()
    await until(() => seen.length === 2)
    assert.deepEqual(seen[1], ['zigbee2mqtt/bridge/state', '{"state":"offline"}'])
  } finally {
    bus.close()
    await broker.close()
  }
})

test('sans courtier : l’erreur de connexion est avalée', async () => {
  const broker = await startBroker()
  await broker.close()
  const bus = createZigbeeBus(broker.url)
  await new Promise((done) => setTimeout(done, 100))
  bus.close()
})
