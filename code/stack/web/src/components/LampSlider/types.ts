import type { HueLight } from '@/types'

export interface LampSliderProps {
  lamp: HueLight
  /** Règle la luminosité de la lampe (1 à 254) ; tenue une fois le pont à jour. */
  onBrightness: (bri: number) => Promise<void>
}

export interface LampSliderUIProps {
  percent: number
  onDraft: (percent: number) => void
  onCommit: (percent: number) => void
}
