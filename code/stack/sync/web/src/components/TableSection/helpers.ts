import type { Media } from '@/types'

/** Le média qu'une cellule désigne, s'il y en a un (chemin de clip ou d'image sur le disque backup). */
export const mediaOf = (column: string, value: unknown): Media | null => {
  if (typeof value !== 'string') return null
  if ((column === 'clip_path' || column === 'clip_web_path') && value.endsWith('.mp4')) return { path: value, kind: 'video' }
  if (column === 'path' && value.endsWith('.jpg')) return { path: value, kind: 'image' }
  return null
}

/** Un prix en euros, toujours arrondi à deux chiffres après la virgule (« 0,53 »). */
export const euroAmount = (euros: number): string => euros.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Un nombre à virgule : arrondi à 3 décimales pour l'affichage (« 47,734 ») ; la base garde la valeur entière. */
export const decimalText = (value: number): string => value.toLocaleString('fr-FR', { maximumFractionDigits: 3 })

/** Les colonnes dont la valeur est un horodatage, en secondes. */
export const isTimestamp = (column: string, value: unknown): value is number => typeof value === 'number' && column.endsWith('_at')

/** Les sommes d'une table à totaux (heating_log) en une phrase : « activé 35 min · 0,53 € » ; vide pour les autres tables. */
export const sumsText = (sums: Record<string, number> | undefined): string => {
  if (!sums || sums.minutes === undefined || sums.cost === undefined) return ''
  const hours = Math.floor(sums.minutes / 60)
  const duration = hours > 0 ? `${hours} h ${String(sums.minutes % 60).padStart(2, '0')}` : `${sums.minutes} min`
  const euros = euroAmount(sums.cost)
  return ` · activé ${duration} · ${euros} €`
}

/** Les valeurs d'une liste « 1812, 1807, … » avec leur instant (début + rang × pas), sans celles sous le seuil ; vide si la cellule n'est pas une liste. */
export const curvePoints = (value: unknown, start: unknown, stepSeconds: number, minimum: number): { x: number; y: number }[] => {
  if (typeof value !== 'string' || typeof start !== 'number') return []
  return value
    .split(',')
    .map((text, index) => ({ x: start + index * stepSeconds, y: Number(text) }))
    .filter((point) => Number.isFinite(point.y) && point.y > minimum)
}

/** « moyenne 1 812 W · de 1 784 à 1 909 W · 61 mesures » ; vide sans point. */
export const curveSummary = (points: { y: number }[], unit: string): string => {
  if (points.length === 0) return ''
  const values = points.map((point) => point.y)
  const whole = (watts: number): string => Math.round(watts).toLocaleString('fr-FR')
  const mean = values.reduce((sum, watts) => sum + watts, 0) / values.length
  return `moyenne ${whole(mean)}${unit} · de ${whole(Math.min(...values))} à ${whole(Math.max(...values))}${unit} · ${values.length} mesures`
}
