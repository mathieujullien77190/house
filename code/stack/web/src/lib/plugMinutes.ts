// La durée du chauffage réglée dans l'onglet Volière (curseur), gardée sur l'appareil : un clic sur le chauffage ailleurs (vue caméra, vue 3D) l'allume pendant cette durée.
import { TIMER_DEFAULT, TIMER_MAX, TIMER_MIN } from '@/components/PlugPanel/constants'

const STORAGE_KEY = 'house-plug-minutes'

/** La durée gardée (minutes), ou celle par défaut si rien n'est gardé, si c'est illisible ou hors du curseur. */
export const readPlugMinutes = (): number => {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY))
    return Number.isInteger(saved) && saved >= TIMER_MIN && saved <= TIMER_MAX ? saved : TIMER_DEFAULT
  } catch {
    return TIMER_DEFAULT
  }
}

export const savePlugMinutes = (minutes: number): void => {
  try {
    localStorage.setItem(STORAGE_KEY, String(minutes))
  } catch {
    // Stockage refusé (navigation privée) : la durée vaut pour cette page seulement.
  }
}
