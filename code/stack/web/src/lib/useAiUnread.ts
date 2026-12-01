import { useEffect, useState } from 'react'
import { fetchAi } from '@/lib/api'
import { usePageVisible } from '@/lib/usePageVisible'
import type { AiState } from '@/types'

/** Jusqu'où le chat de Claude a été vu sur cet appareil (secondes depuis 1970). */
export const AI_SEEN_KEY = 'house-ai-seen'
/** La conversation relue toutes les 30 s pour le compteur (page visible seulement). */
const POLL_MS = 30000
/** Pendant que la fenêtre du chat est ouverte, « vu » avance toutes les 5 s. */
const SEEN_MS = 5000

const readSeen = (): number => {
  try {
    const value = Number(localStorage.getItem(AI_SEEN_KEY))
    return Number.isFinite(value) ? value : 0
  } catch {
    return 0
  }
}
const writeSeen = (at: number) => {
  try {
    localStorage.setItem(AI_SEEN_KEY, String(at))
  } catch {
    // Stockage refusé : le compteur repart de la mémoire de la page.
  }
}

/** Les réponses, alertes et récaps arrivés après `seen`. */
export const unreadOf = (state: AiState | null, seen: number): number =>
  state === null ? 0 : state.messages.filter((message) => message.role === 'assistant' && message.at > seen).length + (state.recaps ?? []).filter((recap) => recap.at > seen).length

/** Le nombre de messages du chat pas encore vus sur cet appareil ; `active` : la fenêtre est ouverte, tout est vu. */
export const useAiUnread = (apiKey: string, enabled: boolean, active: boolean): number => {
  const [state, setState] = useState<AiState | null>(null)
  const [seen, setSeen] = useState(readSeen)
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

  useEffect(() => {
    if (!active) return
    const mark = () => {
      const at = Math.floor(Date.now() / 1000)
      writeSeen(at)
      setSeen(at)
    }
    mark()
    const timer = window.setInterval(mark, SEEN_MS)
    return () => {
      window.clearInterval(timer)
      mark()
    }
  }, [active])

  return active ? 0 : unreadOf(state, seen)
}
