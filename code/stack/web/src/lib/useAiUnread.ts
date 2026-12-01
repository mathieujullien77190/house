import { useEffect, useState } from 'react'
import { fetchAi, markAiSeen } from '@/lib/api'
import { usePageVisible } from '@/lib/usePageVisible'
import type { AiState } from '@/types'

/** La conversation relue toutes les 30 s pour le compteur (page visible seulement). */
const POLL_MS = 30000
/** Pendant que la fenêtre du chat est ouverte, « vu » avance toutes les 5 s. */
const SEEN_MS = 5000

/** Les réponses, alertes et récaps arrivés après `seen`. */
export const unreadOf = (state: AiState | null, seen: number): number =>
  state === null ? 0 : state.messages.filter((message) => message.role === 'assistant' && message.at > seen).length + (state.recaps ?? []).filter((recap) => recap.at > seen).length

/**
 * Le nombre de messages du chat pas encore vus, **tous appareils confondus** : « vu jusqu'où » (`seenAt`) est gardé par l'API, dans la conversation, donc un chat
 * ouvert sur le téléphone remet aussi la pastille du PC à zéro (au plus 30 s plus tard, à la relecture). `active` : la fenêtre est ouverte, tout est vu.
 */
export const useAiUnread = (apiKey: string, enabled: boolean, active: boolean): number => {
  const [state, setState] = useState<AiState | null>(null)
  const visible = usePageVisible()

  useEffect(() => {
    if (!enabled || !visible) return
    let cancelled = false
    const read = () =>
      fetchAi(apiKey).then(
        (next) => {
          if (!cancelled) setState(next)
        },
        () => undefined,
      )
    read()
    const timer = window.setInterval(read, POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [apiKey, enabled, visible])

  // Fenêtre ouverte : l'API note « vu » à l'ouverture, toutes les 5 s et à la fermeture ; la réponse met à jour le compteur local sans attendre la relecture.
  useEffect(() => {
    if (!active) return
    const mark = () =>
      markAiSeen(apiKey).then(
        (seenAt) => setState((current) => current && { ...current, seenAt }),
        () => undefined,
      )
    void mark()
    const timer = window.setInterval(() => void mark(), SEEN_MS)
    return () => {
      window.clearInterval(timer)
      void mark()
    }
  }, [apiKey, active])

  return active ? 0 : unreadOf(state, state?.seenAt ?? 0)
}
