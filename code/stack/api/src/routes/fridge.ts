// fridge : la mesure de la prise Tapo P110 du frigo (GET /fridge) : watts, todayWh, monthWh, on, rssi, model. Lecture seule : aucune route ne commande cette prise
// (couper le frigo gâterait les aliments). Sans prise configurée (FRIDGE_HOST, TAPO_EMAIL, TAPO_PASSWORD), 503 ; prise muette, 502.
import { Router } from 'express'
import type { TapoClient } from '../lib/tapoClient.ts'

export const fridgeRouter = (fridge: TapoClient | null): Router => {
  const router = Router()
  router.get('/fridge', async (_req, res) => {
    if (!fridge) return void res.status(503).json({ error: 'fridge plug not configured' })
    try {
      res.json(await fridge.read())
    } catch {
      res.status(502).json({ error: 'fridge plug unreachable' })
    }
  })
  return router
}
