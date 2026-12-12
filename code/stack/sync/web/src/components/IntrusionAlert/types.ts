export interface IntrusionAlertProps {
  /** Le moment (secondes depuis 1970) de la dernière intrusion non remise à zéro ; null : aucune. */
  since: number | null
  onReset: () => void
}

export interface IntrusionAlertUIProps {
  text: string
  resettable: boolean
  onReset: () => void
}
