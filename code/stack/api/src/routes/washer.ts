// washer : la mesure de la prise Tapo P110 de la machine à laver (GET /washer) : watts, todayWh, monthWh, on, rssi, model. Elle alimente la machine à laver.
// Lecture seule : aucune route ne commande cette prise. Sans prise configurée (WASHER_HOST, TAPO_EMAIL, TAPO_PASSWORD), 503 ; prise muette, 502.
import { Router } from 'express'
import type { TapoClient } from '../lib/tapoClient.ts'

export const washerRouter = (washer: TapoClient | null): Router => {
  const router = Router()
  router.get('/washer', async (_req, res) => {
    if (!washer) return void res.status(503).json({ error: 'washer plug not configured' })
    try {
      res.json(await washer.read())
    } catch {
      res.status(502).json({ error: 'washer plug unreachable' })
    }
  })
  return router
}
