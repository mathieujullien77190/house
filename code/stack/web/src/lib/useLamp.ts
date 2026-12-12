// Une lampe du pont Hue, lue dans la lecture partagée de `/hue` (`lightsPoll`, demandée toutes les 5 secondes tant que `enabled`) ; null sans `enabled`, avant la première réponse,
// sans pont ou si la lampe n'existe pas.
import { BRIGHT_ON } from '@house/ui'
import { allLights } from '@/components/Lights/helpers'
import { setHue } from '@/lib/api'
import { lightsPoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'
import type { HueLight } from '@/types'

const REFRESH_MS = 5_000

/** Comme sur le plan des lumières, une lampe injoignable est rendue éteinte (coupée à l'interrupteur). */
export const useLamp = (apiKey: string, lampId: string | undefined, enabled: boolean): HueLight | null => useLampControl(apiKey, lampId, enabled).lamp

/**
 * La même lampe, et de quoi l'allumer ou l'éteindre : l'état rendu par le pont remplace la lecture partagée tout de suite (toutes les vues le voient, une lecture partie avant le clic
 * ne l'écrase pas). Une lampe injoignable ne change pas.
 */
export const useLampControl = (apiKey: string, lampId: string | undefined, enabled: boolean): { lamp: HueLight | null; toggle: () => void; setBrightness: (bri: number) => Promise<void> } => {
  const on = enabled && lampId !== undefined
  const { data } = usePoll(lightsPoll, apiKey, REFRESH_MS, on)
  const lamp = on && data ? (allLights(data).find((light) => light.id === lampId) ?? null) : null
  const toggle = () => {
    if (!lamp || !lamp.reachable) return
    setHue(apiKey, 'lights', lamp.id, lamp.on ? { on: false } : BRIGHT_ON)
      .then((rooms) => lightsPoll.set(apiKey, () => rooms))
      .catch(() => undefined)
  }
  const setBrightness = async (bri: number): Promise<void> => {
    if (!lamp || !lamp.reachable) return
    // Une lampe éteinte s'allume à cette intensité.
    await setHue(apiKey, 'lights', lamp.id, { on: true, bri })
      .then((rooms) => lightsPoll.set(apiKey, () => rooms))
      .catch(() => undefined)
  }
  return { lamp, toggle, setBrightness }
}
