// stream (le direct MJPEG), frame (l'image à l'instant) et audio (le son, à la demande) d'une caméra, relayés depuis go2rtc.
// La réponse de go2rtc est recopiée telle quelle ; fermer l'onglet coupe la demande vers go2rtc.
import { Readable } from 'node:stream'
import { Router, type Request, type Response } from 'express'
import type { LiveService, Upstream } from '../services/liveService.ts'
import type { LiveViewers } from '../services/liveViewersService.ts'

const CAMERA = /^[\w-]+$/

/**
 * `lan` : la caméra est imposée (la page du réseau ne sert que ses deux caméras) et la qualité aussi : léger, sauf `hd` que la route de la page demande pour la vue agrandie.
 * `viewers` : le direct compte comme regardé de son ouverture (réponse 200 de go2rtc) à sa fermeture (seulement pour les flux, pas l'image fixe ni le son).
 */
export const relay = async (
  req: Request,
  res: Response,
  open: (camera: string, signal: AbortSignal, hd: boolean, mobile: boolean) => Promise<Upstream | null>,
  lan?: { camera: string; hd?: boolean },
  viewers?: Pick<LiveViewers, 'open'>,
) => {
  const camera = lan?.camera ?? String(req.query.camera ?? '')
  if (!CAMERA.test(camera)) {
    res.status(400).json({ error: 'camera is required' })
    return
  }
  const controller = new AbortController()
  res.on('close', () => controller.abort())
  let upstream: Upstream | null
  try {
    upstream = await open(camera, controller.signal, lan ? lan.hd === true : req.query.quality === 'hd', req.query.screen === 'mobile')
  } catch {
    if (!res.headersSent) res.status(502).json({ error: 'go2rtc unreachable' })
    return
  }
  if (!upstream) {
    res.status(404).json({ error: 'unknown camera' })
    return
  }
  if (upstream.status !== 200 || !upstream.body) {
    // Le corps qu'on ne lit pas est libéré (sinon la connexion vers go2rtc reste ouverte).
    void upstream.body?.cancel().catch(() => undefined)
    res.status(502).json({ error: `go2rtc answered ${upstream.status}` })
    return
  }
  res.status(200)
  res.setHeader('Content-Type', upstream.contentType)
  res.setHeader('Cache-Control', 'no-store')
  if (viewers) res.on('close', viewers.open(camera))
  Readable.fromWeb(upstream.body).on('error', () => res.end()).pipe(res)
}

export const liveRouter = (live: LiveService, viewers?: LiveViewers): Router => {
  const router = Router()
  router.get('/stream', (req, res) => relay(req, res, live.stream, undefined, viewers))
  router.get('/frame', (req, res) => relay(req, res, live.frame))
  router.get('/audio', (req, res) => relay(req, res, live.audio))
  return router
}
