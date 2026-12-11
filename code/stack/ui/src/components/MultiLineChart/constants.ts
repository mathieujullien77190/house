export const WIDTH = 300
export const HEIGHT = 120
export const GRID = [0.25, 0.5, 0.75]
export const TICKS = [0, 0.5, 1]

export const WRAP_CLASS = 'mt-3 rounded-xl border border-line bg-card px-4 py-3'
export const BODY_CLASS = 'my-2 flex gap-2'
export const SCALE_CLASS = 'relative h-[7.5rem] w-14 shrink-0 text-[0.7rem] tabular-nums text-muted'
export const TICK_CLASS = 'absolute right-0 -translate-y-1/2'
export const SVG_CLASS = 'h-[7.5rem] min-w-0 flex-1'
/** Le graphique qui se zoome : plus haut, et ses gestes horizontaux ne font pas défiler la page (le défilement vertical reste au navigateur). */
export const ZOOM_SCALE_CLASS = 'relative h-[13rem] w-14 shrink-0 text-[0.7rem] tabular-nums text-muted'
export const ZOOM_SVG_CLASS = 'h-[13rem] min-w-0 flex-1 cursor-grab touch-pan-y select-none'
export const ZOOM_BAR_CLASS = 'flex items-center justify-between gap-2 pl-[4rem] text-[0.7rem] text-muted'
export const ZOOM_RESET_CLASS = 'cursor-pointer rounded-md border border-line bg-card px-2 py-0.5 text-[0.7rem] text-fg'
export const ZOOM_HINT = 'Pincez pour zoomer, glissez pour déplacer, double toucher pour revenir.'
export const ZOOM_RESET_LABEL = 'Tout voir'
export const TIME_CLASS = 'flex justify-between pl-[4rem] text-[0.7rem] text-muted'
export const GRID_CLASS = 'stroke-line'
export const LINE_CLASS = 'fill-none [vector-effect:non-scaling-stroke]'
export const LEGEND_CLASS = 'm-0 mt-2 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[0.8rem]'
export const LEGEND_ITEM_CLASS = 'flex items-center gap-1.5'
export const SWATCH_CLASS = 'inline-block h-0.5 w-4 rounded'
export const EMPTY_CLASS = 'm-0 py-6 text-center text-[0.85rem] text-muted'

/** L'échelle de droite : ses repères, la marge qu'elle prend sous le graphique, et le trait en pointillés de ses séries. */
export const RIGHT_SCALE_CLASS = 'relative h-[7.5rem] w-10 shrink-0 text-[0.7rem] tabular-nums text-muted'
export const ZOOM_RIGHT_SCALE_CLASS = 'relative h-[13rem] w-10 shrink-0 text-[0.7rem] tabular-nums text-muted'
export const RIGHT_TICK_CLASS = 'absolute left-0 -translate-y-1/2'
export const RIGHT_PAD_CLASS = 'pr-[3rem]'
export const RIGHT_DASH = '5 3'
export const DASH_SWATCH_CLASS = 'inline-block w-4 border-t-2 border-dashed'
export const BORDER_CLASS = {
  accent: 'border-accent',
  green: 'border-green',
  orange: 'border-orange',
  danger: 'border-danger',
  muted: 'border-muted',
  line: 'border-line',
  pink: 'border-pink',
  cyan: 'border-cyan',
  purple: 'border-purple',
} as const

/** Les classes complètes, pour que Tailwind les trouve. */
export const STROKE_CLASS = {
  accent: 'stroke-accent',
  green: 'stroke-green',
  orange: 'stroke-orange',
  danger: 'stroke-danger',
  muted: 'stroke-muted',
  line: 'stroke-line',
  pink: 'stroke-pink',
  cyan: 'stroke-cyan',
  purple: 'stroke-purple',
} as const
export const BG_CLASS = {
  accent: 'bg-accent',
  green: 'bg-green',
  orange: 'bg-orange',
  danger: 'bg-danger',
  muted: 'bg-muted',
  line: 'bg-line',
  pink: 'bg-pink',
  cyan: 'bg-cyan',
  purple: 'bg-purple',
} as const

/** Le trait posé d'un clic et sa ligne de lecture (la date exacte, puis la valeur de chaque courbe à cet instant). */
export const PICK_LINE_CLASS = 'stroke-fg [vector-effect:non-scaling-stroke]'
export const PICK_SVG_CLASS = 'cursor-crosshair'
export const PICK_ROW_CLASS = 'm-0 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 pl-[4rem] text-[0.75rem] tabular-nums'
export const PICK_DATE_CLASS = 'font-semibold'
export const PICK_VALUE_CLASS = 'flex items-center gap-1 text-muted'
export const PICK_HINT = 'Touchez le graphique pour lire une date.'
export const PICK_HINT_CLASS = 'm-0 pl-[4rem] text-[0.7rem] text-muted'
