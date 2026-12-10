// Le client Google Cast (protocole CASTV2) réduit au nécessaire : lancer le lecteur standard du Chromecast (Default Media Receiver), lui donner une adresse vidéo, et l'arrêter.
// Écrit ici plutôt qu'avec une bibliothèque : `castv2` n'est plus entretenu, n'est pas typé et amène une vieille version de protobufjs ; il ne nous faut qu'un message protobuf de six champs
// et quatre espaces de noms. Ni pause ni volume.
// Transport : TLS vers le port 8009 (certificat propre à l'appareil, non vérifiable), chaque message précédé de sa taille sur 4 octets.
// Les erreurs ne portent que des textes fixes : l'adresse de la vidéo contient un jeton, elle ne va ni dans une erreur ni dans un journal.
import { connect as tlsConnect } from 'node:tls'
import type { Duplex } from 'node:stream'

export const CAST_PORT = 8009
/** Le lecteur standard de Google. */
export const DEFAULT_RECEIVER = 'CC1AD845'

export const NS_CONNECTION = 'urn:x-cast:com.google.cast.tp.connection'
export const NS_HEARTBEAT = 'urn:x-cast:com.google.cast.tp.heartbeat'
export const NS_RECEIVER = 'urn:x-cast:com.google.cast.receiver'
export const NS_MEDIA = 'urn:x-cast:com.google.cast.media'

const SENDER = 'sender-0'
const PLATFORM = 'receiver-0'
const MAX_FRAME = 64 * 1024
const TIMEOUT_MS = 45_000
const HEARTBEAT_MS = 5000
/** Sans rien recevoir pendant ce nombre de battements, la connexion est tenue pour perdue. */
const SILENT_BEATS = 4

export interface CastMessage {
  source: string
  destination: string
  namespace: string
  payload: string
}

const varint = (value: number): number[] => {
  const bytes: number[] = []
  let rest = value
  while (rest > 0x7f) {
    bytes.push((rest & 0x7f) | 0x80)
    rest >>>= 7
  }
  bytes.push(rest)
  return bytes
}

const textField = (field: number, text: string): Buffer => {
  const bytes = Buffer.from(text, 'utf8')
  return Buffer.concat([Buffer.from([(field << 3) | 2, ...varint(bytes.length)]), bytes])
}

/** Un message prêt à envoyer : sa taille puis le protobuf `CastMessage` (version 0, charge utile en texte). */
export const encodeMessage = ({ source, destination, namespace, payload }: CastMessage): Buffer => {
  const body = Buffer.concat([
    Buffer.from([0x08, 0]),
    textField(2, source),
    textField(3, destination),
    textField(4, namespace),
    Buffer.from([0x28, 0]),
    textField(6, payload),
  ])
  const size = Buffer.alloc(4)
  size.writeUInt32BE(body.length)
  return Buffer.concat([size, body])
}

/** Le protobuf (sans sa taille). Les champs inutiles sont sautés. */
export const decodeMessage = (body: Buffer): CastMessage => {
  let at = 0
  const readVarint = (): number => {
    let value = 0
    for (let shift = 0; shift < 35; shift += 7) {
      const byte = body[at++]
      if (byte === undefined) break
      value += (byte & 0x7f) * 2 ** shift
      if (byte < 0x80) return value
    }
    throw new Error('cast: bad message')
  }
  const texts: Record<number, string> = {}
  while (at < body.length) {
    const tag = readVarint()
    const wire = tag & 7
    if (wire === 0) readVarint()
    else if (wire === 2) {
      const size = readVarint()
      texts[tag >>> 3] = body.toString('utf8', at, at + size)
      at += size
    } else throw new Error('cast: bad message')
  }
  return { source: texts[2] ?? '', destination: texts[3] ?? '', namespace: texts[4] ?? '', payload: texts[6] ?? '' }
}

export interface CastSession {
  /** Arrête le lecteur sur la télé et ferme la connexion. */
  stop: () => void
}

/** Ce que l'appareil lit : par défaut le direct d'une caméra (HLS en continu) ; un son (`audio/wav`, `BUFFERED`) pour l'enceinte. */
export interface CastMedia {
  contentType: string
  streamType: 'LIVE' | 'BUFFERED'
  /** Le volume de l'appareil pendant la lecture (0 à 1), remis comme avant à la fin ; absent : on n'y touche pas. */
  volume?: number
  /** Le son recommence quand il finit, jusqu'à l'arrêt (un ordre vocal « arrête », `stop`) ou la perte de l'appareil. */
  loop?: boolean
}

export const LIVE_MEDIA: CastMedia = { contentType: 'application/x-mpegURL', streamType: 'LIVE' }

export interface CastClient {
  /** Lance le média à cette adresse ; `onEnd` : l'appareil ne le joue plus (autre application, arrêt, fin du son, connexion perdue). */
  play: (url: string, title: string, onEnd: () => void, media?: CastMedia) => Promise<CastSession>
}

export interface CastClientOptions {
  host: string
  port?: number
  timeoutMs?: number
  heartbeatMs?: number
  /** La connexion (TLS par défaut) ; les tests en donnent une autre. `ready` est appelé quand on peut écrire. */
  connect?: (host: string, port: number, ready: () => void) => Duplex
}

interface Reply {
  type?: string
  status?: unknown
}

interface ReceiverStatus {
  applications?: { appId?: string; sessionId?: string; transportId?: string }[]
  volume?: { level?: number }
}

interface MediaStatus {
  playerState?: string
  idleReason?: string
}

const parse = (payload: string): Reply => {
  try {
    return (JSON.parse(payload) ?? {}) as Reply
  } catch {
    return {}
  }
}

const secureConnect = (host: string, port: number, ready: () => void): Duplex =>
  // Le certificat d'un Chromecast est le sien : rien à vérifier, la connexion reste sur le réseau de la maison.
  tlsConnect({ host, port, rejectUnauthorized: false }, ready)

export const createCastClient = ({ host, port = CAST_PORT, timeoutMs = TIMEOUT_MS, heartbeatMs = HEARTBEAT_MS, connect = secureConnect }: CastClientOptions): CastClient => ({
  play: (url, title, onEnd, media = LIVE_MEDIA) =>
    new Promise<CastSession>((resolve, reject) => {
      let buffer = Buffer.alloc(0)
      let app: { sessionId: string; transportId: string } | null = null
      let playing = false
      let over = false
      let silent = 0
      let requestId = 0
      // Le volume : `asking` tant que l'état de l'appareil n'est pas lu ; `before` le volume à remettre à la fin (null : rien à remettre).
      let asking = media.volume !== undefined
      const loop = media.loop === true
      let before: number | null = null
      // Le lecteur lancé, à qui l'on envoie les chargements (vide tant qu'il n'est pas lancé).
      let transport = ''

      const send = (destination: string, namespace: string, message: Record<string, unknown>) => {
        socket.write(encodeMessage({ source: SENDER, destination, namespace, payload: JSON.stringify(message) }))
      }
      const close = () => {
        over = true
        clearTimeout(deadline)
        clearInterval(beat)
        // Le volume d'avant est remis avant de fermer : `end` envoie ce qui est en attente.
        if (before !== null) {
          socket.write(encodeMessage({ source: SENDER, destination: PLATFORM, namespace: NS_RECEIVER, payload: JSON.stringify({ type: 'SET_VOLUME', volume: { level: before, muted: false }, requestId: ++requestId }) }))
        }
        socket.end()
      }
      const launch = () => send(PLATFORM, NS_RECEIVER, { type: 'LAUNCH', appId: DEFAULT_RECEIVER, requestId: ++requestId })
      const stop = () => {
        if (over) return
        if (app) send(PLATFORM, NS_RECEIVER, { type: 'STOP', sessionId: app.sessionId, requestId: ++requestId })
        close()
      }
      /** La fin subie : pendant le lancement c'est un échec, ensuite on prévient. */
      const fail = (reason: string) => {
        if (over) return
        if (playing) {
          close()
          onEnd()
          return
        }
        stop()
        reject(new Error(`cast: ${reason}`))
      }

      const onReceiver = (reply: Reply) => {
        if (reply.type === 'LAUNCH_ERROR') return fail('launch refused')
        if (reply.type !== 'RECEIVER_STATUS') return
        const status = reply.status as ReceiverStatus | undefined
        if (asking) {
          // Le volume du moment est noté avant de lancer le lecteur (il est réglé une fois le lecteur lancé : réglé avant, l'enceinte a refusé le lancement).
          asking = false
          before = typeof status?.volume?.level === 'number' ? status.volume.level : null
          launch()
          return
        }
        const applications = status?.applications ?? []
        if (app) {
          const mine = app.sessionId
          if (!applications.some((one) => one.sessionId === mine)) {
            app = null
            fail('receiver closed')
          }
          return
        }
        const launched = applications.find((one) => one.appId === DEFAULT_RECEIVER)
        if (!launched?.sessionId || !launched.transportId) return
        app = { sessionId: launched.sessionId, transportId: launched.transportId }
        transport = launched.transportId
        send(app.transportId, NS_CONNECTION, { type: 'CONNECT' })
        if (media.volume !== undefined) send(PLATFORM, NS_RECEIVER, { type: 'SET_VOLUME', volume: { level: media.volume, muted: false }, requestId: ++requestId })
        load()
      }
      const load = () => {
        send(transport, NS_MEDIA, {
          type: 'LOAD',
          requestId: ++requestId,
          autoplay: true,
          // Le direct d'une caméra est en HLS (segments MP4) : le lecteur reste en mémoire tampon sans fin sur un MP4 fragmenté continu.
          media: { contentId: url, contentType: media.contentType, streamType: media.streamType, metadata: { metadataType: 0, title } },
        })
      }

      const onMedia = (reply: Reply) => {
        if (reply.type === 'LOAD_FAILED' || reply.type === 'LOAD_CANCELLED' || reply.type === 'INVALID_REQUEST') return fail('load failed')
        if (reply.type !== 'MEDIA_STATUS') return
        const media = (reply.status as MediaStatus[] | undefined)?.[0]
        if (!media) return
        // Au repos avec une raison : fini, arrêté ou en erreur. Sans raison : le chargement commence.
        if (media.playerState === 'IDLE') {
          // Un son en boucle recommence quand il finit ; tout autre arrêt (ordre vocal, autre application) le termine.
          if (media.idleReason === 'FINISHED' && loop) load()
          else if (media.idleReason) fail('playback ended')
          return
        }
        if (playing) return
        playing = true
        clearTimeout(deadline)
        resolve({ stop })
      }

      const onMessage = (message: CastMessage) => {
        const reply = parse(message.payload)
        if (message.namespace === NS_HEARTBEAT) {
          if (reply.type === 'PING') send(message.source, NS_HEARTBEAT, { type: 'PONG' })
        } else if (message.namespace === NS_CONNECTION) {
          if (reply.type === 'CLOSE') {
            app = null
            fail('connection closed')
          }
        } else if (message.namespace === NS_RECEIVER) onReceiver(reply)
        else if (message.namespace === NS_MEDIA) onMedia(reply)
      }

      const deadline = setTimeout(() => fail('timeout'), timeoutMs)
      const beat = setInterval(() => {
        silent += 1
        if (silent > SILENT_BEATS) return fail('connection lost')
        send(PLATFORM, NS_HEARTBEAT, { type: 'PING' })
      }, heartbeatMs)
      deadline.unref()
      beat.unref()

      const socket = connect(host, port, () => {
        send(PLATFORM, NS_CONNECTION, { type: 'CONNECT' })
        if (asking) send(PLATFORM, NS_RECEIVER, { type: 'GET_STATUS', requestId: ++requestId })
        else launch()
      })
      socket.on('error', () => fail('connection error'))
      socket.on('end', () => fail('connection closed'))
      socket.on('close', () => fail('connection closed'))
      socket.on('data', (chunk: Buffer) => {
        silent = 0
        buffer = Buffer.concat([buffer, chunk])
        while (!over && buffer.length >= 4) {
          const size = buffer.readUInt32BE(0)
          if (size > MAX_FRAME) return fail('bad message')
          if (buffer.length < 4 + size) return
          const body = buffer.subarray(4, 4 + size)
          buffer = buffer.subarray(4 + size)
          let message: CastMessage
          try {
            message = decodeMessage(body)
          } catch {
            return fail('bad message')
          }
          onMessage(message)
        }
      })
    }),
})
