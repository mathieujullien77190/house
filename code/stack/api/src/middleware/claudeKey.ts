// La clé du Claude du mini PC (CLAUDE_KEY, en-tête X-Claude-Key, comparée en temps constant) : elle ne vaut que pour lister les
// événements, lire un clip, marquer un clip repéré (ou vide) et regardé, proposer le nom d'un clip sauvegardé (`remote/scan/`). Toute autre route avec cette clé : 403. Sans en-tête, la
// demande passe à la clé de la WebApp (`requireKey`). Sans CLAUDE_KEY (ou trop courte), l'en-tête est ignoré.
import { timingSafeEqual } from 'node:crypto'
import type { RequestHandler } from 'express'

export const CLAUDE_KEY_HEADER = 'x-claude-key'
export const MIN_CLAUDE_KEY_LENGTH = 16

/** Ce que la clé de Claude peut faire : méthode et chemin complet. */
const ALLOWED: [string, RegExp][] = [
  ['GET', /^\/events$/],
  ['GET', /^\/clips\/[\w.-]+$/],
  ['GET', /^\/clips\/[\w.-]+\/h264$/],
  ['PUT', /^\/clips\/[\w.-]+\/claude$/],
  // Le clip a été regardé (quoi que le scan y ait vu) : la WebApp le montre.
  ['PUT', /^\/clips\/[\w.-]+\/checked$/],
  // Le nom d'un clip sauvegardé, proposé seulement s'il n'en a pas (la route refuse d'écraser celui de l'utilisateur).
  ['PUT', /^\/clips\/[\w.-]+\/name$/],
  // Le service de l'onglet IA (`remote/ai/`) : prendre la question, dire où il en est, rendre la réponse.
  ['GET', /^\/ai\/next$/],
  ['PUT', /^\/ai\/[\w-]+\/(start|progress|answer)$/],
  // Les récaps de la nuit et de la journée (`house-recap.timer`) : en écrire un, lire les points notés par l'utilisateur.
  ['POST', /^\/recaps$/],
  ['GET', /^\/recaps\/feedback$/],
  // L'interrupteur des récaps (onglet Automatisations), lu avant chaque récap.
  ['GET', /^\/ai\/automations$/],
]

export const isClaudeAllowed = (method: string, path: string): boolean => ALLOWED.some(([verb, pattern]) => verb === method && pattern.test(path))

/** `requireKey` : la garde de la WebApp, appelée quand l'en-tête de Claude n'est pas là (ou quand CLAUDE_KEY n'est pas configurée). */
export const createClaudeKey = (claudeKey: string, requireKey: RequestHandler): RequestHandler => {
  const expected = Buffer.from(claudeKey)
  const enabled = claudeKey.length >= MIN_CLAUDE_KEY_LENGTH
  return (req, res, next) => {
    const header = req.header(CLAUDE_KEY_HEADER)
    if (!enabled || header === undefined) return requireKey(req, res, next)
    const given = Buffer.from(header)
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return void res.status(401).json({ error: 'invalid key' })
    if (!isClaudeAllowed(req.method, req.originalUrl.split('?')[0])) return void res.status(403).json({ error: 'not allowed for this key' })
    res.locals.claude = true
    next()
  }
}
