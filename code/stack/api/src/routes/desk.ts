// desk : la mesure de la prise Tapo P110 du bureau (GET /desk) : watts, todayWh, monthWh, on, rssi, model. Elle alimente le PC fixe, les deux écrans et deux ESP32.
// Lecture seule : aucune route ne commande cette prise. Sans prise configurée (DESK_HOST, TAPO_EMAIL, TAPO_PASSWORD), 503 ; prise muette, 502.
import { Router } from 'express'
import type { TapoClient } from '../lib/tapoClient.ts'

export const deskRouter = (desk: TapoClient | null): Router => {
  const router = Router()
  router.get('/desk', async (_req, res) => {
    if (!desk) return void res.status(503).json({ error: 'desk plug not configured' })
    try {
      res.json(await desk.read())
    } catch {
      res.status(502).json({ error: 'desk plug unreachable' })
    }
  })
  return router
}
