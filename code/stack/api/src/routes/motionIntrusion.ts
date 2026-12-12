// GET / PUT /intrusion/detection {"enabled", "siren"?} : l'interrupteur de la détection d'intrusion (`services/motionIntrusionService.ts`) : un mouvement de la caméra du salon lance l'intrusion.
import express, { Router } from 'express'
import type { MotionIntrusion } from '../services/motionIntrusionService.ts'

export const motionIntrusionRouter = (motionIntrusion: MotionIntrusion | null): Router => {
  const router = Router()
  router.get('/intrusion/detection', (_req, res) => {
    if (!motionIntrusion) return void res.status(503).json({ error: 'not configured' })
    res.json(motionIntrusion.get())
  })
  router.put('/intrusion/detection', express.json({ limit: '1kb' }), (req, res, next) => {
    if (!motionIntrusion) return void res.status(503).json({ error: 'not configured' })
    const { enabled, siren } = (req.body ?? {}) as { enabled?: unknown; siren?: unknown }
    if (typeof enabled !== 'boolean') return void res.status(400).json({ error: 'body must be {"enabled": bool}' })
    if (siren !== undefined && typeof siren !== 'boolean') return void res.status(400).json({ error: 'siren must be a boolean' })
    try {
      res.json(motionIntrusion.setEnabled(enabled, siren))
    } catch (error) {
      next(error)
    }
  })
  return router
}
