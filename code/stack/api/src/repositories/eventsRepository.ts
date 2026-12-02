// Les événements copiés par House Sync.
import type { Database } from '../db/database.ts'
import { cameraOrderSql } from '../lib/cameraOrder.ts'
import type { EventRow } from '../types.ts'

export const createEventsRepository = (db: Database) => ({
  /** Les plus récents d'abord, au plus `limit`. */
  latest: (limit: number): EventRow[] => db.all<EventRow>('SELECT * FROM events ORDER BY started_at DESC LIMIT ?', limit),
  /**
   * Les événements qui touchent [from, to] (secondes), plus récents d'abord, au plus `limit` ; from, to et camera sont
   * facultatifs. Un événement en cours touche toute fenêtre qui finit après son début.
   */
  between: (query: { camera?: string; from?: number; to?: number }, limit: number): EventRow[] =>
    db.all<EventRow>(
      'SELECT * FROM events WHERE (? = \'\' OR camera = ?) AND (? = 0 OR COALESCE(ended_at, 9007199254740991) >= ?) AND (? = 0 OR started_at <= ?) ORDER BY started_at DESC LIMIT ?',
      query.camera ?? '',
      query.camera ?? '',
      query.from === undefined ? 0 : 1,
      query.from ?? 0,
      query.to === undefined ? 0 : 1,
      query.to ?? 0,
      limit,
    ),
  /** Les événements de ces identifiants, plus récents d'abord (ceux qui n'existent plus sont ignorés). */
  byIds: (ids: string[]): EventRow[] =>
    ids.length === 0 ? [] : db.all<EventRow>(`SELECT * FROM events WHERE id IN (${ids.map(() => '?').join(', ')}) ORDER BY started_at DESC`, ...ids),
  /**
   * Les clips absorbés par chaque clip de ces identifiants (fusion des clips qui se recouvrent, table `merges` écrite par House Sync) : {survivant: [absorbés, du plus ancien au plus récent]}.
   * Un clip sans clip absorbé n'y figure pas.
   */
  absorbedBy: (ids: string[]): Record<string, string[]> => {
    const members: Record<string, string[]> = {}
    if (ids.length === 0) return members
    const rows = db.all<{ absorbed_id: string; kept_id: string }>(
      `SELECT absorbed_id, kept_id FROM merges WHERE kept_id IN (${ids.map(() => '?').join(', ')}) ORDER BY absorbed_started_at, absorbed_id`,
      ...ids,
    )
    for (const row of rows) (members[row.kept_id] ??= []).push(row.absorbed_id)
    return members
  },
  /** Le dernier événement de chaque caméra. */
  lastPerCamera: (): EventRow[] =>
    db.all<EventRow>(
      `SELECT * FROM events WHERE started_at = (SELECT MAX(started_at) FROM events e WHERE e.camera = events.camera) ORDER BY ${cameraOrderSql()}`,
    ),
  /** Le chemin du son d'un clip (<id>.aac sur le disque backup), ou null. */
  clipAudioPath: (id: string): string | null => db.get<{ path: string | null }>('SELECT clip_audio_path AS path FROM events WHERE id = ?', id)?.path ?? null,
  /** Le chemin des contours du mouvement d'un clip (<id>.shapes.json sur le disque backup), ou null. */
  clipShapesPath: (id: string): string | null => db.get<{ path: string | null }>('SELECT clip_shapes_path AS path FROM events WHERE id = ?', id)?.path ?? null,
  clipPath: (id: string, h264 = false): string | null =>
    db.get<{ path: string | null }>(`SELECT ${h264 ? 'clip_web_path' : 'clip_path'} AS path FROM events WHERE id = ?`, id)?.path ?? null,
})

export type EventsRepository = ReturnType<typeof createEventsRepository>
