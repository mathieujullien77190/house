// cast : le direct d'une caméra sur la télé (Chromecast). GET /cast rend {camera} (celle diffusée, ou null), POST /cast/<caméra> la diffuse (à la place d'une autre),
// DELETE /cast arrête. Ni pause ni volume. 503 sans CAST_HOST et CAST_MEDIA_HOST, 404 pour une caméra sans flux, 502 si la télé ne répond pas ou refuse la vidéo (texte fixe).
// La vidéo elle-même n'est pas servie ici mais par un serveur à part (`lib/castMedia.ts`).
import { Router } from 'express'
import { UnknownCastCamera, type CastService } from '../services/castService.ts'

const NOT_CONFIGURED = { error: 'cast not configured' }

export const castRouter = (cast: CastService | null): Router => {
  const router = Router()
  router.get('/cast', (_req, res) => {
    if (!cast) return void res.status(503).json(NOT_CONFIGURED)
    res.json(cast.status())
  })
  router.post('/cast/:camera', async (req, res) => {
    if (!cast) return void res.status(503).json(NOT_CONFIGURED)
    try {
      res.json(await cast.start(req.params.camera))
    } catch (error) {
      if (error instanceof UnknownCastCamera) return void res.status(404).json({ error: 'unknown camera' })
      res.status(502).json({ error: 'tv unreachable' })
    }
  })
  router.delete('/cast', async (_req, res) => {
    if (!cast) return void res.status(503).json(NOT_CONFIGURED)
    res.json(await cast.stop())
  })
  return router
}
