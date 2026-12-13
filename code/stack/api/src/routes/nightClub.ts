// GET / PUT /nightclub {"enabled"} : « Night club », la lampe de dehors en rose (`services/nightClubService.ts`) ; 503 sans pont Hue.
import express, { Router } from 'express'
import type { NightClub } from '../services/nightClubService.ts'

export const nightClubRouter = (nightClub: NightClub | null): Router => {
  const router = Router()
  router.get('/nightclub', async (_req, res) => {
    if (!nightClub) return void res.status(503).json({ error: 'not configured' })
    try {
      res.json(await nightClub.get())
    } catch {
      res.status(503).json({ error: 'night club indisponible' })
    }
  })
  router.put('/nightclub', express.json({ limit: '1kb' }), async (req, res) => {
    if (!nightClub) return void res.status(503).json({ error: 'not configured' })
    const enabled = (req.body as { enabled?: unknown } | undefined)?.enabled
    if (typeof enabled !== 'boolean') return void res.status(400).json({ error: 'body must be {"enabled": bool}' })
    try {
      res.json(await nightClub.setEnabled(enabled))
    } catch {
      res.status(503).json({ error: 'night club indisponible' })
    }
  })
  return router
}
