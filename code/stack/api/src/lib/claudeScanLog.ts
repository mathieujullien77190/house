// Le journal des analyses de Claude : une entrée par clip que le scan du mini PC (`remote/scan/`) a regardé et lu (document `claude-scan-log` de `house_state`,
// `{entries: [{id, at, result, kind, note, model}]}`, les MAX_SCAN_LOG plus récentes). L'API n'écrit pas les observations : elle garde ce que le scan dit, avec l'heure du serveur,
// et House Sync (`sync/src/scanLog.ts`) recopie les nouvelles entrées dans la table `claude_scans` de la base. Un clip que le scan n'a pas pu lire n'y entre pas (il sera réessayé).
import { isClaudeKind, MAX_CLAUDE_MODEL, MAX_CLAUDE_NOTE, type ClaudeKind } from './claudeClipsStore.ts'
import { kindOfNote } from './aiAlerts.ts'
import type { DocStore } from './docStore.ts'

/** `positive` : Claude a vu quelque chose ; `negative` : il n'a rien vu ; `doubt` : ni l'un ni l'autre. */
export type ScanResult = 'positive' | 'negative' | 'doubt'
export const SCAN_RESULTS: readonly ScanResult[] = ['positive', 'negative', 'doubt']
export const isScanResult = (value: unknown): value is ScanResult => SCAN_RESULTS.includes(value as ScanResult)

export interface ScanEntry {
  id: string
  /** Secondes depuis 1970 : quand Claude a regardé le clip (l'heure du serveur). */
  at: number
  result: ScanResult
  /** La catégorie d'un positif ; null sinon. */
  kind: ClaudeKind | null
  note: string
  model: string
}

/** Ce que le scan envoie avec `checked`. */
export interface ScanReport {
  result: ScanResult
  kind: ClaudeKind | null
  note: string
  model: string
}

const ID = /^[\w.-]+$/
/** Les analyses gardées dans le document (les plus récentes) ; House Sync les recopie dans la base à chaque tour, bien avant qu'elles soient oubliées. */
export const MAX_SCAN_LOG = 5000

const entryOf = (value: unknown): ScanEntry | null => {
  if (typeof value !== 'object' || value === null) return null
  const { id, at, result, kind, note, model } = value as Record<string, unknown>
  if (typeof id !== 'string' || !ID.test(id) || typeof at !== 'number' || !isScanResult(result)) return null
  return { id, at, result, kind: isClaudeKind(kind) ? kind : null, note: typeof note === 'string' ? note : '', model: typeof model === 'string' ? model : '' }
}

/** Les entrées du document ; null s'il existe mais n'a pas la bonne forme (on ne l'écrase jamais). */
const readEntries = (file: DocStore): ScanEntry[] | null => {
  let text: string
  try {
    text = file.read()
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? [] : null
  }
  try {
    const parsed = JSON.parse(text) as { entries?: unknown }
    if (!Array.isArray(parsed.entries)) return null
    return parsed.entries.map(entryOf).filter((entry): entry is ScanEntry => entry !== null)
  } catch {
    return null
  }
}

export const createClaudeScanLog = (file: DocStore, now: () => number = () => Math.floor(Date.now() / 1000)) => ({
  /** Les analyses gardées (aucune si le document manque ou est illisible). */
  all: (): ScanEntry[] => readEntries(file) ?? [],
  /** Le scan a regardé le clip. Déjà journalisé : rien n'est réécrit (une seule ligne par clip). Refuse un identifiant invalide et d'écraser un document illisible. */
  add: (id: string, report: ScanReport): void => {
    if (!ID.test(id)) throw new Error('identifiant de clip invalide')
    const current = readEntries(file)
    if (current === null) throw new Error('journal des analyses illisible : non modifié')
    if (current.some((entry) => entry.id === id)) return
    const note = report.note.trim().slice(0, MAX_CLAUDE_NOTE)
    const kind = report.result === 'positive' && report.kind ? kindOfNote(report.kind, note) : null
    const entry: ScanEntry = { id, at: now(), result: report.result, kind, note, model: report.model.trim().slice(0, MAX_CLAUDE_MODEL) }
    file.write(JSON.stringify({ entries: [...current, entry].slice(-MAX_SCAN_LOG) }))
  },
})

export type ClaudeScanLog = ReturnType<typeof createClaudeScanLog>

/** Sans document (tests, anciens appels) : rien n'est journalisé. */
export const NO_CLAUDE_SCAN_LOG: ClaudeScanLog = {
  all: () => [],
  add: () => {
    throw new Error('journal des analyses non configuré')
  },
}
