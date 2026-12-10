// alarms : les alarmes de l'enceinte Google Home (`services/alarmService.ts`).
// GET /alarms : {configured, slots, sounds, ringing} (`slots` : « HH:MM » toutes les 30 min → son 1 à 4 ; un créneau absent est coupé).
// PUT /alarms {"slots": {"08:00": 2, "08:30": null}} : change ces créneaux (un son l'active ou le change, null le coupe) ; 400 pour un créneau ou un son inconnu.
// POST /alarms/ring {"sound": 1} : fait sonner l'enceinte tout de suite (essai) ; 503 sans ALARM_HOST, 502 si elle ne répond pas (texte fixe). DELETE /alarms/ring l'arrête.
import express, { Router } from 'express'
import { AlarmUnavailable, BadAlarmPatch, type AlarmService } from '../services/alarmService.ts'

export const alarmsRouter = (alarms: AlarmService | null): Router => {
  const router = Router()
  router.get('/alarms', (_req, res) => {
    if (!alarms) return void res.status(503).json({ error: 'alarms not available' })
    res.json(alarms.state())
  })
  router.put('/alarms', express.json({ limit: '4kb' }), (req, res, next) => {
    if (!alarms) return void res.status(503).json({ error: 'alarms not available' })
    try {
      res.json(alarms.update((req.body as { slots?: unknown } | undefined)?.slots))
    } catch (error) {
      if (error instanceof BadAlarmPatch) return void res.status(400).json({ error: 'body must be {"slots": {"HH:00" or "HH:30": 1-4 or null}}' })
      next(error)
    }
  })
  router.post('/alarms/ring', express.json({ limit: '1kb' }), async (req, res) => {
    if (!alarms) return void res.status(503).json({ error: 'alarms not available' })
    try {
      res.json(await alarms.ring((req.body as { sound?: unknown } | undefined)?.sound as number))
    } catch (error) {
      if (error instanceof BadAlarmPatch) return void res.status(400).json({ error: 'body must be {"sound": 1-4}' })
      if (error instanceof AlarmUnavailable) return void res.status(503).json({ error: 'speaker not configured' })
      res.status(502).json({ error: 'speaker unreachable' })
    }
  })
  router.delete('/alarms/ring', async (_req, res) => {
    if (!alarms) return void res.status(503).json({ error: 'alarms not available' })
    res.json(await alarms.stop())
  })
  return router
}
