// L'automatisation « départ et retour en voiture » (onglet Automatisations) : document `car-absence` `{enabled}` (coupé par défaut).
// Toutes les 20 s, tant qu'elle est activée, elle regarde l'allée de la caméra « portail » (`lib/driveway.ts` : comparaison de la zone pavée à des images de référence, sans IA ni quota).
// La voiture de l'utilisateur est la seule garée là : quand elle QUITTE l'allée, c'est « Je pars » (`services/absenceService.ts`) ; quand elle REVIENT, c'est « Je reviens ».
//   - Garée = zone très différente de l'allée vide (corrélation < 0,25) ; partie = zone proche de l'allée vide (> 0,45) ou plus du tout semblable à la voiture (< 0,2) ; entre les deux, l'état ne change pas.
//   - Un changement doit tenir 3 relevés de suite (environ une minute) : une personne ou une voiture de passage dans la rue ne déclenche rien (la rue n'est pas dans la zone).
//   - Le départ n'agit que si l'absence est « présent », le retour que si elle est « parti » ; au démarrage (ou à l'activation) le premier état stable est appris sans rien faire.
//   - Les références (allée vide, voiture garée) suivent la lumière : l'allée vide est renouvelée toutes les 10 min tant que la voiture est partie, la voiture garée de même.
// Image illisible, caméra muette ou noire : le relevé est sauté, jamais un changement d'état.
import type { DocStore } from '../lib/docStore.ts'
import { correlation, drivewayRegion, EMPTY_DRIVEWAY_SEED } from '../lib/driveway.ts'
import type { Absence } from './absenceService.ts'

export const GRAB_MS = 20_000
const REFRESH_MS = 10 * 60_000
/** Garée sous cette corrélation avec l'allée vide ; partie au-dessus de PARTED_ABOVE, ou sous GONE_BELOW avec l'image de la voiture. */
export const PARKED_BELOW = 0.25
export const PARTED_ABOVE = 0.45
export const GONE_BELOW = 0.2
/** Relevés de suite qu'il faut pour changer d'état. */
export const STABLE_SAMPLES = 3

export interface CarAbsenceState {
  enabled: boolean
  /** La voiture est-elle dans l'allée ? null tant qu'aucun état stable n'est appris. */
  parked: boolean | null
}

interface Options {
  store: DocStore
  absence: Pick<Absence, 'get' | 'set'>
  /** Une image JPEG de la caméra du portail ; null si elle ne répond pas. */
  frame: () => Promise<Buffer | null>
  region?: (jpeg: Buffer) => Promise<Uint8Array | null>
  now?: () => number
  log?: (message: string) => void
}

export const createCarAbsence = ({ store, absence, frame, region = drivewayRegion, now = Date.now, log = (message) => console.log(message) }: Options) => {
  const enabled = (): boolean => {
    try {
      return (JSON.parse(store.read()) as { enabled?: unknown }).enabled === true
    } catch {
      return false
    }
  }
  let empty: Uint8Array = new Uint8Array(Buffer.from(EMPTY_DRIVEWAY_SEED, 'base64'))
  let car: Uint8Array | null = null
  let parked: boolean | null = null
  let candidate: boolean | null = null
  let count = 0
  let refreshedAt = 0
  let wasEnabled = false

  const reset = (): void => {
    parked = null
    candidate = null
    count = 0
  }

  /** Un relevé ; rend vrai s'il en a été fait un. */
  const tick = async (): Promise<boolean> => {
    const on = enabled()
    if (!on) {
      if (wasEnabled) reset()
      wasEnabled = false
      return false
    }
    // À l'activation : on réapprend l'état, sans rien commander.
    if (!wasEnabled) reset()
    wasEnabled = true
    const jpeg = await frame().catch(() => null)
    const pixels = jpeg ? await region(jpeg) : null
    if (!pixels) return false
    const vsEmpty = correlation(pixels, empty)
    const vsCar = car ? correlation(pixels, car) : null
    // Ce que dit ce relevé : true (garée), false (partie), null (entre les deux : on ne change rien).
    const seen: boolean | null = vsEmpty < PARKED_BELOW ? true : vsEmpty > PARTED_ABOVE || (parked === true && vsCar !== null && vsCar < GONE_BELOW) ? false : null
    if (seen === null || seen === parked) {
      candidate = null
      count = 0
      if (seen !== null && now() - refreshedAt > REFRESH_MS) {
        // Les références suivent la lumière tant que rien ne bouge.
        if (seen) car = pixels
        else empty = pixels
        refreshedAt = now()
      }
      return true
    }
    count = candidate === seen ? count + 1 : 1
    candidate = seen
    if (count < STABLE_SAMPLES) return true
    const before = parked
    parked = seen
    candidate = null
    count = 0
    refreshedAt = now()
    if (seen) car = pixels
    else empty = pixels
    if (before === null) {
      log(`voiture : ${seen ? 'garée dans l\'allée' : 'absente de l\'allée'} (état appris)`)
      return true
    }
    const state = absence.get()
    if (!seen && !state.away) {
      log('voiture : partie de l\'allée, « Je pars »')
      await absence.set(true).catch(() => undefined)
    } else if (seen && state.away) {
      log('voiture : revenue dans l\'allée, « Je reviens »')
      await absence.set(false).catch(() => undefined)
    }
    return true
  }

  return {
    tick,
    get: (): CarAbsenceState => ({ enabled: enabled(), parked }),
    setEnabled: (value: boolean): CarAbsenceState => {
      store.write(JSON.stringify({ enabled: value }))
      return { enabled: value, parked }
    },
    start: () => {
      setInterval(() => void tick(), GRAB_MS).unref()
    },
  }
}

export type CarAbsence = ReturnType<typeof createCarAbsence>
