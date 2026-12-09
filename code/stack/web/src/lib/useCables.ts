import { useEffect, useState } from 'react'
import { fetchCables, type Cable } from './api'

/** Les câbles de la vue 3D de Home : lus une fois à l'ouverture (la démo n'a pas d'API des câbles). */
export const useCables = (apiKey: string): Cable[] => {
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
  return cables
}
