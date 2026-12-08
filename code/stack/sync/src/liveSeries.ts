// La vue « Instant » du graphique de consommation : à chaque tour de relevés (une fois par minute), la dernière puissance connue de chaque source est gardée
// en mémoire pendant une heure. Rien n'est écrit dans la base : après un redémarrage, la courbe repart de zéro point. Une source sans mesure n'a pas de point.
import type { EnergySource } from './energySeries.ts'

/** La durée gardée (secondes). */
export const LIVE_SECONDS = 3600

export interface LivePoint {
  source: EnergySource
  /** Secondes depuis 1970. */
  at: number
  watts: number
}

/** Ce que les relevés gardent en mémoire : un nombre, ou une puissance par appareil. */
export type LiveReaders = Record<EnergySource, () => number | null | Map<string, number>>

/** La puissance d'une source : la somme de ses appareils ; null sans aucune mesure. */
const wattsOf = (value: number | null | Map<string, number>): number | null => {
  if (!(value instanceof Map)) return value
  return value.size > 0 ? [...value.values()].reduce((sum, watts) => sum + watts, 0) : null
}

export const createLiveSeries = (readers: LiveReaders, now: () => number) => {
  let points: LivePoint[] = []
  const record = (): void => {
    const at = Math.floor(now() / 1000)
    points = points.filter((point) => point.at > at - LIVE_SECONDS)
    for (const source of Object.keys(readers) as EnergySource[]) {
      const watts = wattsOf(readers[source]())
      if (watts !== null) points.push({ source, at, watts })
    }
  }
  const read = (): LivePoint[] => [...points]
  return { record, read }
}
