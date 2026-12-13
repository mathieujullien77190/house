import type { Opening, ZigbeeState } from '@/types'
import { CLOSED_TEXT, OPEN_TEXT, TITLE, UNPAIRED_TEXT, WAITING_TEXT } from './constants'

/** L'état d'un emplacement en clair, avec la pile quand elle est connue. */
export const stateOf = ({ paired, open, battery }: Opening): string => {
  if (open === null) return paired ? WAITING_TEXT : UNPAIRED_TEXT
  const text = open ? OPEN_TEXT : CLOSED_TEXT
  return battery === null ? text : `${text} · ${battery} %`
}

/** Le titre : le nombre de capteurs associés et d'ouvertures. */
export const summaryOf = ({ openings }: ZigbeeState): string => {
  const paired = openings.filter((opening) => opening.paired).length
  const open = openings.filter((opening) => opening.open === true).length
  return `${TITLE} · ${paired}/${openings.length} associés${open > 0 ? ` · ${open} ouvert${open > 1 ? 's' : ''}` : ''}`
}
