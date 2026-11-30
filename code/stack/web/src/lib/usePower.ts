import { ApiError } from '@/lib/api'
import { powerPoll } from '@/lib/polls'
import { usePollInterval, usePollState } from '@/lib/sharedPoll'
import type { CameraPower } from '@/types'

/** Lecture de l'alimentation de chaque caméra (`/poe`, une lecture partagée par toutes) ; null sans switch configuré (503). Une erreur passagère garde le dernier état connu. */
const POLL_MS = 10_000
/** Pendant un démarrage ou une extinction, on relit plus souvent pour voir la fin. */
const TRANSITION_POLL_MS = 3000

/** L'alimentation d'une caméra, lue sur le switch, et de quoi la remplacer dès qu'on la change. */
export const usePower = (apiKey: string, camera: string) => {
  const { data, error } = usePollState(powerPoll, apiKey)
  const power = data?.find((item) => item.camera === camera) ?? null
  // Le switch est configuré mais ne répond pas (compte refusé, hors ligne) : le bouton se montre grisé au lieu de disparaître. 503 : pas de switch configuré, rien à montrer.
  const failed = error !== null && !(error instanceof ApiError && error.status === 503)
  // Courant mis mais flux pas encore là (démarrage), ou courant coupé mais pas encore tombé (extinction).
  const changing = power !== null && (power.on ? !power.streaming : power.powered)
  usePollInterval(powerPoll, apiKey, changing ? TRANSITION_POLL_MS : POLL_MS)
  // La réponse d'un ordre remplace la caméra dans la liste partagée : toutes les vignettes la voient tout de suite.
  const setPower = (next: CameraPower) =>
    powerPoll.set(apiKey, (list) => (list?.some((item) => item.camera === next.camera) ? list.map((item) => (item.camera === next.camera ? next : item)) : [...(list ?? []), next]))
  return { power, setPower, failed }
}
