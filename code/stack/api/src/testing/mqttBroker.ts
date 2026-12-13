// Un courtier MQTT 3.1.1 minimal pour les tests (exclu de la couverture) : connexion, abonnement, publication QoS 0.
import { createServer, type AddressInfo, type Socket } from 'node:net'

export interface FakeBroker {
  url: string
  /** Les sujets demandés en abonnement. */
  subscriptions: string[]
  /** Ce que les clients ont publié. */
  published: { topic: string; payload: unknown }[]
  /** Publie vers les clients connectés. */
  send: (topic: string, payload: unknown) => void
  close: () => Promise<void>
}

const packet = (type: number, body: Buffer): Buffer => {
  const length: number[] = []
  let rest = body.length
  do {
    const digit = rest % 128
    rest = Math.floor(rest / 128)
    length.push(rest > 0 ? digit | 128 : digit)
  } while (rest > 0)
  return Buffer.concat([Buffer.from([type, ...length]), body])
}

/** Un paquet complet du tampon (type, corps, taille totale), ou null s'il en manque une partie. */
const parsePacket = (buffer: Buffer): { type: number; body: Buffer; size: number } | null => {
  let length = 0
  let index = 1
  let factor = 1
  for (;;) {
    if (index >= buffer.length) return null
    const digit = buffer[index]
    length += (digit & 127) * factor
    factor *= 128
    index += 1
    if (digit < 128) break
  }
  return buffer.length < index + length ? null : { type: buffer[0] >> 4, body: buffer.subarray(index, index + length), size: index + length }
}

export const startBroker = (): Promise<FakeBroker> =>
  new Promise((resolve) => {
    const sockets = new Set<Socket>()
    const subscriptions: string[] = []
    const published: { topic: string; payload: unknown }[] = []
    const server = createServer((socket) => {
      sockets.add(socket)
      let pending = Buffer.alloc(0)
      socket.on('error', () => {})
      socket.on('close', () => sockets.delete(socket))
      socket.on('data', (chunk: Buffer) => {
        pending = Buffer.concat([pending, chunk])
        for (let next = parsePacket(pending); next; next = parsePacket(pending)) {
          pending = pending.subarray(next.size)
          const { type, body } = next
          if (type === 1) socket.write(packet(0x20, Buffer.from([0, 0])))
          else if (type === 8) {
            subscriptions.push(body.subarray(4, 4 + body.readUInt16BE(2)).toString())
            socket.write(packet(0x90, Buffer.from([body[0], body[1], 0])))
          } else if (type === 3) {
            const size = body.readUInt16BE(0)
            published.push({ topic: body.subarray(2, 2 + size).toString(), payload: JSON.parse(body.subarray(2 + size).toString()) as unknown })
          } else if (type === 12) socket.write(packet(0xd0, Buffer.alloc(0)))
        }
      })
    })
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo
      resolve({
        url: `mqtt://127.0.0.1:${port}`,
        subscriptions,
        published,
        send: (topic, payload) => {
          const name = Buffer.from(topic)
          const size = Buffer.alloc(2)
          size.writeUInt16BE(name.length)
          const content = Buffer.from(typeof payload === 'string' ? payload : JSON.stringify(payload))
          for (const socket of sockets) socket.write(packet(0x30, Buffer.concat([size, name, content])))
        },
        close: () =>
          new Promise<void>((done) => {
            for (const socket of sockets) socket.destroy()
            server.close(() => done())
          }),
      })
    })
  })

/** Attend (5 s au plus) que la condition soit vraie. */
export const until = async (ready: () => boolean | Promise<boolean>): Promise<void> => {
  for (let tries = 0; tries < 500; tries += 1) {
    if (await ready()) return
    await new Promise((done) => setTimeout(done, 10))
  }
  throw new Error('condition jamais vraie')
}
