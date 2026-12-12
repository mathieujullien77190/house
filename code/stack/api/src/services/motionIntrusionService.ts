// L'intrusion déclenchée par la caméra du salon : quand l'interrupteur « détection d'intrusion » de l'onglet Automatisations est activé (document `motion-intrusion` `{enabled}`, coupé par défaut) et que House Sync note un nouveau mouvement de la caméra `salon`
// (table `feeder_motion`, `sync/src/feederCamera.ts`), l'alarme d'intrusion part comme si le bouton de Home était pressé (`services/intrusionService.ts` : alarme et lampes, jamais la volière).
// Un tour toutes les 2 s. Les mouvements déjà notés au démarrage de l'API ne comptent pas. Une intrusion déjà en cours n'est pas relancée. Elle s'arrête comme d'habitude : second appui sur
// le bouton de Home ou au bout de 20 minutes.
import type { Database } from '../db/database.ts'
import type { DocStore } from '../lib/docStore.ts'
import type { Intrusion } from './intrusionService.ts'

/** Un tour toutes les 2 s. */
export const TICK_MS = 2000
/** La caméra surveillée. */
export const CAMERA = 'salon'

export interface MotionIntrusionState {
  enabled: boolean
}

interface Options {
  db: Database
  store: DocStore
  intrusion: Pick<Intrusion, 'get' | 'start'>
  log?: (message: string) => void
}

export const createMotionIntrusion = ({ db, store, intrusion, log = (message) => console.log(message) }: Options) => {
  const lastId = (): number => {
    try {
      return db.all<{ id: number | null }>('SELECT MAX(id) AS id FROM feeder_motion WHERE camera = ?', CAMERA)[0]?.id ?? 0
    } catch {
      // La table n'existe pas encore (House Sync ne l'a pas créée) : rien de vu.
      return 0
    }
  }
  let seen = lastId()

  const get = (): MotionIntrusionState => {
    try {
      return { enabled: (JSON.parse(store.read()) as { enabled?: unknown }).enabled === true }
    } catch {
      return { enabled: false }
    }
  }

  /** Un tour : le dernier mouvement est-il nouveau ? Rend vrai si l'intrusion a été lancée. */
  const tick = async (): Promise<boolean> => {
    const id = lastId()
    if (id <= seen) return false
    seen = id
    if (!get().enabled || intrusion.get().active) return false
    log('intrusion : mouvement vu par la caméra du salon')
    await intrusion.start()
    return true
  }

  const start = (): (() => void) => {
    const timer = setInterval(() => void tick().catch(() => undefined), TICK_MS)
    timer.unref()
    return () => clearInterval(timer)
  }

  return {
    get,
    setEnabled: (enabled: boolean): MotionIntrusionState => {
      const next = { enabled }
      store.write(JSON.stringify(next))
      return next
    },
    tick,
    start,
  }
}

export type MotionIntrusion = ReturnType<typeof createMotionIntrusion>
