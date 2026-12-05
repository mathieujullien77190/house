import { useCallback, useEffect, useState } from 'react'
import { fetchCables, putCables, type Cable } from './api'

/**
 * Les câbles dessinés dans la vue 3D de Home : lus une fois à l'ouverture, remplacés d'un coup à chaque ajout (`save`). Le changement se voit tout de suite ; si l'API refuse ou ne répond pas,
 * les câbles restent à l'écran jusqu'au rechargement (la démo n'a pas d'API des câbles).
 */
export const useCables = (apiKey: string): { cables: Cable[]; save: (cables: Cable[]) => void } => {
  const [cables, setCables] = useState<Cable[]>([])
  useEffect(() => {
    let cancelled = false
    fetchCables(apiKey)
      .then((list) => {
        if (!cancelled) setCables(list)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [apiKey])
  const save = useCallback(
    (next: Cable[]) => {
      setCables(next)
      putCables(apiKey, next).catch(() => undefined)
    },
    [apiKey],
  )
  return { cables, save }
}
