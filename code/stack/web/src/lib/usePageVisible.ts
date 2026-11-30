// La page est-elle à l'écran ? Faux dans un onglet en arrière-plan, une fenêtre réduite ou un téléphone verrouillé (`document.hidden`), suivi par `visibilitychange`.
// Les sondages de l'API s'y arrêtent (`lib/sharedPoll.ts`) et les flux du direct (MJPEG) s'y coupent (`LiveTile`, `CameraCard`), puis reprennent au retour.
import { useSyncExternalStore } from 'react'

const subscribe = (listener: () => void): (() => void) => {
  document.addEventListener('visibilitychange', listener)
  return () => document.removeEventListener('visibilitychange', listener)
}

const isVisible = (): boolean => !document.hidden

export const usePageVisible = (): boolean => useSyncExternalStore(subscribe, isVisible, () => true)
