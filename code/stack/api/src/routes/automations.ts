// automations : ce que l'onglet Automatisations de la WebApp allume ou coupe, en plus des réglages qui existaient déjà (chauffage : PUT /plug/heating ;
// volets : PUT /shutters/<id>/auto ; règles du pont Hue : PUT /hue/automations/<id>).
// GET / PUT /ac/schedule {"enabled"} : les clims programmées (`services/acScheduleService.ts`) ; 503 sans clims.
// GET / PUT /ac/outdoor-rule {"enabled"} : la clim du salon selon le dehors (`services/acOutdoorService.ts`) ; GET ajoute le palier et `outsideTemp` ; 503 sans clim « salon ».
// GET / PUT /vacation {"enabled"} : le mode vacances (`services/vacationService.ts`) : coupe les alarmes de l'enceinte et les automatisations des clims, des lumières et des volets (et les rallume à la sortie), sans commander d'appareil ; PUT rend aussi `failed` (règles du pont sans réponse).
// GET / PUT /absence {"away"} : « Je pars » (éteint lumières et clims allumées, après les avoir gardées) / « Je reviens » (les remet) (`services/absenceService.ts`) ; PUT rend aussi `failed`.
// GET / PUT /intrusion {"active"} : le bouton « Intrusion » de Home (`services/intrusionService.ts`) : alarme sur l'enceinte et lampes qui clignotent (sauf la volière), remises à l'arrêt.
// GET / PUT /absence/car {"enabled"} : l'automatisation « départ et retour en voiture » (`services/carAbsenceService.ts`) : active « Je pars » quand la voiture quitte l'allée de la caméra du portail, « Je reviens » quand elle revient ; GET rend aussi `parked`.
// GET / PUT /anti-theft {"enabled"} : l'anti-voleur (`services/antiTheftService.ts`) : présence simulée par des lumières à heures de soleil.
// GET / PUT /box/guest-only {"enabled"} : « Bloquer les nouveaux appareils » (`services/wifiGuardService.ts`) ; 503 sans box.
// GET / PUT /ai/automations {"recaps"?, "alerts"?, "emptyClips"?, "scan"?} : le scan des clips, les récaps, les alertes et la suppression des clips vides de Claude (`lib/claudeAutomations.ts`) ; GET aussi avec la clé de Claude.
import express, { Router } from 'express'
import type { ClaudeAutomations, ClaudeAutomationsStore } from '../lib/claudeAutomations.ts'
import type { AcOutdoorService } from '../services/acOutdoorService.ts'
import type { AcScheduleService } from '../services/acScheduleService.ts'
import type { Intrusion } from '../services/intrusionService.ts'
import type { CarAbsence } from '../services/carAbsenceService.ts'
import type { Absence } from '../services/absenceService.ts'
import type { AntiTheft } from '../services/antiTheftService.ts'
import type { Vacation } from '../services/vacationService.ts'
import type { WifiGuard } from '../services/wifiGuardService.ts'

export const automationsRouter = (schedule: AcScheduleService | null, claude: ClaudeAutomationsStore | null, outdoor: AcOutdoorService | null = null, vacation: Vacation | null = null, antiTheft: AntiTheft | null = null, absence: Absence | null = null, carAbsence: CarAbsence | null = null, intrusion: Intrusion | null = null, wifiGuard: WifiGuard | null = null): Router => {
  const router = Router()
  router.get('/intrusion', (_req, res) => {
    if (!intrusion) return void res.status(503).json({ error: 'not configured' })
    res.json(intrusion.get())
  })
  router.get('/intrusion/alert', (_req, res) => {
    if (!intrusion) return void res.status(503).json({ error: 'not configured' })
    res.json({ since: intrusion.alert() })
  })
  router.put('/intrusion', express.json({ limit: '1kb' }), async (req, res, next) => {
    if (!intrusion) return void res.status(503).json({ error: 'not configured' })
    const active = (req.body as { active?: unknown } | undefined)?.active
    if (typeof active !== 'boolean') return void res.status(400).json({ error: 'body must be {"active": bool}' })
    try {
      res.json(active ? await intrusion.start() : await intrusion.stop())
    } catch (error) {
      next(error)
    }
  })
  router.get('/absence/car', (_req, res) => {
    if (!carAbsence) return void res.status(503).json({ error: 'not configured' })
    res.json(carAbsence.get())
  })
  router.put('/absence/car', express.json({ limit: '1kb' }), (req, res, next) => {
    if (!carAbsence) return void res.status(503).json({ error: 'not configured' })
    const enabled = (req.body as { enabled?: unknown } | undefined)?.enabled
    if (typeof enabled !== 'boolean') return void res.status(400).json({ error: 'body must be {"enabled": bool}' })
    try {
      res.json(carAbsence.setEnabled(enabled))
    } catch (error) {
      next(error)
    }
  })
  router.get('/absence', (_req, res) => {
    if (!absence) return void res.status(503).json({ error: 'not configured' })
    res.json(absence.get())
  })
  router.put('/absence', express.json({ limit: '1kb' }), async (req, res, next) => {
    if (!absence) return void res.status(503).json({ error: 'not configured' })
    const away = (req.body as { away?: unknown } | undefined)?.away
    if (typeof away !== 'boolean') return void res.status(400).json({ error: 'body must be {"away": bool}' })
    try {
      res.json(await absence.set(away))
    } catch (error) {
      next(error)
    }
  })
  router.get('/box/guest-only', (_req, res) => {
    if (!wifiGuard) return void res.status(503).json({ error: 'box not configured' })
    res.json(wifiGuard.get())
  })
  router.put('/box/guest-only', express.json({ limit: '1kb' }), (req, res, next) => {
    if (!wifiGuard) return void res.status(503).json({ error: 'box not configured' })
    const enabled = (req.body as { enabled?: unknown } | undefined)?.enabled
    if (typeof enabled !== 'boolean') return void res.status(400).json({ error: 'body must be {"enabled": bool}' })
    try {
      res.json(wifiGuard.setEnabled(enabled))
    } catch (error) {
      next(error)
    }
  })
  router.get('/anti-theft', (_req, res) => {
    if (!antiTheft) return void res.status(503).json({ error: 'not configured' })
    res.json(antiTheft.get())
  })
  router.put('/anti-theft', express.json({ limit: '1kb' }), (req, res, next) => {
    if (!antiTheft) return void res.status(503).json({ error: 'not configured' })
    const enabled = (req.body as { enabled?: unknown } | undefined)?.enabled
    if (typeof enabled !== 'boolean') return void res.status(400).json({ error: 'body must be {"enabled": bool}' })
    try {
      res.json(antiTheft.setEnabled(enabled))
    } catch (error) {
      next(error)
    }
  })
  router.get('/vacation', (_req, res) => {
    if (!vacation) return void res.status(503).json({ error: 'not configured' })
    res.json(vacation.get())
  })
  router.put('/vacation', express.json({ limit: '1kb' }), async (req, res, next) => {
    if (!vacation) return void res.status(503).json({ error: 'not configured' })
    const enabled = (req.body as { enabled?: unknown } | undefined)?.enabled
    if (typeof enabled !== 'boolean') return void res.status(400).json({ error: 'body must be {"enabled": bool}' })
    try {
      res.json(await vacation.set(enabled))
    } catch (error) {
      next(error)
    }
  })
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
