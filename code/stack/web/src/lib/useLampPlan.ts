// Les lampes du pont Hue prêtes pour la vue 3D de Home : la lecture partagée de `/hue` (`lightsPoll`), demandée toutes les 5 s tant que `enabled`, placées d'après le plan (`items`) ou, à défaut, l'ancien plan des lumières
// (`useLegacyPositions`), avec de quoi en allumer ou éteindre une : **un clic sur une lampe éteinte ou à 0 % l'allume à 100 %, un clic sur une lampe allumée l'éteint**. Vide sans pont Hue ou avant la première réponse.
import type { PlanLamp } from '@house/ui'
import { MAX_BRI } from '@/components/Lights/constants'
import { allLights, planLamps } from '@/components/Lights/helpers'
import { setHue } from '@/lib/api'
import { lightsPoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'
import { useLegacyPositions } from '@/lib/useLegacyPositions'
import type { HueLight } from '@/types'

const REFRESH_MS = 5_000
/** La luminosité la plus basse du pont : 0 % à l'écran. */
const MIN_BRI = 1
const NO_LIGHTS: HueLight[] = []

export interface LampPlan {
  lamps: PlanLamp[]
  toggle: (id: string) => void
}

export const useLampPlan = (apiKey: string, items: Record<string, { x: number; y: number }>, enabled: boolean): LampPlan => {
  const { data } = usePoll(lightsPoll, apiKey, REFRESH_MS, enabled)
  const lights = data ? allLights(data) : NO_LIGHTS
  const legacy = useLegacyPositions(apiKey, enabled)

  const toggle = (id: string) => {
    const light = lights.find((item) => item.id === id)
    if (!light?.reachable) return
    // Éteinte ou à 0 % (luminosité au minimum) : un clic l'allume **à 100 %** ; allumée : un clic l'éteint.
    const dark = !light.on || (light.bri !== null && light.bri <= MIN_BRI)
    setHue(apiKey, 'lights', id, dark ? { on: true, bri: MAX_BRI } : { on: false })
      .then((rooms) => lightsPoll.set(apiKey, () => rooms))
      .catch(() => undefined)
  }

  return { lamps: planLamps(lights, items, legacy), toggle }
}
