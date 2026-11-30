// Les détecteurs de mouvement du pont Hue (température, luminosité, pile) : la lecture partagée de `/hue/sensors` (`sensorsPoll`), demandée toutes les 30 s tant que `enabled`.
// Vide sans `enabled`, sans pont (503), injoignable ou avant la première réponse : la carte n'affiche simplement rien.
import { sensorsPoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'
import type { HueSensor } from '@/types'

const REFRESH_MS = 30_000
const NONE: HueSensor[] = []

export const useSensors = (apiKey: string, enabled: boolean): HueSensor[] => {
  const { data } = usePoll(sensorsPoll, apiKey, REFRESH_MS, enabled)
  return enabled ? (data ?? NONE) : NONE
}
