import { useEffect } from 'react'
import { fetchIntrusionAlert } from '@/lib/api'
import { usePageVisible } from '@/lib/usePageVisible'

/** Une relecture toutes les 15 s (page visible seulement). */
const POLL_MS = 15000

/**
 * Le fond rouge d'une intrusion : tant que la page est ouverte (`enabled`), relit le moment de la dernière intrusion non remise à zéro (`GET /intrusion/alert`) et pose l'attribut
 * `data-intrusion` sur la page : les couleurs de `@house/ui` passent alors le fond au rouge. La remise à zéro se fait dans les réglages de House Sync.
 */
export const useIntrusionAlert = (apiKey: string, enabled: boolean): void => {
  const visible = usePageVisible()

  useEffect(() => {
    if (!enabled || !visible) return
    let cancelled = false
    const read = () =>
      fetchIntrusionAlert(apiKey).then(
        (alert) => {
          if (!cancelled) document.documentElement.toggleAttribute('data-intrusion', alert.since !== null)
        },
        () => undefined,
      )
    void read()
    const timer = setInterval(() => void read(), POLL_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [apiKey, enabled, visible])

  // Page quittée ou clé retirée : le fond redevient normal.
  useEffect(() => () => document.documentElement.removeAttribute('data-intrusion'), [])
}
