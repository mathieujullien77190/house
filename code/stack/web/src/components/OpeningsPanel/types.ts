import type { Opening } from '@/types'

export interface OpeningsPanelProps {
  apiKey: string
}

export interface Row extends Opening {
  state: string
}

export interface UIProps {
  summary: string
  note: string | null
  rows: Row[]
  pairing: string | null
  alerting: boolean
  onPair: (id: string) => void
  onCancel: () => void
}
