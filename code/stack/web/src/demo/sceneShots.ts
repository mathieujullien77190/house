// Les vues 3D des caméras pour la démo : la vue 3D (Home) photographie ce que voit chaque caméra de la scène (`House3D/tv.ts`, `shoot`)
// et les range ici ; le direct de la démo (`media.ts`) les montre à la place de l'image fictive, dès qu'elles existent.

let shots: Readonly<Record<string, string>> = {}
let version = 0
const listeners = new Set<() => void>()

/** La dernière vue d'une caméra (adresse `data:` JPEG), ou null tant que la vue 3D ne l'a pas prise. */
export const shotOf = (camera: string): string | null => shots[camera] ?? null

/** Les nouvelles vues de la scène : remplacent les anciennes, et les directs de la démo se redessinent. */
export const publishShots = (next: Record<string, string>): void => {
  if (Object.keys(next).length === 0) return
  shots = { ...shots, ...next }
  version += 1
  for (const listener of listeners) listener()
}

/** Pour `useSyncExternalStore` : change à chaque nouvelle série de vues. */
export const shotsVersion = (): number => version

export const subscribeShots = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
