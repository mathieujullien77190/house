import type { EventRow } from '@/types'

export const eventsOf = (events: EventRow[], camera: string): EventRow[] => events.filter((event) => event.camera === camera)

/**
 * La caméra suivante (`step` 1) ou précédente (`step` -1) de `current` dans l'ordre de la mosaïque, **sans celles de `skipped`** (le salon : une carte sans enregistreur, hors de la navigation).
 * `undefined` s'il n'y en a pas d'autre.
 */
export const neighbour = (cameras: { name: string }[], current: { name: string }, step: 1 | -1, skipped: string[]): string | undefined => {
  const start = cameras.findIndex((camera) => camera.name === current.name)
  for (let offset = 1; offset <= cameras.length; offset++) {
    const name = cameras[(((start + step * offset) % cameras.length) + cameras.length) % cameras.length]?.name
    if (name !== undefined && name !== current.name && !skipped.includes(name)) return name
  }
  return undefined
}
