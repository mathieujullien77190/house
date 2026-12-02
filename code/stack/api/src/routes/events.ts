// events (le dernier de chaque caméra avec ?last=1 ; avec ?camera=, ?from= et ?to= (secondes) les événements qui touchent
// cette fenêtre, au plus 1000 (?limit= pour moins) ; sinon les 200 derniers) et clips/:id (la vidéo d'un événement).
import express, { Router, type RequestHandler } from 'express'
import type { BackupFiles } from '../lib/backupFiles.ts'
import { MAX_NAME_LENGTH } from '../lib/clipNamesStore.ts'
import { MAX_NOTE_LENGTH } from '../lib/clipNotesStore.ts'
import { isClaudeKind, MAX_CLAUDE_MODEL, MAX_CLAUDE_NOTE, type ClaudeKind } from '../lib/claudeClipsStore.ts'
import { isScanResult, type ScanReport } from '../lib/claudeScanLog.ts'
import type { EventsService } from '../services/eventsService.ts'

const EVENT_ID = /^[\w.-]+$/
const CAMERA = /^[\w-]+$/

/** Le résultat que le scan joint à `checked` : undefined sans corps (ancien scan), null s'il est invalide. */
const reportOf = (body: unknown): ScanReport | undefined | null => {
  const { result, kind, note, model } = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>
  if (result === undefined) return undefined
  const okNote = note === undefined || (typeof note === 'string' && note.length <= MAX_CLAUDE_NOTE * 2)
  const okModel = model === undefined || (typeof model === 'string' && model.length <= MAX_CLAUDE_MODEL)
  const okKind = kind === undefined || kind === null || isClaudeKind(kind)
  if (!isScanResult(result) || !okNote || !okModel || !okKind) return null
  return { result, kind: kind ?? null, note: note ?? '', model: model ?? '' } as ScanReport
}

/** Un nombre de la requête, ou undefined s'il manque ; null s'il est invalide. */
const numberOf = (value: unknown): number | undefined | null => {
  if (value === undefined) return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * `onSpotted` : appelé après chaque clip repéré par Claude (les alertes du chat IA, `lib/aiAlerts.ts`). `emptyClips` : l'interrupteur « Supprimer les clips vides »
 * (`claude-automations`) ; coupé, un clip que le scan dit vide n'est pas rangé (rien ne sera supprimé).
 */
export const eventsRouter = (events: EventsService, files: BackupFiles, onSpotted?: (id: string, kind: ClaudeKind, note: string) => void, emptyClips: () => boolean = () => true): Router => {
  const router = Router()
  router.get('/events', (req, res) => {
    const from = numberOf(req.query.from)
    const to = numberOf(req.query.to)
    const limit = numberOf(req.query.limit)
    const camera = req.query.camera === undefined ? undefined : String(req.query.camera)
    if (from === null || to === null || limit === null || (camera !== undefined && !CAMERA.test(camera))) {
      res.status(400).json({ error: 'bad query' })
      return
    }
    // LIMIT de SQLite veut un entier : « 1.5 » devient 1.
    res.json(events.list({ lastOnly: req.query.last === '1', savedOnly: req.query.saved === '1', camera, from, to, limit: limit === undefined ? undefined : Math.floor(limit) }))
  })
  // L'original (H.265, 4K) et, à côté, la copie légère (H.264, 720p) que tous les navigateurs lisent.
  const sendClip = (h264: boolean): RequestHandler => (req, res) => {
    const id = String(req.params.id)
    const path = EVENT_ID.test(id) ? events.clipPath(id, h264) : null
    if (!path) {
      res.status(404).json({ error: 'clip not found' })
      return
    }
    files.send(res, path, 'video/mp4')
  }
  // Sauvegarder un clip : { saved: true|false }. Un clip sauvegardé n'est jamais effacé par le ménage de House Sync.
  router.put('/clips/:id/saved', express.json({ limit: '1kb' }), (req, res, next) => {
    const id = String(req.params.id)
    const saved = (req.body as { saved?: unknown } | undefined)?.saved
    if (!EVENT_ID.test(id) || typeof saved !== 'boolean') return void res.status(400).json({ error: 'body must be {"saved": true|false}' })
    try {
      if (!events.setSaved(id, saved)) return void res.status(404).json({ error: 'clip not found' })
      res.json({ id, saved })
    } catch (error) {
      next(error)
    }
  })
  // La note d'un clip : { note: "renard" } (au plus 200 caractères ; vide : supprimée).
  router.put('/clips/:id/note', express.json({ limit: '2kb' }), (req, res, next) => {
    const id = String(req.params.id)
    const note = (req.body as { note?: unknown } | undefined)?.note
    if (!EVENT_ID.test(id) || typeof note !== 'string' || note.length > MAX_NOTE_LENGTH * 2) return void res.status(400).json({ error: 'body must be {"note": "text"}' })
    try {
      if (!events.setNote(id, note)) return void res.status(404).json({ error: 'clip not found' })
      res.json({ id, note: note.trim().slice(0, MAX_NOTE_LENGTH) })
    } catch (error) {
      next(error)
    }
  })
  // Le nom d'un clip sauvegardé : { name: "chat noir et blanc" } (60 caractères au plus ; vide ou null : retiré). L'utilisateur le change quand il veut. Claude (sa clé) le propose : posé si le clip n'a pas de nom ou si le nom est le sien,
  // jamais par-dessus celui de l'utilisateur (`stored: false`) ; un nom vide est refusé.
  router.put('/clips/:id/name', express.json({ limit: '2kb' }), (req, res, next) => {
    const id = String(req.params.id)
    const name = (req.body as { name?: unknown } | undefined)?.name
    const byClaude = res.locals.claude === true
    const valid = typeof name === 'string' ? name.length <= MAX_NAME_LENGTH * 2 && (!byClaude || name.trim() !== '') : name === null && !byClaude
    if (!EVENT_ID.test(id) || !valid) return void res.status(400).json({ error: 'body must be {"name": "text"} or {"name": null}' })
    try {
      if (byClaude) {
        const proposed = events.proposeName(id, name as string)
        if (!proposed) return void res.status(404).json({ error: 'clip not found' })
        return void res.json({ id, ...proposed })
      }
      const kept = events.setName(id, name as string | null)
      if (kept === null) return void res.status(404).json({ error: 'clip not found' })
      res.json({ id, name: kept })
    } catch (error) {
      next(error)
    }
  })
  // Un clip lu : { read: true|false }. Gardé dans la base : lu sur un appareil, il l'est sur tous.
  router.put('/clips/:id/read', express.json({ limit: '1kb' }), (req, res, next) => {
    const id = String(req.params.id)
    const read = (req.body as { read?: unknown } | undefined)?.read
    if (!EVENT_ID.test(id) || typeof read !== 'boolean') return void res.status(400).json({ error: 'body must be {"read": true|false}' })
    try {
      if (!events.setRead(id, read)) return void res.status(404).json({ error: 'clip not found' })
      res.json({ id, read })
    } catch (error) {
      next(error)
    }
  })
  // Claude (le scan du mini PC, `remote/scan/`) repère un clip : { kind: "person"|"bird"|"cat"|"animal"|"other", note, model } (humain, oiseau, chat, autre animal, autre ; l'ancien scan n'envoie que person ou animal : un animal est relu chat ou oiseau d'après sa note). Une décision déjà prise est gardée.
  // { kind: "none", model } : le scan est sûr de ne rien voir ; la décision est rangée (`claude-empty-clips`) et House Sync supprime le clip au tour suivant.
  router.put('/clips/:id/claude', express.json({ limit: '2kb' }), (req, res, next) => {
    const id = String(req.params.id)
    const { kind, note, model } = (req.body ?? {}) as { kind?: unknown; note?: unknown; model?: unknown }
    const empty = kind === 'none'
    if (!EVENT_ID.test(id) || !(isClaudeKind(kind) || empty) || typeof note !== 'string' || note.length > MAX_CLAUDE_NOTE * 2 || typeof model !== 'string' || model.length > MAX_CLAUDE_MODEL)
      return void res.status(400).json({ error: 'body must be {"kind": "person"|"bird"|"cat"|"animal"|"other"|"none", "note": "text", "model": "name"}' })
    try {
      if (empty) {
        // Interrupteur coupé : le scan continue, rien n'est rangé, donc rien n'est supprimé.
        if (!events.clipPath(id)) return void res.status(404).json({ error: 'clip not found' })
        return void res.json({ id, kind, stored: emptyClips() && events.markClaudeEmpty(id, model) === true })
      }
      const clip = events.markClaude(id, kind, note, model)
      if (!clip) return void res.status(404).json({ error: 'clip not found' })
      onSpotted?.(id, clip.kind, clip.note)
      res.json({ id, ...clip })
    } catch (error) {
      next(error)
    }
  })
  // Le scan a regardé le clip, quoi qu'il y ait vu (personne, animal, rien, doute) : la WebApp peut le montrer. Corps facultatif : { result: "positive"|"negative"|"doubt", kind, note, model }
  // (ce que Claude a vu) : l'analyse entre dans le journal (`claude-scan-log`). Sans corps (ancien scan) : seulement marqué regardé.
  router.put('/clips/:id/checked', express.json({ limit: '2kb' }), (req, res, next) => {
    const id = String(req.params.id)
    const report = reportOf(req.body)
    if (!EVENT_ID.test(id) || report === null) return void res.status(400).json({ error: 'bad clip id, or body must be {"result": "positive"|"negative"|"doubt", "kind", "note", "model"}' })
    try {
      if (!events.markChecked(id, report)) return void res.status(404).json({ error: 'clip not found' })
      res.json({ id, checked: true })
    } catch (error) {
      next(error)
    }
  })
  router.get('/clips/:id', sendClip(false))
  router.get('/clips/:id/h264', sendClip(true))
  // Le son du clip (AAC), à part de la vidéo : la WebApp le joue avec elle. 404 sans son (caméra sans micro, clip d'avant).
  router.get('/clips/:id/audio', (req, res) => {
    const id = String(req.params.id)
    const path = EVENT_ID.test(id) ? events.clipAudioPath(id) : null
    if (!path) return void res.status(404).json({ error: 'sound not found' })
    files.send(res, path, 'audio/aac')
  })
  // Les contours du mouvement du clip (JSON), que la WebApp dessine par-dessus la vidéo. 404 pour un clip fait avant leur ajout.
  router.get('/clips/:id/shapes', (req, res) => {
    const id = String(req.params.id)
    const path = EVENT_ID.test(id) ? events.clipShapesPath(id) : null
    if (!path) return void res.status(404).json({ error: 'shapes not found' })
    files.send(res, path, 'application/json')
  })
  return router
}
