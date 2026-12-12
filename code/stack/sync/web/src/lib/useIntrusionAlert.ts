import { useCallback, useEffect, useState } from 'react'
import { fetchIntrusionAlert, resetIntrusionAlert } from '@/lib/api'

/** Une relecture toutes les 15 s, comme le reste de la page. */
const POLL_MS = 15_000

/**
 * Le fond rouge d'une intrusion : lit le moment de la dernière intrusion non remise à zéro (`GET /api/intrusion-alert`) tant que la page est ouverte (`enabled`),
 * pose l'attribut `data-intrusion` sur la page (les couleurs de `@house/ui` passent alors le fond au rouge) et rend de quoi la remettre à zéro.
 */
export const useIntrusionAlert = (enabled: boolean) => {
  const [since, setSince] = useState<number | null>(null)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const load = () =>
      fetchIntrusionAlert()
        .then((alert) => {
          if (!cancelled) setSince(alert.since)
        })
        .catch(() => undefined)
    void load()
    const timer = setInterval(() => void load(), POLL_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [enabled])

  useEffect(() => {
    document.documentElement.toggleAttribute('data-intrusion', since !== null)
    return () => document.documentElement.removeAttribute('data-intrusion')
  }, [since])

  const reset = useCallback(() => {
    resetIntrusionAlert()
      .then((alert) => setSince(alert.since))
      .catch(() => undefined)
  }, [])

  return { since, reset }
}
