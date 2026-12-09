// Ce que sert le petit serveur HTTP (sans TLS) de la diffusion sur la télé, et rien d'autre : GET ou HEAD /cast/<jeton>.mp4, le flux léger H.264 de la caméra du jeton,
// sans piste audio. Le Chromecast ne fait pas confiance au certificat de la maison, d'où le HTTP. Seule son adresse est acceptée (celle de la connexion TCP, aucun en-tête n'est cru) :
// les autres sont coupées sans réponse. Pas de clé ni de cookie ici, rien n'est journalisé (le jeton est dans l'adresse).
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import type { CastService } from '../services/castService.ts'
import type { LiveService, Upstream } from '../services/liveService.ts'
import type { LiveViewers } from '../services/liveViewersService.ts'

const MEDIA_PATH = /^\/cast\/([\w-]{32})\.mp4$/
const HEADERS = { 'Content-Type': 'video/mp4', 'Cache-Control': 'no-store' }

export interface CastMediaOptions {
  /** L'adresse IPv4 du Chromecast. */
  allowedHost: string
  cast: Pick<CastService, 'open'>
  video: LiveService['video']
  /** La télé compte comme un spectateur (le zoom optique ne revient pas à ×1 pendant la diffusion). */
  viewers?: Pick<LiveViewers, 'open'>
}

const refuse = (res: ServerResponse, status: number) => {
  res.writeHead(status, { 'Content-Length': '0' })
  res.end()
}

export const createCastMedia =
  ({ allowedHost, cast, video, viewers }: CastMediaOptions) =>
  async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (String(req.socket.remoteAddress).replace(/^::ffff:/, '') !== allowedHost) return void req.socket.destroy()
    const token = MEDIA_PATH.exec(String(req.url))?.[1]
    const grant = token && (req.method === 'GET' || req.method === 'HEAD') ? cast.open(token) : null
    if (!grant) return refuse(res, 404)
    if (req.method === 'HEAD') {
      res.writeHead(200, HEADERS)
      return void res.end()
    }
    const closed = new AbortController()
    const revoked = () => res.destroy()
    grant.signal.addEventListener('abort', revoked)
    res.on('close', () => {
      grant.signal.removeEventListener('abort', revoked)
      closed.abort()
    })
    let upstream: Upstream | null
    try {
      upstream = await video(grant.camera, closed.signal)
    } catch {
      upstream = null
    }
    if (!upstream || upstream.status !== 200 || !upstream.body) {
      void upstream?.body?.cancel().catch(() => undefined)
      return refuse(res, 502)
    }
    res.writeHead(200, HEADERS)
    if (viewers) res.on('close', viewers.open(grant.camera))
    Readable.fromWeb(upstream.body)
      .on('error', () => res.end())
      .pipe(res)
  }
