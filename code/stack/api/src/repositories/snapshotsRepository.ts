// Les images gardées par House Sync (une toutes les 10 s par caméra, 5 s en mode pluie).
import type { Database } from '../db/database.ts'

export const createSnapshotsRepository = (db: Database) => ({
  /**
   * Les instants (secondes) où une image existe, du plus ancien au plus récent, au plus `limit` : une fenêtre trop longue pour toutes ses images (14 jours à
   * 10 s = 121 000) en rend une par tranche de (fenêtre / limit) secondes, la première de chaque tranche, sur toute la fenêtre (avant : les `limit` plus anciennes).
   */
  times: (camera: string, from: number, to: number, limit: number): number[] => {
    const step = Math.max(1, Math.ceil((to - from + 1) / limit))
    return db
      .all<{ taken_at: number }>(
        'SELECT MIN(taken_at) AS taken_at FROM snapshots WHERE camera = ? AND taken_at BETWEEN ? AND ? GROUP BY CAST((taken_at - ?) / ? AS INTEGER) ORDER BY taken_at LIMIT ?',
        camera,
        from,
        to,
        from,
        step,
        limit,
      )
      .map((row) => row.taken_at)
  },
  /** L'image la plus proche d'un instant, dans une tolérance : son chemin, son instant et son code permanent (`snapshots.code`, posé par House Sync). */
  nearest: (camera: string, at: number, tolerance: number): { path: string; taken_at: number; code: string } | null =>
    db.get<{ path: string; taken_at: number; code: string }>(
      'SELECT path, taken_at, code FROM snapshots WHERE camera = ? AND taken_at BETWEEN ? AND ? ORDER BY ABS(taken_at - ?) LIMIT 1',
      camera,
      at - tolerance,
      at + tolerance,
      at,
    ) ?? null,
})

export type SnapshotsRepository = ReturnType<typeof createSnapshotsRepository>
