// Le projecteur d'une caméra, lu dans la lecture partagée de `/spotlights` (`spotlightsPoll`, toutes les 10 s tant que `enabled`), et de quoi l'allumer ou l'éteindre.
import { setSpotlight } from '@/lib/api'
import { spotlightsPoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'
import type { Spotlight } from '@/types'

const REFRESH_MS = 10_000

/** `spotlight` null : caméra sans projecteur, ou pas encore lu. Un projecteur injoignable (`on` null) ne change pas. */
export const useSpotlight = (apiKey: string, camera: string, enabled: boolean): { spotlight: Spotlight | null; toggle: () => void } => {
  const { data } = usePoll(spotlightsPoll, apiKey, REFRESH_MS, enabled)
  const spotlight = enabled && data ? (data.find((item) => item.camera === camera) ?? null) : null
  const toggle = () => {
    if (!spotlight || spotlight.on === null) return
    setSpotlight(apiKey, camera, !spotlight.on)
      .then((next) => spotlightsPoll.set(apiKey, (current) => current?.map((item) => (item.camera === next.camera ? next : item))))
      .catch(() => undefined)
  }
  return { spotlight, toggle }
}
