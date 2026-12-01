import type { WireColor, WiringPartTone } from './types'

/** Les couleurs réelles des fils, les mêmes en clair et en sombre (un fil rouge reste rouge). Une classe par propriété. */
export const WIRE_STROKE: Record<WireColor, string> = {
  red: 'stroke-[#e5534b]',
  black: 'stroke-[#2b2f36]',
  brown: 'stroke-[#8a5a3b]',
  orange: 'stroke-[#e08a1e]',
  yellow: 'stroke-[#e2c21b]',
  blue: 'stroke-[#2f7de1]',
  green: 'stroke-[#1f9d6b]',
  purple: 'stroke-[#7a4fd6]',
  white: 'stroke-[#d9dde3]',
  grey: 'stroke-[#7d8794]',
}

export const PIN_FILL: Record<WireColor, string> = {
  red: 'fill-[#e5534b]',
  black: 'fill-[#2b2f36]',
  brown: 'fill-[#8a5a3b]',
  orange: 'fill-[#e08a1e]',
  yellow: 'fill-[#e2c21b]',
  blue: 'fill-[#2f7de1]',
  green: 'fill-[#1f9d6b]',
  purple: 'fill-[#7a4fd6]',
  white: 'fill-[#d9dde3]',
  grey: 'fill-[#7d8794]',
}

export const PART_CLASS: Record<WiringPartTone, string> = {
  board: 'fill-green/10 stroke-green stroke-2',
  module: 'fill-accent/10 stroke-accent stroke-2',
  device: 'fill-card stroke-fg stroke-2',
  power: 'fill-orange/10 stroke-orange stroke-2',
  dashed: 'fill-card stroke-muted stroke-2 [stroke-dasharray:6_4]',
}

export const WIRE_CLASS = 'fill-none stroke-3 [stroke-linejoin:round] [stroke-linecap:round]'
/** Le liseré de la broche : on la voit aussi sur une carte de la même couleur. */
export const PIN_CLASS = 'stroke-card stroke-[1.5]'
export const PIN_RADIUS = 5
export const PIN_LABEL_GAP = 9
export const PART_TITLE_CLASS = 'fill-fg text-[13px] font-semibold'
export const PART_LINE_CLASS = 'fill-muted text-[11px]'
export const PIN_LABEL_CLASS = 'fill-fg font-mono text-[11px]'
export const NOTE_CLASS = 'fill-muted text-[11px]'
export const TITLE_OFFSET = 20
export const LINE_STEP = 16
/** Les schémas de câblage défilent dans leur bloc sur téléphone. */
export const SCROLL_CLASS = 'overflow-x-auto rounded-lg border border-line bg-bg'
export const SVG_CLASS = 'h-auto w-full min-w-[640px] lg:min-w-0'
