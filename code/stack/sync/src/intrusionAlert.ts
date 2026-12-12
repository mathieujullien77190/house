// Le fond rouge d'une intrusion : le document `intrusion-alert` `{since}` de la table `house_state`. House API l'écrit quand une intrusion démarre (`api/src/services/intrusionService.ts`) ;
// House Sync le lit pour sa propre page et le remet à zéro quand l'utilisateur appuie sur le bouton de ses réglages (une action de l'utilisateur). La WebApp le relit par `GET /intrusion/alert`.
import type { DatabaseSync } from 'node:sqlite'
import { HOUSE_STATE_TABLE, readState } from './houseState.ts'

export interface IntrusionAlert {
  /** Le moment (secondes depuis 1970) de la dernière intrusion non remise à zéro ; null : aucune. */
  since: number | null
}

/** Lit le document ; absent ou abîmé : aucune intrusion. */
export const readIntrusionAlert = (db: DatabaseSync): IntrusionAlert => {
  try {
    const text = readState(db, 'intrusion-alert')
    const since = text === null ? null : (JSON.parse(text) as { since?: unknown } | null)?.since
    return { since: typeof since === 'number' ? since : null }
  } catch {
    return { since: null }
  }
}

/** Remet à zéro : le fond redevient normal dans la WebApp et dans House Sync. */
export const clearIntrusionAlert = (db: DatabaseSync, nowSeconds: number): void => {
  db.prepare(`INSERT INTO ${HOUSE_STATE_TABLE} (key, value, updated_at) VALUES ('intrusion-alert', ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`).run('{"since":null}', nowSeconds)
}
