// Qui regarde le direct de chaque caméra : chaque flux MJPEG ouvert (`/stream` de la WebApp, `/lan/stream/:camera` de la page invité du réseau) compte tant qu'il est ouvert.
// Sert au retour du zoom optique à ×1 quand plus personne ne regarde (`zoomIdleService.ts`). Rien n'est gardé sur le disque : l'API qui redémarre repart de zéro.

export const createLiveViewers = (now: () => number = Date.now) => {
  const open = new Map<string, number>()
  const leftAt = new Map<string, number>()
  return {
    /** Un direct de la caméra vient de s'ouvrir ; rend la fonction à appeler à sa fermeture (un second appel ne compte pas). */
    open: (camera: string): (() => void) => {
      open.set(camera, (open.get(camera) ?? 0) + 1)
      let closed = false
      return () => {
        if (closed) return
        closed = true
        const left = Number(open.get(camera)) - 1
        if (left > 0) open.set(camera, left)
        else open.delete(camera)
        leftAt.set(camera, now())
      }
    },
    /** Le nombre de directs ouverts de la caméra. */
    count: (camera: string): number => open.get(camera) ?? 0,
    /** L'instant (ms) où le dernier direct de la caméra s'est fermé ; null si personne ne l'a ouvert depuis le démarrage. */
    lastLeft: (camera: string): number | null => leftAt.get(camera) ?? null,
  }
}

export type LiveViewers = ReturnType<typeof createLiveViewers>
