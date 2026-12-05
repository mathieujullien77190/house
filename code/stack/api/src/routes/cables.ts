// cables : les câbles dessinés dans la vue 3D de Home (GET /cables rend {"cables": [{"id", "points": [[x, y, z], ...]}]} ; PUT /cables avec {"cables": [...]} remplace tout : 200 câbles
// au plus, de 2 à 2000 sommets chacun, coordonnées de -100 à 100 m).
import express, { Router } from 'express'
import { parseCables, type CablesStore } from '../lib/cablesStore.ts'

export const cablesRouter = (cables: CablesStore): Router => {
  const router = Router()
  router.get('/cables', (_req, res) => {
    res.json({ cables: cables.get() })
  })
  router.put('/cables', express.json({ limit: '2mb' }), (req, res, next) => {
    const list = parseCables((req.body as { cables?: unknown } | undefined)?.cables)
    if (!list) return void res.status(400).json({ error: 'body must be {"cables": [{"id": "name", "points": [[x, y, z], ...]}]}: 200 cables at most, 2 to 2000 points each, coordinates within 100 m, distinct ids' })
    try {
      res.json({ cables: cables.set(list) })
    } catch (error) {
      next(error)
    }
  })
  return router
}
