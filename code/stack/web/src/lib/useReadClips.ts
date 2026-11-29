// Les clips déjà lus : gardés par l'API (dans la base), pour tous les appareils (un clip lu sur le téléphone l'est aussi sur le PC).
// Chaque événement relu porte `read` ; un clip ouvert ici compte tout de suite comme lu, sans attendre la relecture suivante.
import { useCallback, useState } from 'react'
import { setClipRead } from '@/lib/api'
import type { EventRow } from '@/types'

export interface ReadClips {
  isRead: (id: string) => boolean
  markRead: (id: string) => void
}

export const useReadClips = (apiKey: string, events: EventRow[]): ReadClips => {
  // Les clips ouverts sur cet appareil depuis le chargement de la page.
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set())
  const markRead = useCallback(
    (id: string) => {
      // Déjà ouvert ici, ou déjà lu ailleurs : rien à envoyer.
      if (opened.has(id) || events.some((event) => event.id === id && event.read === true)) return
      setOpened((current) => new Set([...current, id]))
      void setClipRead(apiKey, id, true).catch(() => undefined)
    },
    [apiKey, events, opened],
  )
  const isRead = useCallback((id: string) => opened.has(id) || events.some((event) => event.id === id && event.read === true), [opened, events])
  return { isRead, markRead }
}
