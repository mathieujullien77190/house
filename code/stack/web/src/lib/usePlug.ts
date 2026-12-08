// La prise connectée, lue dans la lecture partagée de `/plug` (`plugPoll`, demandée toutes les 5 secondes tant que `enabled`) ; null sans `enabled`, avant la première réponse,
// sans prise configurée (503) ou si elle ne répond pas.
import { setPlug as sendPlug } from '@/lib/api'
import { readPlugMinutes } from '@/lib/plugMinutes'
import { plugPoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'
import type { PlugState } from '@/types'

const REFRESH_MS = 5_000

export const usePlug = (apiKey: string, enabled: boolean): PlugState | null => usePlugControl(apiKey, enabled).plug

/**
 * La même prise, et de quoi l'allumer ou l'éteindre : allumée, elle l'est pendant la durée réglée dans l'onglet Volière (`readPlugMinutes` ; l'API ne l'allume jamais sans fin).
 * L'état rendu par l'API remplace la lecture partagée tout de suite (une lecture partie avant le clic ne l'écrase pas).
 */
export const usePlugControl = (apiKey: string, enabled: boolean): { plug: PlugState | null; toggle: () => void } => {
  const { data, error } = usePoll(plugPoll, apiKey, REFRESH_MS, enabled)
  const plug = enabled && error === null ? (data ?? null) : null
  const toggle = () => {
    if (!plug) return
    sendPlug(apiKey, !plug.on, plug.on ? undefined : readPlugMinutes())
      .then((state) => plugPoll.set(apiKey, () => state))
      .catch(() => undefined)
  }
  return { plug, toggle }
}
