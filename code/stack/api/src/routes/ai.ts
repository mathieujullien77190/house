// ai : le chat de Claude de la WebApp (une seule conversation, plus de « nouvelle conversation » ; les alertes des caméras s'y ajoutent, `lib/aiAlerts.ts`), une conversation avec le Claude du mini PC (`remote/ai/`, lecture seule).
// WebApp : GET /ai (la conversation, les derniers récaps de la nuit et de la journée, `routes/recaps.ts`, et ce que Claude est en train de faire), POST /ai {"text"} (une question),
// POST /ai/cancel (abandonner la question en cours).
// Service du mini PC (clé de Claude) : GET /ai/next (la question à traiter, 204 sinon), PUT /ai/<id>/start, PUT /ai/<id>/progress {"step"},
// PUT /ai/<id>/answer {"text", "session", "error"} ; 409 quand la question n'est plus à traiter (annulée) : le service arrête Claude.
import express, { Router } from 'express'
import { AI_ID, MAX_AI_QUESTION, type AiChatStore } from '../lib/aiChatStore.ts'
import type { RecapStore } from '../lib/recapStore.ts'

/** Les récaps montrés dans la conversation (les plus récents). */
export const AI_RECAPS = 30

/** Les étapes gardées pour la question en cours (en mémoire seulement : perdues au redémarrage de l'API, sans gravité). */
export const MAX_AI_STEPS = 30
export const MAX_AI_STEP = 200

interface Progress {
  id: string
  startedAt: number
  steps: string[]
}

export const aiRouter = (chat: AiChatStore | null, recaps: RecapStore | null = null, now: () => number = () => Math.floor(Date.now() / 1000)): Router => {
  const router = Router()
  let progress: Progress | null = null
  router.use('/ai', (_req, res, next) => {
    if (!chat) return void res.status(503).json({ error: 'ai chat not configured' })
    next()
  })
  const store = (): AiChatStore => chat as AiChatStore
  // La clé de Claude ne sert qu'au service du mini PC ; la WebApp n'a pas l'en-tête.
  const webOnly: express.RequestHandler = (_req, res, next) => {
    if (res.locals.claude) return void res.status(403).json({ error: 'not allowed for this key' })
    next()
  }
  const state = () => {
    const open = store().next()
    return { messages: store().messages(), seenAt: store().seenAt(), recaps: recaps?.all().slice(0, AI_RECAPS) ?? [], progress: open && progress?.id === open.id ? progress : open ? { id: open.id, startedAt: null, steps: [] } : null }
  }

  router.get('/ai', webOnly, (_req, res, next) => {
    try {
      res.json(state())
    } catch (error) {
      next(error)
    }
  })
  router.post('/ai', webOnly, express.json({ limit: '64kb' }), (req, res, next) => {
    const text = (req.body as { text?: unknown } | undefined)?.text
    if (typeof text !== 'string' || text.trim() === '' || text.length > MAX_AI_QUESTION) return void res.status(400).json({ error: `body must be {"text": "..."} (1 to ${MAX_AI_QUESTION} characters)` })
    try {
      if (!store().ask(text.trim())) return void res.status(409).json({ error: 'a question is already open' })
      res.json(state())
    } catch (error) {
      next(error)
    }
  })
  router.post('/ai/cancel', webOnly, (_req, res, next) => {
    try {
      if (!store().cancel()) return void res.status(409).json({ error: 'no open question' })
      progress = null
      res.json(state())
    } catch (error) {
      next(error)
    }
  })

  // Le chat est vu (fenêtre ouverte sur un appareil) : `seenAt` avance pour tous les appareils, la pastille des non lus aussi.
  router.put('/ai/seen', webOnly, (_req, res, next) => {
    try {
      res.json({ seenAt: store().markSeen() })
    } catch (error) {
      next(error)
    }
  })

  router.get('/ai/next', (_req, res, next) => {
    try {
      const open = store().next()
      if (!open) return void res.status(204).end()
      res.json(open)
    } catch (error) {
      next(error)
    }
  })
  router.put('/ai/:id/start', (req, res, next) => {
    const id = String(req.params.id)
    if (!AI_ID.test(id)) return void res.status(400).json({ error: 'bad id' })
    try {
      if (!store().start(id)) return void res.status(409).json({ error: 'question not open' })
      progress = { id, startedAt: now(), steps: [] }
      res.json({ id, status: 'working' })
    } catch (error) {
      next(error)
    }
  })
  router.put('/ai/:id/progress', express.json({ limit: '4kb' }), (req, res) => {
    const id = String(req.params.id)
    const step = (req.body as { step?: unknown } | undefined)?.step
    if (!AI_ID.test(id) || typeof step !== 'string') return void res.status(400).json({ error: 'body must be {"step": "..."}' })
    if (store().next()?.id !== id) return void res.status(409).json({ error: 'question not open' })
    if (progress?.id !== id) progress = { id, startedAt: now(), steps: [] }
    progress.steps = [...progress.steps, step.slice(0, MAX_AI_STEP)].slice(-MAX_AI_STEPS)
    res.json({ id, steps: progress.steps.length })
  })
  router.put('/ai/:id/answer', express.json({ limit: '512kb' }), (req, res, next) => {
    const id = String(req.params.id)
    const { text, session, error } = (req.body ?? {}) as { text?: unknown; session?: unknown; error?: unknown }
    if (!AI_ID.test(id) || typeof text !== 'string' || (session !== undefined && session !== null && typeof session !== 'string')) {
      return void res.status(400).json({ error: 'body must be {"text": "...", "session": "..." | null, "error": bool}' })
    }
    try {
      if (!store().answer(id, text, typeof session === 'string' ? session : null, error === true)) return void res.status(409).json({ error: 'question not open' })
      if (progress?.id === id) progress = null
      res.json({ id, status: error === true ? 'error' : 'done' })
    } catch (failure) {
      next(failure)
    }
  })
  return router
}
