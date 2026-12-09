// La diffusion du direct d'une caméra sur le Chromecast : une seule à la fois. Chaque diffusion a son jeton, impossible à deviner, lié à une caméra, que seul le serveur de la
// vidéo accepte (`lib/castMedia.ts`) ; il est révoqué à l'arrêt, quand la télé passe à autre chose, et au plus tard après `MAX_CAST_MS`.
// Ni le jeton ni l'adresse de la vidéo ne sont journalisés ni rendus par l'API.
import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { CastClient, CastSession } from '../lib/castClient.ts'
import { PLAYLIST, type CastRecording } from '../lib/castHls.ts'
import type { LiveViewers } from './liveViewersService.ts'

/** La durée la plus longue d'une diffusion : ensuite elle s'arrête seule. */
export const MAX_CAST_MS = 60 * 60 * 1000
/** 24 octets, soit 32 caractères en base64url. */
const TOKEN_BYTES = 24

export class UnknownCastCamera extends Error {}

export interface CastGrant {
  camera: string
  /** Abandonné quand le jeton est révoqué : la vidéo en cours doit être coupée. */
  signal: AbortSignal
  read: CastRecording['read']
}

export interface CastService {
  status: () => { camera: string | null }
  start: (camera: string) => Promise<{ camera: string | null }>
  stop: () => Promise<{ camera: string | null }>
  open: (token: string) => CastGrant | null
}

export interface CastServiceOptions {
  client: CastClient
  /** Fabrique la vidéo d'une caméra tant que la diffusion dure. */
  record: (camera: string) => CastRecording
  /** La caméra a-t-elle un flux ? */
  hasCamera: (camera: string) => boolean
  /** Le début de l'adresse de la vidéo, vu de la télé : `http://192.168.1.139:8083`. */
  mediaUrl: string
  maxMs?: number
  /** La télé compte comme un spectateur tant que la diffusion dure (le zoom optique ne revient pas à ×1). */
  viewers?: Pick<LiveViewers, 'open'>
}

interface Cast {
  camera: string
  token: Buffer
  revoked: AbortController
  session: CastSession | null
  recording: CastRecording
  /** Retire la télé des spectateurs. */
  left: (() => void) | undefined
  timer: ReturnType<typeof setTimeout>
}

export const createCastService = ({ client, record, hasCamera, mediaUrl, maxMs = MAX_CAST_MS, viewers }: CastServiceOptions): CastService => {
  let current: Cast | null = null
  // Un ordre à la fois : un arrêt demandé pendant un lancement attend sa fin.
  let queue: Promise<unknown> = Promise.resolve()
  const queued = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work)
    queue = next.catch(() => undefined)
    return next
  }

  const revoke = (cast: Cast) => {
    clearTimeout(cast.timer)
    cast.revoked.abort()
    cast.left?.()
    cast.recording.stop()
    if (current === cast) current = null
  }
  const end = (cast: Cast) => {
    revoke(cast)
    cast.session?.stop()
  }
  const status = () => ({ camera: current?.camera ?? null })

  return {
    status,
    start: (camera) =>
      queued(async () => {
        if (!hasCamera(camera)) throw new UnknownCastCamera(camera)
        if (current) end(current)
        const token = randomBytes(TOKEN_BYTES).toString('base64url')
        const cast: Cast = { camera, token: Buffer.from(token), revoked: new AbortController(), session: null, recording: record(camera), left: viewers?.open(camera), timer: setTimeout(() => end(cast), maxMs) }
        cast.timer.unref()
        current = cast
        try {
          cast.session = await client.play(`${mediaUrl}/cast/${token}/${PLAYLIST}`, camera, () => revoke(cast))
        } catch (error) {
          revoke(cast)
          throw error
        }
        // La durée maximale a pu passer pendant le lancement.
        if (cast.revoked.signal.aborted) cast.session.stop()
        return status()
      }),
    stop: () =>
      queued(async () => {
        if (current) end(current)
        return status()
      }),
    open: (token) => {
      const given = Buffer.from(token)
      if (!current || given.length !== current.token.length || !timingSafeEqual(given, current.token)) return null
      return { camera: current.camera, signal: current.revoked.signal, read: current.recording.read }
    },
  }
}
