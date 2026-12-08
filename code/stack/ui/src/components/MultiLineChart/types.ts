import type { SliceTone } from '../PieChart'

export interface ChartPoint {
  /** L'abscisse (secondes depuis 1970). */
  x: number
  /** La valeur. */
  y: number
}

export interface ChartSeries {
  id: string
  label: string
  tone: SliceTone
  /** Les points, du plus ancien au plus récent. */
  points: ChartPoint[]
  /** Des bâtons à la place de la courbe : un trait vertical du bas du graphique jusqu'à la valeur de chaque point. */
  bars?: boolean
  /** `right` : la série se lit sur la seconde échelle, à droite, et se dessine en pointillés. */
  axis?: 'right'
}

export interface MultiLineChartProps {
  series: ChartSeries[]
  /** L'unité des repères de l'échelle verticale (« °C »). */
  unit?: string
  /** L'unité de l'échelle de droite (les séries `axis: 'right'`). */
  rightUnit?: string
  /** Un texte pour les lecteurs d'écran. */
  label: string
  /** Les bornes de l'échelle horizontale (secondes) ; par défaut, celles des points. */
  domain?: { from: number; to: number }
  /** Des repères répartis à égale distance sous l'échelle horizontale (du plus ancien au plus récent) ; prennent le pas sur `startLabel` et `endLabel`. */
  timeLabels?: string[]
  /** Le repère du bord gauche et du bord droit. */
  startLabel?: string
  endLabel?: string
  /** Le zoom au doigt (pincer, déplacer, double toucher ; molette et glisser à la souris) dans le sens du temps ; le graphique est aussi plus haut. */
  zoomable?: boolean
  /** Avec `zoomable` : un changement de cette clé (autre période, autres données) revient à la vue entière. */
  zoomKey?: string
  /** Un clic (ou un toucher) pose un trait vertical à cet instant : sa date exacte et la valeur de chaque courbe s'affichent sous le graphique. */
  pickable?: boolean
  /** Affiché quand aucune série n'a deux points. */
  emptyText: string
}
