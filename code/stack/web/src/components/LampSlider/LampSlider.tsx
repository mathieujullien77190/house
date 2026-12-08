import { useState } from 'react'
import { briOf, percentOf } from '@house/ui'
import UI from './UI'
import type { LampSliderProps } from './types'

/** Le curseur d'intensité d'une lampe, posé sur le direct d'une caméra : le pont n'est appelé qu'au relâchement. */
const LampSlider = ({ lamp, onBrightness }: LampSliderProps) => {
  const [draft, setDraft] = useState<number | null>(null)
  const commit = (percent: number) => {
    onBrightness(briOf(percent)).finally(() => setDraft(null))
  }
  return <UI percent={draft ?? percentOf(lamp.bri ?? 254)} onDraft={setDraft} onCommit={commit} />
}

export default LampSlider
