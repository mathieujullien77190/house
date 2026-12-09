// Ce que sert le petit serveur HTTP (sans TLS) de la diffusion sur la télé, et rien d'autre : le HLS de la diffusion en cours, sans piste audio (`castHls.ts`).
//   /cast/<jeton>/index.m3u8          la liste des segments
//   /cast/<jeton>/segment<n>.ts       un segment
// Le Chromecast ne fait pas confiance au certificat de la maison, d'où le HTTP ; son lecteur HLS exige les en-têtes CORS.
// Seule son adresse est acceptée (celle de la connexion TCP, aucun en-tête n'est cru) : les autres sont coupées sans réponse. Pas de clé ni de cookie ici, rien n'est journalisé
// (le jeton est dans l'adresse).
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { CastService } from '../services/castService.ts'

const MEDIA_PATH = /^\/cast\/([\w-]{32})\/(index\.m3u8|segment\d{1,9}\.ts)$/
const TYPES = { m3u8: 'application/x-mpegURL', ts: 'video/mp2t' }
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Accept-Encoding, Range' }

export interface CastMediaOptions {
  /** L'adresse IPv4 du Chromecast. */
  allowedHost: string
  cast: Pick<CastService, 'open'>
}

const reply = (res: ServerResponse, status: number, headers: Record<string, string | number> = {}, body?: Buffer) => {
  res.writeHead(status, { ...CORS, 'Cache-Control': 'no-store', 'Content-Length': body?.length ?? 0, ...headers })
  res.end(body)
}

export const createCastMedia =
  ({ allowedHost, cast }: CastMediaOptions) =>
  async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (String(req.socket.remoteAddress).replace(/^::ffff:/, '') !== allowedHost) return void req.socket.destroy()
    const [, token, name] = MEDIA_PATH.exec(String(req.url)) ?? []
    const grant = token ? cast.open(token) : null
    if (!grant) return reply(res, 404)
    if (req.method === 'OPTIONS') return reply(res, 204)
    if (req.method !== 'GET' && req.method !== 'HEAD') return reply(res, 404)
    const type = { 'Content-Type': TYPES[name.slice(name.lastIndexOf('.') + 1) as keyof typeof TYPES] }
    if (req.method === 'HEAD') return reply(res, 200, type)
    const body = await grant.read(name)
    if (grant.signal.aborted || !body) return reply(res, 404)
    reply(res, 200, type, body)
  }
