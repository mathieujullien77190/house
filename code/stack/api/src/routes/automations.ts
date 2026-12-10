// automations : ce que l'onglet Automatisations de la WebApp allume ou coupe, en plus des réglages qui existaient déjà (chauffage : PUT /plug/heating ;
// volets : PUT /shutters/<id>/auto ; règles du pont Hue : PUT /hue/automations/<id>).
// GET / PUT /ac/schedule {"enabled"} : les clims programmées (`services/acScheduleService.ts`) ; 503 sans clims.
// GET / PUT /ac/outdoor-rule {"enabled"} : la clim du salon selon le dehors (`services/acOutdoorService.ts`) ; GET ajoute le palier et `outsideTemp` ; 503 sans clim « salon ».
// GET / PUT /ai/automations {"recaps"?, "alerts"?, "emptyClips"?, "scan"?} : le scan des clips, les récaps, les alertes et la suppression des clips vides de Claude (`lib/claudeAutomations.ts`) ; GET aussi avec la clé de Claude.
import express, { Router } from 'express'
import type { ClaudeAutomations, ClaudeAutomationsStore } from '../lib/claudeAutomations.ts'
import type { AcOutdoorService } from '../services/acOutdoorService.ts'
import type { AcScheduleService } from '../services/acScheduleService.ts'

export const automationsRouter = (schedule: AcScheduleService | null, claude: ClaudeAutomationsStore | null, outdoor: AcOutdoorService | null = null): Router => {
  const router = Router()
  router.get('/ac/outdoor-rule', async (_req, res) => {
    if (!outdoor) return void res.status(503).json({ error: 'ac not configured' })
    res.json(await outdoor.status())
  })
  router.put('/ac/outdoor-rule', express.json({ limit: '1kb' }), (req, res, next) => {
    if (!outdoor) return void res.status(503).json({ error: 'ac not configured' })
    const enabled = (req.body as { enabled?: unknown } | undefined)?.enabled
    if (typeof enabled !== 'boolean') return void res.status(400).json({ error: 'body must be {"enabled": bool}' })
    try {
      res.json(outdoor.setEnabled(enabled))
    } catch (error) {
      next(error)
    }
  })
  router.get('/ac/schedule', (_req, res) => {
    if (!schedule) return void res.status(503).json({ error: 'ac not configured' })
    res.json(schedule.get())
  })
  router.put('/ac/schedule', express.json({ limit: '1kb' }), (req, res, next) => {
    if (!schedule) return void res.status(503).json({ error: 'ac not configured' })
    const enabled = (req.body as { enabled?: unknown } | undefined)?.enabled
    if (typeof enabled !== 'boolean') return void res.status(400).json({ error: 'body must be {"enabled": bool}' })
    try {
      res.json(schedule.setEnabled(enabled))
    } catch (error) {
      next(error)
    }
  })
  router.get('/ai/automations', (_req, res) => {
    if (!claude) return void res.status(503).json({ error: 'not configured' })
    res.json(claude.get())
  })
  router.put('/ai/automations', express.json({ limit: '1kb' }), (req, res, next) => {
    if (!claude) return void res.status(503).json({ error: 'not configured' })
    if (res.locals.claude) return void res.status(403).json({ error: 'not allowed for this key' })
    const body = (req.body ?? {}) as Record<string, unknown>
    const patch: Partial<ClaudeAutomations> = {}
    for (const key of ['recaps', 'alerts', 'emptyClips', 'scan'] as const) {
      const value = body[key]
      if (value !== undefined && typeof value !== 'boolean') return void res.status(400).json({ error: 'body must be {"recaps"?: bool, "alerts"?: bool, "emptyClips"?: bool, "scan"?: bool}' })
      if (typeof value === 'boolean') patch[key] = value
    }
    if (Object.keys(patch).length === 0) return void res.status(400).json({ error: 'body must be {"recaps"?: bool, "alerts"?: bool, "emptyClips"?: bool, "scan"?: bool}' })
    try {
      res.json(claude.set(patch))
    } catch (error) {
      next(error)
    }
  })
  return router
}
