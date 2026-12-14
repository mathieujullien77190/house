// Le journal des détecteurs d'ouverture, table `opening_log` de SQLite (onglet Base) : une ligne par ouverture et par fermeture. House API envoie chaque changement à House Sync
// (`POST /api/journal/openings`), seul à écrire dans la base ; la clé d'unicité (happened_at, opening, open) évite deux fois la même ligne.
import type { DatabaseSync } from 'node:sqlite'

const OPENING_LOG_TABLE = 'opening_log'

export const createOpeningLogTable = (db: DatabaseSync): void => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ${OPENING_LOG_TABLE} (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      happened_at INTEGER NOT NULL,
      opening TEXT NOT NULL,
      name TEXT NOT NULL,
      open INTEGER NOT NULL,
      battery INTEGER,
      away INTEGER NOT NULL,
      UNIQUE (happened_at, opening, open)
    );
    CREATE INDEX IF NOT EXISTS opening_log_happened ON ${OPENING_LOG_TABLE} (happened_at);
  `)
}

/** Un changement reçu en ligne de table ; null s'il n'a pas la forme attendue. */
export const parseOpening = (raw: Record<string, unknown>) => {
  if (typeof raw.at !== 'number' || !Number.isFinite(raw.at)) return null
  if (typeof raw.opening !== 'string' || typeof raw.name !== 'string' || typeof raw.open !== 'boolean') return null
  return {
    happened_at: Math.floor(raw.at),
    opening: raw.opening,
    name: raw.name,
    open: raw.open ? 1 : 0,
    battery: typeof raw.battery === 'number' && Number.isFinite(raw.battery) ? Math.round(raw.battery) : null,
    away: raw.away === true ? 1 : 0,
  }
}

/** Range un changement ; rend vrai s'il est nouveau, faux s'il est mal formé ou déjà là. */
export const recordOpening = (db: DatabaseSync, raw: Record<string, unknown>): boolean => {
  const entry = parseOpening(raw)
  if (!entry) return false
  const insert = db.prepare(
    `INSERT OR IGNORE INTO ${OPENING_LOG_TABLE} (happened_at, opening, name, open, battery, away) VALUES (:happened_at, :opening, :name, :open, :battery, :away)`,
  )
  return Number(insert.run(entry).changes) > 0
}
