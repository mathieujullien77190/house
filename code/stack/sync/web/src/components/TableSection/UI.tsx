import type { ReactNode } from 'react'
import { Button, StackedDate } from '@house/ui'
import { splitSeconds } from '@/lib/format'
import type { Cell, Media } from '@/types'
import { BADGE_CLASS, CAMERA_CLASS, IP_CLASS, KIND_LABELS, LINK_CLASS, MEDIA_CLASS, MUTED_CLASS, NULL_TEXT, OPEN_LABEL, RESULT_CLASSES, RESULT_LABELS } from './constants'
import { decimalText, euroAmount, isTimestamp, mediaOf } from './helpers'

/** Une cellule : les médias deviennent un bouton, les adresses des liens, les horodatages une date (sans le nombre de secondes), les étiquettes des pastilles. */
export const renderCell = (column: string, value: Cell, onOpen: (media: Media) => void): ReactNode => {
  if (value === null || value === undefined) return <i className={MUTED_CLASS}>{NULL_TEXT}</i>
  const media = mediaOf(column, value)
  if (media) {
    return (
      <span className={MEDIA_CLASS}>
        <span>{media.path}</span>
        <Button onClick={() => onOpen(media)}>{OPEN_LABEL}</Button>
      </span>
    )
  }
  if (isTimestamp(column, value)) {
    return <StackedDate {...splitSeconds(value)} />
  }
  if (column === 'url' && typeof value === 'string') {
    return (
      <a href={value} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
        {value}
      </a>
    )
  }
  if ((column === 'cost' || column === 'cost_estimated') && typeof value === 'number') return euroAmount(value)
  // `opening_log` : la base garde 1 ou 0, la page dit vrai ou faux.
  if ((column === 'open' || column === 'away') && [0, 1].includes(Number(value))) return String(Number(value) === 1)
  if (column === 'label') return <span className={BADGE_CLASS}>{value}</span>
  // Le journal des analyses de Claude (`claude_scans`) : le résultat en pastille de couleur, la catégorie vue en icône et en mots.
  if (column === 'result' && typeof value === 'string') return <span className={RESULT_CLASSES[value] ?? BADGE_CLASS}>{RESULT_LABELS[value] ?? value}</span>
  if (column === 'kind' && typeof value === 'string') return KIND_LABELS[value] ?? value
  if (column === 'camera') return <span className={CAMERA_CLASS}>{value}</span>
  if (column === 'ip' || column === 'id') return <span className={IP_CLASS}>{value}</span>
  if (typeof value === 'number' && !Number.isInteger(value)) return decimalText(value)
  return String(value)
}
