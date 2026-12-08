import type { ChartSeries } from '@house/ui'
import type { EnergyNode, EnergySource } from '@/types'
import type { RangeId } from './constants'

export interface EnergyChartProps {
  /** Change à chaque rafraîchissement demandé par la page : le graphique se recharge. */
  refreshTick: number
  /** L'arbre de la consommation (puissances du moment, énergie depuis le début) : le tableau sous le graphique le croise avec la période affichée. */
  tree: EnergyNode | null
}

/** Le total d'une source sur la période affichée. */
export interface SourceTotal {
  id: EnergySource
  label: string
  kwh: number
  cost: number
}

export interface EnergyChartUIProps {
  range: RangeId
  onRange: (range: RangeId) => void
  /** Les dates de la période choisie à la main (AAAA-MM-JJ). */
  from: string
  to: string
  onFrom: (day: string) => void
  onTo: (day: string) => void
  shown: EnergySource[]
  onToggle: (source: EnergySource) => void
  series: ChartSeries[]
  domain: { from: number; to: number }
  timeLabels: string[]
  /** La phrase sous le graphique (l'intervalle de moyenne). */
  note: string
  sum: { kwh: number; cost: number }
  tree: EnergyNode | null
  /** Par identifiant de source : sa consommation sur la période affichée. */
  period: Record<string, { kwh: number; cost: number }>
  periodLabel: string
}
