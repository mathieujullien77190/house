// rack : la mesure de la prise Tapo P110 de la baie réseau (GET /rack) : watts, todayWh, monthWh, on, rssi, model. Lecture seule : aucune route ne commande
// cette prise (elle alimente le mini PC, les switchs, la box et le pont Hue). Sans prise configurée (TAPO_HOST, TAPO_EMAIL, TAPO_PASSWORD), 503 ; prise muette, 502.
import { Router } from 'express'
import type { TapoClient } from '../lib/tapoClient.ts'

export const rackRouter = (rack: TapoClient | null): Router => {
  const router = Router()
  router.get('/rack', async (_req, res) => {
    if (!rack) return void res.status(503).json({ error: 'rack plug not configured' })
    try {
      res.json(await rack.read())
    } catch {
      res.status(502).json({ error: 'rack plug unreachable' })
    }
  })
  return router
}
