// spotlight : le projecteur (lumière blanche) des caméras qui en ont un. GET /spotlights rend [{camera, on}] (`on` null : caméra muette) ;
// PUT /spotlights/<caméra> {"on": booléen} l'allume ou l'éteint et rend {camera, on}.
// 404 si la caméra n'a pas de projecteur configuré (CAMERA_SPOTLIGHTS), 400 si le corps est faux, 502 si la caméra ne répond pas.
// Le compte de la caméra est dans l'adresse que l'API appelle : l'erreur de la caméra n'est ni relayée ni journalisée, la réponse est un texte fixe.
import express, { Router } from 'express'
import { UnknownSpotlightCamera, type SpotlightService } from '../services/spotlightService.ts'

const BODY_ERROR = 'body must be {"on": boolean}'

export const spotlightRouter = (spotlight: SpotlightService | null): Router => {
  const router = Router()
  router.get('/spotlights', async (_req, res) => {
    res.json(spotlight ? await spotlight.list() : [])
  })
  router.put('/spotlights/:camera', express.json({ limit: '1kb' }), async (req, res) => {
    const on = (req.body as { on?: unknown } | undefined)?.on
    if (typeof on !== 'boolean') return void res.status(400).json({ error: BODY_ERROR })
    if (!spotlight) return void res.status(404).json({ error: 'no spotlight on this camera' })
    try {
      res.json(await spotlight.set(req.params.camera, on))
    } catch (error) {
      if (error instanceof UnknownSpotlightCamera) return void res.status(404).json({ error: 'no spotlight on this camera' })
      res.status(502).json({ error: 'camera unreachable' })
    }
  })
  return router
}
