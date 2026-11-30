// Les caméras éteintes (PoE coupé sur le switch), toutes à la fois : la lecture partagée de `/poe` (`powerPoll`), demandée toutes les 10 s tant que `enabled` ; la liste de leurs noms.
// Vide sans switch configuré, avant la première réponse ou sans `enabled` ; une lecture ratée garde le dernier état (elle ne doit pas faire croire qu'une caméra est coupée).
import { powerPoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'

const POLL_MS = 10_000

export const useOffCameras = (apiKey: string, enabled = true): string[] => {
  const { data } = usePoll(powerPoll, apiKey, POLL_MS, enabled)
  return enabled && data ? data.filter((item) => !item.on).map((item) => item.camera) : []
}
