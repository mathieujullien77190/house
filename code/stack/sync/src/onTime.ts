// Le temps pendant lequel chaque appareil a été allumé, cumulé avec l'énergie (colonne `seconds_on` des tables `camera_energy`, `lamp_energy`, `machine_energy`).
// Les lignes d'avant la colonne n'ont pas de durée (NULL) et ne sont pas devinées : le total est la somme des durées connues, depuis la date `on_time_since`
// (app_settings), posée au premier relevé qui compte le temps. Même règle que l'énergie pour les trous : au plus 5 minutes par relevé.
import type { DatabaseSync } from 'node:sqlite'
import { addColumn } from './database.ts'

/** Le début du suivi du temps allumé (ISO), dans app_settings : posé une fois, au premier relevé avec la colonne. */
export const ON_TIME_SINCE_KEY = 'on_time_since'

/** La mise à jour de `seconds_on` d'une ligne existante : `:sec` nul (état inconnu) ne change rien, sinon on ajoute (une ligne d'avant, NULL, repart de 0). */
export const ON_SECONDS_UPDATE = 'seconds_on = CASE WHEN :sec IS NULL THEN seconds_on ELSE COALESCE(seconds_on, 0) + :sec END'

/** Ajoute la colonne aux bases créées avant elle. */
export const addOnSecondsColumn = (db: DatabaseSync, table: string): void => addColumn(db, table, 'seconds_on', 'REAL')

/** Pose la date de début du suivi (sans effet si elle existe déjà). */
export const markOnTimeSince = (db: DatabaseSync, at: number): void => {
  db.prepare('INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)').run(ON_TIME_SINCE_KEY, new Date(at).toISOString())
}

export const readOnTimeSince = (db: DatabaseSync): string | null =>
  (db.prepare('SELECT value FROM app_settings WHERE key = ?').get(ON_TIME_SINCE_KEY) as { value: string } | undefined)?.value ?? null

/** Les secondes allumées d'un appareil et le « depuis » qui va avec : tous deux nuls si aucune durée n'a jamais été relevée pour lui. */
export const onTimeOf = (db: DatabaseSync, seconds: number | null): { onSeconds: number | null; onSince: string | null } =>
  seconds === null ? { onSeconds: null, onSince: null } : { onSeconds: seconds, onSince: readOnTimeSince(db) }
