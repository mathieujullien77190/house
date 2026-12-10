// Ce que sert le petit serveur HTTP (sans TLS) de la diffusion sur la télé et des alarmes de l'enceinte, et rien d'autre :
//   /cast/<jeton>/index.m3u8          la liste des segments du HLS de la diffusion en cours, sans piste audio (`castHls.ts`) : à la télé seulement
//   /cast/<jeton>/segment<n>.ts       un segment : à la télé seulement
//   /alarm/<n>.wav                    un son d'alarme (`alarmSounds.ts`, sans secret) : à l'enceinte seulement
// Le Chromecast et l'enceinte ne font pas confiance au certificat de la maison, d'où le HTTP ; le lecteur HLS exige les en-têtes CORS.
// Seules leurs adresses sont acceptées (celle de la connexion TCP, aucun en-tête n'est cru) : les autres sont coupées sans réponse. Pas de clé ni de cookie ici, rien n'est journalisé
// (le jeton est dans l'adresse).
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { CastService } from '../services/castService.ts'

const MEDIA_PATH = /^\/cast\/([\w-]{32})\/(index\.m3u8|segment\d{1,9}\.ts)$/
const ALARM_PATH = /^\/alarm\/(\d{1,2})\.wav$/
const TYPES = { m3u8: 'application/x-mpegURL', ts: 'video/mp2t' }
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Accept-Encoding, Range' }

export interface CastMediaOptions {
  /** L'adresse IPv4 du Chromecast de la télé ; null sans télé. */
  allowedHost: string | null
  /** La diffusion de la télé ; null sans télé (seule l'enceinte est servie). */
  cast: Pick<CastService, 'open'> | null
  /** L'enceinte : son adresse IPv4 et les sons qu'elle peut demander. */
  alarm?: { host: string; sound: (id: number) => Buffer | null }
}

const reply = (res: ServerResponse, status: number, headers: Record<string, string | number> = {}, body?: Buffer) => {
  res.writeHead(status, { ...CORS, 'Cache-Control': 'no-store', 'Content-Length': body?.length ?? 0, ...headers })
  res.end(body)
}

export const createCastMedia =
  ({ allowedHost, cast, alarm }: CastMediaOptions) =>
  async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const remote = String(req.socket.remoteAddress).replace(/^::ffff:/, '')
    if (alarm && remote === alarm.host) {
      const id = ALARM_PATH.exec(String(req.url))?.[1]
      const wav = id ? alarm.sound(Number(id)) : null
      if (!wav || (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS')) return reply(res, 404)
      if (req.method === 'OPTIONS') return reply(res, 204)
      const type = { 'Content-Type': 'audio/wav', 'Content-Length': wav.length }
      return req.method === 'HEAD' ? reply(res, 200, type) : reply(res, 200, type, wav)
    }
    if (remote !== allowedHost) return void req.socket.destroy()
    const [, token, name] = MEDIA_PATH.exec(String(req.url)) ?? []
    const grant = token && cast ? cast.open(token) : null
    if (!grant) return reply(res, 404)
    if (req.method === 'OPTIONS') return reply(res, 204)
    if (req.method !== 'GET' && req.method !== 'HEAD') return reply(res, 404)
    const type = { 'Content-Type': TYPES[name.slice(name.lastIndexOf('.') + 1) as keyof typeof TYPES] }
    if (req.method === 'HEAD') return reply(res, 200, type)
    const body = await grant.read(name)
    if (grant.signal.aborted || !body) return reply(res, 404)
    reply(res, 200, type, body)
  }
