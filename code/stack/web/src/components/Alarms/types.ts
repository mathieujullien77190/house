import type { AlarmsState } from '@/types'

export interface AlarmsProps {
  apiKey: string
}

/** Une ligne de la liste : un créneau et son état. */
export interface SlotRow {
  time: string
  on: boolean
}

export interface AlarmsUIProps {
  /** Null tant que rien n'est lu. */
  state: AlarmsState | null
  error: string
  /** Un ordre d'essai est en route : le bouton d'essai est grisé. */
  busy: boolean
  onSlotOn: (time: string, on: boolean) => void
  /** Fait sonner l'enceinte pour un essai, ou l'arrête. */
  onRing: () => void
  onStop: () => void
}
