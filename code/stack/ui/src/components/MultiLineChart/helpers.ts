import { HEIGHT, WIDTH } from './constants'
import type { ChartSeries } from './types'

export interface Extent {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

/** Les bornes de toutes les séries qui ont au moins deux points ; null s'il n'y en a aucune. L'échelle verticale s'arrondit aux degrés entiers, avec au moins 1 d'écart. */
export const extentOf = (series: ChartSeries[], domain?: { from: number; to: number }): Extent | null => {
  const drawn = series.filter((s) => s.points.length >= 2)
  if (drawn.length === 0) return null
  const xs = drawn.flatMap((s) => s.points.map((p) => p.x))
  const ys = drawn.flatMap((s) => s.points.map((p) => p.y))
  const minY = Math.floor(Math.min(...ys))
  const maxY = Math.max(Math.ceil(Math.max(...ys)), minY + 1)
  return { minX: domain?.from ?? Math.min(...xs), maxX: domain?.to ?? Math.max(...xs), minY, maxY }
}

/** Le tracé d'une série dans le cadre ; vide si elle a moins de deux points. */
export const pathOf = (series: ChartSeries, extent: Extent): string => {
  if (series.points.length < 2) return ''
  const width = extent.maxX - extent.minX || 1
  const height = extent.maxY - extent.minY
  const points = series.points.map((p) => `${(((p.x - extent.minX) / width) * WIDTH).toFixed(1)},${(HEIGHT - ((p.y - extent.minY) / height) * HEIGHT).toFixed(1)}`)
  return `M${points.join(' L')}`
}

/** Les bâtons d'une série : un trait vertical par point, du bas du cadre à sa valeur. */
export const barsOf = (series: ChartSeries, extent: Extent): string => {
  const width = extent.maxX - extent.minX || 1
  const height = extent.maxY - extent.minY
  return series.points
    .filter((p) => p.x >= extent.minX && p.x <= extent.maxX)
    .map((p) => `M${(((p.x - extent.minX) / width) * WIDTH).toFixed(1)},${HEIGHT} V${(HEIGHT - ((p.y - extent.minY) / height) * HEIGHT).toFixed(1)}`)
    .join(' ')
}

/** Un repère de l'échelle : la valeur arrondie et son unité (« 12 °C »). */
export const formatTick = (value: number, unit: string): string => `${Math.round(value)}${unit ? ` ${unit}` : ''}`

/** L'étendue vue à travers une fenêtre de zoom (`start` et `span` en fractions de l'étendue complète) : l'échelle verticale se resserre sur les points visibles (toute l'étendue s'il n'y en a pas). */
export const zoomedExtent = (series: ChartSeries[], full: Extent, view: { start: number; span: number }): Extent => {
  if (view.span >= 1) return full
  const width = full.maxX - full.minX
  const minX = full.minX + view.start * width
  const maxX = minX + view.span * width
  const ys = series.filter((s) => s.points.length >= 2).flatMap((s) => s.points.filter((p) => p.x >= minX && p.x <= maxX).map((p) => p.y))
  if (ys.length === 0) return { ...full, minX, maxX }
  const minY = Math.floor(Math.min(...ys))
  return { minX, maxX, minY, maxY: Math.max(Math.ceil(Math.max(...ys)), minY + 1) }
}

/** Le repère d'un bord du graphique zoomé : « 07/12 20:53 », avec les secondes quand la fenêtre fait moins d'une heure. */
export const formatEdge = (seconds: number, spanSeconds: number): string =>
  new Date(seconds * 1000).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', ...(spanSeconds < 3600 ? { second: '2-digit' } : {}) })

/** La valeur d'une courbe à l'instant `x`, entre ses deux points voisins ; null hors de la courbe. */
export const valueAt = (series: ChartSeries, x: number): number | null => {
  const after = series.points.findIndex((p) => p.x >= x)
  if (after < 0) return null
  const right = series.points[after]
  if (right.x === x || after === 0) return right.x === x ? right.y : null
  const left = series.points[after - 1]
  return left.y + ((right.y - left.y) * (x - left.x)) / (right.x - left.x)
}

/** La date exacte du trait : « lundi 07/12/2026 20:53:10 ». */
export const formatPicked = (seconds: number): string =>
  new Date(seconds * 1000).toLocaleString('fr-FR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })
