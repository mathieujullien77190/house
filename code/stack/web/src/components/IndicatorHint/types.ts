import type { ReactNode } from 'react'

export interface IndicatorHintProps {
  /** Ce que dit l'infobulle : ce que l'indicateur montre. */
  text: string
  /** Un clic fait cette action (allumer ou éteindre la lampe, la prise) au lieu d'ouvrir l'infobulle ; le texte reste en titre. */
  onClick?: () => void
  /** L'indicateur lui-même. */
  children: ReactNode
}
