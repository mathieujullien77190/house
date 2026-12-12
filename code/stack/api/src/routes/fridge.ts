// fridge : la prise Tapo P110 du frigo. GET /fridge : watts, todayWh, monthWh, on, rssi, model. PUT /fridge {"on": bool} : allume ou éteint la prise (bouton « Frigo » du groupe Vacances de l'onglet
// Automatisations : l'utilisateur l'a voulu le 12 décembre 2026, pour couper le frigo vidé pendant les vacances). Éteinte, le frigo ne refroidit plus : le geste vient toujours d'un clic, jamais d'une automatisation.
// Sans prise configurée (FRIDGE_HOST, TAPO_EMAIL, TAPO_PASSWORD), 503 ; prise muette, 502 ; corps faux, 400.
import express, { Router } from 'express'
import type { TapoSwitchClient } from '../lib/tapoClient.ts'

export const fridgeRouter = (fridge: TapoSwitchClient | null): Router => {
  const router = Router()
  router.get('/fridge', async (_req, res) => {
    if (!fridge) return void res.status(503).json({ error: 'fridge plug not configured' })
    try {
      res.json(await fridge.read())
    } catch {
      res.status(502).json({ error: 'fridge plug unreachable' })
    }
  })
  router.put('/fridge', express.json({ limit: '1kb' }), async (req, res) => {
    if (!fridge) return void res.status(503).json({ error: 'fridge plug not configured' })
    const on = (req.body as { on?: unknown } | undefined)?.on
    if (typeof on !== 'boolean') return void res.status(400).json({ error: 'body must be {"on": bool}' })
    try {
      await fridge.set(on)
      res.json(await fridge.read())
    } catch {
      res.status(502).json({ error: 'fridge plug unreachable' })
    }
  })
  return router
}
