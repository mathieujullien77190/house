// La température de la maison pour la barre du haut : celle de la pièce du salon, lue par sa climatisation dans la lecture partagée de `/ac` (`acPoll`), demandée toutes les 30 s ;
// null avant la première réponse, sans climatisation du salon, ou si son module ne répond pas.
import { acPoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'

const REFRESH_MS = 30_000
/** L'identifiant de la climatisation du salon (`AC_UNITS`). */
const LIVING_ROOM_UNIT = 'salon'

export const useHomeTemperature = (apiKey: string): number | null => {
  const { data, error } = usePoll(acPoll, apiKey, REFRESH_MS)
  if (error !== null || !data) return null
  return data.find((unit) => unit.id === LIVING_ROOM_UNIT && unit.reachable)?.roomTemp ?? null
}
