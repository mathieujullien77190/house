// Le journal des analyses de Claude : la table `claude_scans`, une ligne par clip que le scan du mini PC (`remote/scan/`) a regardé et lu.
// L'API garde ce que le scan lui dit (document `claude-scan-log` de `house_state`, `api/src/lib/claudeScanLog.ts`) ; House Sync, seul à écrire les observations,
// recopie à chaque tour les nouvelles entrées dans la base. `INSERT OR IGNORE` : jamais de doublon, jamais d'effacement (le ménage de la durée de garde n'y touche pas).
// Une seule fois, la reprise de l'historique : les clips repérés (`claude-clips`, positifs) et signalés vides (`claude-empty-clips`, négatifs) d'avant le journal.
// Les clips seulement marqués regardés (`claude-checked`, sans heure ni résultat) ne sont pas repris : rien n'est inventé.
import type { DatabaseSync } from 'node:sqlite'
import { messageOf, type Context } from './context.ts'
import { readState } from './houseState.ts'

export const SCAN_LOG_KEY = 'claude-scan-log'
/** La marque (dans `app_settings`) de la reprise de l'historique : faite une seule fois. */
export const SCAN_HISTORY_KEY = 'claude_scans_history'

const ID = /^[\w.-]+$/
const RESULTS = ['positive', 'negative', 'doubt']
const KINDS = ['person', 'bird', 'cat', 'animal', 'other']

interface Entry {
  id: string
  at: number
  result: string
  kind: string | null
  note: string
  model: string
}

/** Un document de `house_state` : null s'il est illisible, `{}` (sans `parsed`) s'il manque. */
const documentOf = (db: DatabaseSync, key: string): { parsed?: unknown } | null => {
  try {
    const text = readState(db, key)
    return text === null ? {} : { parsed: JSON.parse(text) as unknown }
  } catch {
    return null
  }
}

const entryOf = (value: unknown): Entry | null => {
  if (typeof value !== 'object' || value === null) return null
  const { id, at, result, kind, note, model } = value as Record<string, unknown>
  if (typeof id !== 'string' || !ID.test(id) || typeof at !== 'number' || typeof result !== 'string' || !RESULTS.includes(result)) return null
  return {
    id,
    at,
    result,
    kind: result === 'positive' && typeof kind === 'string' && KINDS.includes(kind) ? kind : null,
    note: typeof note === 'string' ? note : '',
    model: typeof model === 'string' ? model : '',
  }
}

/** Les entrées du journal de l'API ; null s'il est illisible (rien n'est recopié). */
const readLog = (db: DatabaseSync): Entry[] | null => {
  const document = documentOf(db, SCAN_LOG_KEY)
  if (!document) return null
  if (!('parsed' in document)) return []
  const entries = (document.parsed as { entries?: unknown } | null)?.entries
  return Array.isArray(entries) ? entries.map(entryOf).filter((entry): entry is Entry => entry !== null) : null
}

/** L'historique des repérés (positifs) et des vides (négatifs) ; null si l'un des deux documents est illisible (la reprise attend). */
const readHistory = (db: DatabaseSync): Entry[] | null => {
  const entries: Entry[] = []
  for (const [key, result] of [['claude-clips', 'positive'], ['claude-empty-clips', 'negative']] as const) {
    const document = documentOf(db, key)
    if (!document) return null
    if (!('parsed' in document)) continue
    const clips = (document.parsed as { clips?: unknown } | null)?.clips
    if (typeof clips !== 'object' || clips === null || Array.isArray(clips)) return null
    for (const [id, value] of Object.entries(clips)) {
      const entry = entryOf({ ...(value as object | null), id, result })
      if (entry) entries.push(entry)
    }
  }
  return entries
}

export const createScanLog = (ctx: Context) => {
  const { db } = ctx
  const exists = db.prepare('SELECT 1 FROM claude_scans WHERE clip_id = ?')
  const eventOf = db.prepare('SELECT camera, COALESCE(clip_started_at, started_at) AS started FROM events WHERE id = ?')
  const insert = db.prepare('INSERT OR IGNORE INTO claude_scans (clip_id, camera, scanned_at, clip_started_at, result, kind, note, model) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
  const done = db.prepare('SELECT 1 FROM app_settings WHERE key = ?')
  const markDone = db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?)')
  // Une ligne de journal par panne, pas une à chaque tour.
  let historyWarned = false
  let logWarned = false

  /** La caméra et le début du clip : de son événement s'il est encore là, sinon de son identifiant (`<secondes>-<caméra>`, la caméra peut contenir des tirets) ; null s'il n'a pas cette forme. */
  const clipOf = (id: string): { camera: string; started: number } | null => {
    const event = eventOf.get(id) as { camera: string; started: number | null } | undefined
    const match = /^(\d+)(?:\.\d+)?-([\w-]+)$/.exec(id)
    if (event) return { camera: event.camera, started: event.started ?? (match ? Number(match[1]) : 0) }
    return match ? { camera: match[2], started: Number(match[1]) } : null
  }

  /** Range les entrées pas encore dans la table ; rend celles qui sont nouvelles. */
  const store = (entries: Entry[]): Entry[] => {
    const added: Entry[] = []
    db.exec('BEGIN')
    try {
      for (const entry of entries) {
        if (exists.get(entry.id)) continue
        const clip = clipOf(entry.id)
        if (!clip) continue
        insert.run(entry.id, clip.camera, Math.round(entry.at), clip.started || null, entry.result, entry.kind, entry.note || null, entry.model || null)
        added.push(entry)
      }
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    return added
  }

  /** Un tour : recopie les analyses nouvelles du journal de l'API (et, la première fois, l'historique) ; rend le nombre de lignes ajoutées. */
  const sync = (): number => {
    try {
      let count = 0
      if (!done.get(SCAN_HISTORY_KEY)) {
        const history = readHistory(db)
        if (history) {
          const added = store(history)
          markDone.run(SCAN_HISTORY_KEY, new Date(ctx.now()).toISOString())
          const positive = added.filter((entry) => entry.result === 'positive').length
          ctx.log(`Analyses de Claude : ${added.length} ligne(s) reprise(s) de l'historique (${positive} positive(s), ${added.length - positive} négative(s))`)
          count += added.length
        } else if (!historyWarned) {
          ctx.log("Analyses de Claude : historique non repris, la liste des clips repérés ou vides est illisible")
          historyWarned = true
        }
      }
      const entries = readLog(db)
      if (entries === null) {
        if (!logWarned) ctx.log("Analyses de Claude : non recopiées, le journal de l'API est illisible")
        logWarned = true
        return count
      }
      logWarned = false
      for (const entry of store(entries)) {
        ctx.log(`Analyse de Claude : ${entry.id} : ${entry.result}${entry.kind ? ` (${entry.kind})` : ''}`)
        count += 1
      }
      return count
    } catch (error) {
      ctx.log(`Analyses de Claude : ${messageOf(error)}`)
      return 0
    }
  }
  return { sync }
}

export type ScanLog = ReturnType<typeof createScanLog>
