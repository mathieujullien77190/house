import { useState } from 'react'
import { setSpotlight } from '@/lib/api'
import { spotlightsPoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'
import type { Spotlight } from '@/types'
import { labelOf, POLL_MS } from './constants'
import type { CameraSpotlightsProps } from './types'
import CameraSpotlightsUI from './UI'

const NONE: Spotlight[] = []

/** Le projecteur (lumière blanche) des caméras qui en ont un, dans l'onglet Lumière : allumer, éteindre. Rien sans caméra à projecteur. */
const CameraSpotlights = ({ apiKey }: CameraSpotlightsProps) => {
  const { data: spotlights = NONE } = usePoll(spotlightsPoll, apiKey, POLL_MS)
  // La caméra dont la commande est en cours.
  const [busy, setBusy] = useState('')

  // L'interrupteur bouge tout de suite (partout dans la page) ; en cas d'échec, la caméra est dite injoignable jusqu'à la prochaine lecture.
  const change = (camera: string, on: boolean) => {
    setBusy(camera)
    const put = (state: boolean | null) => spotlightsPoll.set(apiKey, (current) => current?.map((item) => (item.camera === camera ? { ...item, on: state } : item)))
    put(on)
    setSpotlight(apiKey, camera, on)
      .then((next) => put(next.on))
      .catch(() => put(null))
      .finally(() => setBusy(''))
  }

  if (spotlights.length === 0) return null
  return (
    <CameraSpotlightsUI
      rows={spotlights.map((item) => ({ camera: item.camera, label: labelOf(item.camera, item.on !== null), on: item.on === true, disabled: item.on === null || busy === item.camera }))}
      onChange={change}
    />
  )
}

export default CameraSpotlights
