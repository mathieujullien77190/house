// recaps : les récaps de la nuit et de la journée écrits par le Claude du mini PC (`remote/ai/`), montrés dans la conversation de l'onglet IA (`GET /ai`).
// WebApp : GET /recaps (le plus récent d'abord), PUT /recaps/<id>/points/<point> {"rating": "interesting"|"boring"|null}.
// Service du mini PC (clé de Claude) : POST /recaps {kind, from, to, title, summary, points: ["…"], focus?}, GET /recaps/feedback (les points notés
// et la mémoire `focus` : ce que Claude a appris de ce qui compte, qu'il réécrit à chaque récap).
import express, { Router } from 'express'
import { isRecapKind, isRecapRating, MAX_RECAP_POINTS, RECAP_ID, type RecapStore } from '../lib/recapStore.ts'

export const recapsRouter = (recaps: RecapStore | null): Router => {
  const router = Router()
  router.use('/recaps', (_req, res, next) => {
    if (!recaps) return void res.status(503).json({ error: 'recaps not configured' })
    next()
  })
  const store = (): RecapStore => recaps as RecapStore
  const webOnly: express.RequestHandler = (_req, res, next) => {
    if (res.locals.claude) return void res.status(403).json({ error: 'not allowed for this key' })
    next()
  }

  router.get('/recaps', webOnly, (_req, res) => {
    res.json({ recaps: store().all() })
  })
  router.get('/recaps/feedback', (_req, res) => {
    res.json({ points: store().feedback(), focus: store().focus() })
  })
  router.post('/recaps', express.json({ limit: '256kb' }), (req, res, next) => {
    const { kind, from, to, title, summary, points, focus } = (req.body ?? {}) as Record<string, unknown>
    const valid =
      isRecapKind(kind) &&
      typeof from === 'number' &&
      typeof to === 'number' &&
      from < to &&
      typeof title === 'string' &&
      typeof summary === 'string' &&
      Array.isArray(points) &&
      points.length <= MAX_RECAP_POINTS &&
      points.every((point) => typeof point === 'string' || (typeof point === 'object' && point !== null && typeof (point as { text?: unknown }).text === 'string')) &&
      (focus === undefined || typeof focus === 'string')
    if (!valid) return void res.status(400).json({ error: `body must be {"kind": "night"|"day", "from", "to", "title", "summary", "points": ["…"]} (${MAX_RECAP_POINTS} points at most)` })
    try {
      res.json(store().add({ kind, from, to, title, summary, points: points as (string | { text: string; more?: boolean })[], focus: focus as string | undefined }))
    } catch (error) {
      next(error)
    }
  })
  router.put('/recaps/:id/points/:point', webOnly, express.json({ limit: '1kb' }), (req, res, next) => {
    const id = String(req.params.id)
    const point = String(req.params.point)
    const rating = (req.body as { rating?: unknown } | undefined)?.rating
    if (!RECAP_ID.test(id) || !RECAP_ID.test(point) || (rating !== null && !isRecapRating(rating))) {
      return void res.status(400).json({ error: 'body must be {"rating": "interesting"|"boring"|null}' })
    }
    try {
      if (!store().rate(id, point, rating)) return void res.status(404).json({ error: 'unknown point' })
      res.json({ id, point, rating })
    } catch (error) {
      next(error)
    }
  })
  return router
}
