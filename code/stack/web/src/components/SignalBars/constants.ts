import type { SignalLevel } from '@/lib/wifiSignal'

export const WRAP_CLASS = 'inline-flex items-center gap-2 whitespace-nowrap'
export const BARS_CLASS = 'inline-flex h-3.5 items-end gap-0.5'
/** Les trois barres, de la plus courte à la plus haute. */
export const BAR_HEIGHTS = ['h-1.5', 'h-2.5', 'h-3.5']
export const BAR_CLASS = 'w-1 rounded-sm'
/** La couleur d'une barre allumée selon le niveau ; une barre éteinte est grise et pâle. */
export const LIT_CLASS: Record<SignalLevel, string> = { good: 'bg-green', medium: 'bg-orange', weak: 'bg-danger', unknown: 'bg-muted' }
export const DIM_CLASS = 'bg-muted opacity-40'
export const VALUE_CLASS = 'tabular-nums'
export const UNIT = 'dBm'
export const LEVEL_LABELS: Record<SignalLevel, string> = {
  good: 'signal bon',
  medium: 'signal moyen',
  weak: 'signal faible',
  unknown: 'signal inconnu',
}
