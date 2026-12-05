// La fusion des clips qui se recouvrent : un mouvement qui reprend quelques secondes après la fin d'un autre donne deux clips
// dont les marges (avant et après) se chevauchent. Passé un délai (MERGE_DELAY_MINUTES, 30), on en refait un seul clip.
import type { MotionRecord } from './events.ts'

/** Une chaîne fusionnée ne couvre pas plus que cela (du début du premier à la fin du dernier) : au-delà, la suite fait un autre clip. Sans limite, 23 clips se fusionnaient en un seul de 1 h 15 (30 nov 2026). */
export const MAX_MERGED_SECONDS = 600

/** Les marges d'un clip : secondes gardées avant et après l'événement, et durée d'un segment (le clip déborde d'un segment). */
export interface ClipMargins {
  preSeconds: number
  postSeconds: number
  segmentSeconds: number
}

/**
 * Ce que House Sync dit de ses clips (`PUT /api/merge-guard`, chaque minute) : les clips `saved` (sauvegardés, enregistrés à la main : un groupe qui en contient un n'est pas
 * fusionné) et ceux qui sont `gone` (supprimés parce que Claude n'y voyait rien : ils n'existent plus, on ne fusionne rien avec eux).
 */
export interface MergeGuard {
  saved: ReadonlySet<string>
  gone: ReadonlySet<string>
}

/** Un clip qui reste tel quel : sauvegardé (House Sync) ou lancé à la main. Un clip violet (des yeux vus) se fusionne, le survivant reste violet. */
const stays = (event: MotionRecord, guard: MergeGuard): boolean => guard.saved.has(event.id) || event.manual === true

/**
 * Les groupes d'événements à fusionner, chacun du plus ancien au plus récent (identifiants). Deux événements voisins
 * d'une même caméra se suivent quand leurs clips se recouvrent : le suivant commence (`clip_start`, sinon au plus tôt
 * deux segments avant sa marge) avant la fin possible du précédent (fin + marge d'après + un segment) ; une chaîne ne couvre
 * pas plus de `maxSeconds`. Un groupe n'est fusionné que si son dernier événement est fini depuis `delaySeconds` et qu'aucun de
 * ses clips ne doit rester tel quel (`stays`). Un événement `gone` n'existe plus : il ne compte pas.
 */
export const findMergeGroups = (events: MotionRecord[], now: number, margins: ClipMargins, delaySeconds: number, guard: MergeGuard, maxSeconds = MAX_MERGED_SECONDS): string[][] => {
  const groups: string[][] = []
  const cameras = new Set(events.map((e) => e.camera))
  for (const camera of cameras) {
    const own = events.filter((e) => e.camera === camera && e.merged_into === undefined && !guard.gone.has(e.id)).sort((a, b) => a.start_time - b.start_time)
    let current: MotionRecord[] = []
    let currentEnd = 0
    const flush = () => {
      if (current.length >= 2 && now - currentEnd >= delaySeconds && !current.some((e) => stays(e, guard))) groups.push(current.map((e) => e.id))
      current = []
    }
    for (const event of own) {
      // Un événement en cours coupe la chaîne : on ne fusionne pas ce qui n'est pas fini.
      if (event.end_time === null) {
        flush()
        continue
      }
      const clipStart = event.clip_start ?? event.start_time - margins.preSeconds - 2 * margins.segmentSeconds
      if (current.length > 0 && clipStart < currentEnd + margins.postSeconds + margins.segmentSeconds && event.end_time - current[0].start_time <= maxSeconds) {
        current.push(event)
        currentEnd = Math.max(currentEnd, event.end_time)
      } else {
        flush()
        current = [event]
        currentEnd = event.end_time
      }
    }
    flush()
  }
  return groups
}
