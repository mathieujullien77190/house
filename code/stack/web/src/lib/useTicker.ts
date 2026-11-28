// Un compteur qui monte toutes les `ms` millisecondes tant que `enabled` ; 0 sinon (rien ne tourne).
import { useEffect, useState } from 'react'

export const useTicker = (ms: number, enabled: boolean): number => {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!enabled) return
    const timer = setInterval(() => setTick((current) => current + 1), ms)
    return () => clearInterval(timer)
  }, [ms, enabled])
  return enabled ? tick : 0
}
