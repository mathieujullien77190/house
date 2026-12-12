import type { AbsenceState, VacationState } from '@/types'

export interface HomeBarProps {
  apiKey: string
  /** Faux quand la Home est cachée (un autre onglet) : la barre ne relit plus l'API. Vrai par défaut. */
  active?: boolean
}

export interface HomeBarUIProps {
  /** Null tant que l'absence n'est pas lue (ou si l'API ne la donne pas) : son bouton n'est pas montré. */
  absence: AbsenceState | null
  /** Null tant que le mode vacances n'est pas lu : son état n'est pas montré. */
  vacation: VacationState | null
  /** Un ordre est en route : les boutons sont grisés. */
  busy: boolean
  /** Le texte du dernier ordre (« 3 lumières éteintes »), ou l'erreur ; vide sinon. */
  message: string
  onLightsOff: () => void
  onAbsence: () => void
}
