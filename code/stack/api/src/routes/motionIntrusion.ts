// GET / PUT /intrusion/detection {"enabled"} : l'interrupteur de la détection d'intrusion (`services/motionIntrusionService.ts`) : un mouvement de la caméra du salon lance l'intrusion.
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
    const enabled = (req.body as { enabled?: unknown } | undefined)?.enabled
    if (typeof enabled !== 'boolean') return void res.status(400).json({ error: 'body must be {"enabled": bool}' })
    try {
      res.json(motionIntrusion.setEnabled(enabled))
    } catch (error) {
      next(error)
    }
  })
  return router
}
