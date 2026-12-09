// Ce que sert le petit serveur HTTP (sans TLS) de la diffusion sur la télé, et rien d'autre : le flux léger H.264 de la caméra du jeton, en HLS, sans piste audio.
//   /cast/<jeton>/stream.m3u8                      la liste maîtresse (son identifiant est retenu pour la diffusion)
//   /cast/<jeton>/hls/playlist.m3u8?id=…           la liste des segments
//   /cast/<jeton>/hls/init.mp4?id=…                l'en-tête MP4
//   /cast/<jeton>/hls/segment.m4s?id=…&n=…         un segment
// L'adresse demandée à go2rtc est reconstruite ici, jamais recopiée. Le Chromecast ne fait pas confiance au certificat de la maison, d'où le HTTP ; son lecteur HLS exige les en-têtes CORS.
// Seule son adresse est acceptée (celle de la connexion TCP, aucun en-tête n'est cru) : les autres sont coupées sans réponse. Pas de clé ni de cookie ici, rien n'est journalisé
// (le jeton est dans l'adresse).
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { CastService } from '../services/castService.ts'
import type { HlsPart, LiveService } from '../services/liveService.ts'

const MEDIA_PATH = /^\/cast\/([\w-]{32})\/(stream\.m3u8|hls\/playlist\.m3u8|hls\/init\.mp4|hls\/segment\.m4s)(?:\?(.*))?$/
const PART_QUERY = /^id=([A-Za-z0-9]{1,32})$/
const SEGMENT_QUERY = /^id=([A-Za-z0-9]{1,32})&n=(\d{1,12})$/
/** La ligne de la liste maîtresse de go2rtc qui nomme la liste des segments. */
const MASTER_LINE = /^hls\/playlist\.m3u8\?id=([A-Za-z0-9]{1,32})\s*$/m
const TYPES = { m3u8: 'application/x-mpegURL', mp4: 'video/mp4', m4s: 'video/iso.segment' }
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Accept-Encoding, Range' }
/** go2rtc retient une demande de segment jusqu'à ce qu'il soit prêt : au-delà, on abandonne. */
const UPSTREAM_MS = 10_000

export interface CastMediaOptions {
  /** L'adresse IPv4 du Chromecast. */
  allowedHost: string
  cast: Pick<CastService, 'open'>
  hls: LiveService['hls']
}

const reply = (res: ServerResponse, status: number, headers: Record<string, string | number> = {}, body?: Buffer) => {
  res.writeHead(status, { ...CORS, 'Cache-Control': 'no-store', 'Content-Length': body?.length ?? 0, ...headers })
  res.end(body)
}

/** Le morceau demandé : `undefined` pour la liste maîtresse, null si la demande n'est pas exactement une de celles prévues. */
const partOf = (name: string, query: string | undefined): HlsPart | undefined | null => {
  if (name === 'stream.m3u8') return query === undefined ? undefined : null
  const file = name.slice('hls/'.length) as HlsPart['file']
  const found = (file === 'segment.m4s' ? SEGMENT_QUERY : PART_QUERY).exec(query ?? '')
  return found ? { file, id: found[1], n: found[2] } : null
}

export const createCastMedia =
  ({ allowedHost, cast, hls }: CastMediaOptions) =>
  async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (String(req.socket.remoteAddress).replace(/^::ffff:/, '') !== allowedHost) return void req.socket.destroy()
    const [, token, name, query] = MEDIA_PATH.exec(String(req.url)) ?? []
    const grant = token ? cast.open(token) : null
    const part = grant ? partOf(name, query) : null
    if (!grant || part === null || (part && !grant.sessions.has(part.id))) return reply(res, 404)
    if (req.method === 'OPTIONS') return reply(res, 204)
    if (req.method !== 'GET' && req.method !== 'HEAD') return reply(res, 404)
    const type = { 'Content-Type': TYPES[name.slice(name.lastIndexOf('.') + 1) as keyof typeof TYPES] }
    if (req.method === 'HEAD') return reply(res, 200, type)
    let body: Buffer
    try {
      // La révocation du jeton et le départ de la télé coupent aussi la demande à go2rtc.
      const closed = new AbortController()
      res.on('close', () => closed.abort())
      const upstream = await hls(grant.camera, AbortSignal.any([grant.signal, closed.signal, AbortSignal.timeout(UPSTREAM_MS)]), part)
      if (upstream?.status !== 200) {
        void upstream?.body?.cancel().catch(() => undefined)
        return reply(res, 502)
      }
      body = Buffer.from(await new Response(upstream.body).arrayBuffer())
    } catch {
      return reply(res, grant.signal.aborted ? 404 : 502)
    }
    if (grant.signal.aborted) return reply(res, 404)
    if (!part) {
      const session = MASTER_LINE.exec(body.toString('utf8'))?.[1]
      if (!session) return reply(res, 502)
      grant.sessions.add(session)
    }
    reply(res, 200, type, body)
  }
