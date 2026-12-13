// La liaison MQTT avec Zigbee2MQTT (conteneurs `mosquitto` et `zigbee2mqtt`) : on écoute tout `zigbee2mqtt/#`, on y publie les demandes.
// Sans courtier (clé pas encore branchée), la connexion est retentée en silence.
import mqtt from 'mqtt'

export interface ZigbeeBus {
  publish: (topic: string, payload: unknown) => void
  listen: (handler: (topic: string, payload: string) => void) => void
  /** Coupe la liaison, sans nouvelle tentative. */
  close: () => void
}

export const createZigbeeBus = (url: string): ZigbeeBus => {
  const client = mqtt.connect(url, { reconnectPeriod: 10_000 })
  client.on('error', () => {})
  client.on('connect', () => void client.subscribe('zigbee2mqtt/#'))
  return {
    publish: (topic, payload) => void client.publish(topic, JSON.stringify(payload)),
    close: () => void client.end(true),
    listen: (handler) => {
      client.on('message', (topic, payload) => handler(topic, payload.toString()))
      client.on('close', () => handler('zigbee2mqtt/bridge/state', '{"state":"offline"}'))
    },
  }
}
