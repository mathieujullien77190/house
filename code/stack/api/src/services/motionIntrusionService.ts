// L'intrusion déclenchée par la caméra du salon : quand l'interrupteur « détection d'intrusion » de l'onglet Automatisations est activé (document `motion-intrusion` `{enabled}`, coupé par défaut) et que House Sync note un nouveau mouvement de la caméra `salon`
// (table `feeder_motion`, `sync/src/feederCamera.ts`), l'alarme d'intrusion part comme si le bouton de Home était pressé (`services/intrusionService.ts` : alarme et lampes, jamais la volière).
// Un tour toutes les 2 s. Trois garde-fous contre les fausses alertes et les boucles :
//  - **le mouvement doit durer** : House Sync met à jour la fin du mouvement chaque seconde (`ended_at`), l'alarme ne part que pour un mouvement d'au moins `CONFIRM_SECONDS` (un parasite d'une seconde ne compte pas) ;
//  - **un repos** de `COOLDOWN_SECONDS` après une intrusion (tant qu'elle est en cours, et après son arrêt) : un mouvement pendant ce temps est consommé sans rien lancer ;
//  - **les mouvements déjà notés au démarrage** de l'API ne comptent pas ; le suivi se fait sur l'heure de début du mouvement (`started_at`), pas sur un numéro de ligne qui pourrait repartir plus bas.
// Une intrusion déjà en cours n'est pas relancée. Elle s'arrête comme d'habitude : second appui sur le bouton de Home ou au bout de 20 minutes.
import type { Database } from '../db/database.ts'
import type { DocStore } from '../lib/docStore.ts'
import type { Intrusion } from './intrusionService.ts'

/** Un tour toutes les 2 s. */
export const TICK_MS = 2000
/** La caméra surveillée. */
export const CAMERA = 'salon'
/** Un mouvement ne déclenche l'alarme qu'après cette durée (secondes). */
export const CONFIRM_SECONDS = 3
/** Après une intrusion, aucun mouvement ne la relance pendant ce temps (secondes). */
export const COOLDOWN_SECONDS = 600

export interface MotionIntrusionState {
  enabled: boolean
  /** Faux : « muet » : l'intrusion part sans l'alarme sur l'enceinte (pour juger les fausses alertes). */
  siren: boolean
}

interface Options {
  db: Database
  store: DocStore
  intrusion: Pick<Intrusion, 'get' | 'start'>
  /** L'heure en secondes depuis 1970. */
  now?: () => number
  log?: (message: string) => void
}

export const createMotionIntrusion = ({ db, store, intrusion, now = () => Math.floor(Date.now() / 1000), log = (message) => console.log(message) }: Options) => {
  /** Le début (secondes) du dernier mouvement noté, ou 0. */
  const lastStart = (): number => {
    try {
      return db.all<{ at: number | null }>('SELECT MAX(started_at) AS at FROM feeder_motion WHERE camera = ?', CAMERA)[0]?.at ?? 0
    } catch {
      // La table n'existe pas encore (House Sync ne l'a pas créée) : rien de vu.
      return 0
    }
  }
  /** Le début du dernier mouvement **confirmé** commencé après `after`, ou null. */
  const confirmedStart = (after: number): number | null => {
    try {
      return db.all<{ at: number | null }>('SELECT MAX(started_at) AS at FROM feeder_motion WHERE camera = ? AND started_at > ? AND ended_at IS NOT NULL AND ended_at - started_at >= ?', CAMERA, after, CONFIRM_SECONDS)[0]?.at ?? null
    } catch {
      return null
    }
  }
  let seen = lastStart()
  /** Jusqu'à quand (secondes) un mouvement ne lance rien : le repos qui suit une intrusion. */
  let restUntil = 0

  const get = (): MotionIntrusionState => {
    try {
      const doc = JSON.parse(store.read()) as { enabled?: unknown; siren?: unknown }
      return { enabled: doc.enabled === true, siren: doc.siren !== false }
    } catch {
      return { enabled: false, siren: true }
    }
  }

  /** Un tour : un nouveau mouvement confirmé ? Rend vrai si l'intrusion a été lancée. */
  const tick = async (): Promise<boolean> => {
    const at = now()
    const active = intrusion.get().active
    // Le repos court tant que l'intrusion dure et se prolonge après son arrêt.
    if (active) restUntil = at + COOLDOWN_SECONDS
    const started = confirmedStart(seen)
    if (started === null) return false
    seen = started
    const { enabled, siren } = get()
    if (!enabled || active) return false
    if (at < restUntil) {
      log('intrusion : mouvement ignoré (repos après la dernière intrusion)')
      return false
    }
    log(`intrusion : mouvement vu par la caméra du salon${siren ? '' : ' (muet)'}`)
    await intrusion.start({ siren })
    return true
  }

  const start = (): (() => void) => {
    const timer = setInterval(() => void tick().catch(() => undefined), TICK_MS)
    timer.unref()
    return () => clearInterval(timer)
  }

  return {
    get,
    setEnabled: (enabled: boolean, siren: boolean = get().siren): MotionIntrusionState => {
      const next = { enabled, siren }
      store.write(JSON.stringify(next))
      return next
    },
    tick,
    start,
  }
}

export type MotionIntrusion = ReturnType<typeof createMotionIntrusion>
