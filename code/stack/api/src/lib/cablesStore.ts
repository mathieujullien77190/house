// Les câbles dessinés dans la vue 3D de Home (mode édition) : chacun part d'un point fixe et avance par pas ; l'API garde leurs sommets (table `house_state`, clé `cables`).
import type { DocStore } from './docStore.ts'

/** Un câble : son identifiant et ses sommets (x, y, z en mètres, repère de la scène). */
export interface Cable {
  id: string
  points: [number, number, number][]
}

export const MAX_CABLES = 200
export const MAX_POINTS = 2000
/** Les sommets restent dans la maison et son jardin (mètres, repère de la scène). */
export const MAX_COORDINATE = 100
const ID = /^[\w-]{1,40}$/

const isPoint = (value: unknown): value is [number, number, number] =>
  Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= MAX_COORDINATE)

/** Des câbles valables : au plus 200, chacun avec un identifiant et de 2 à 2000 sommets (arrondis au millimètre) ; les identifiants sont distincts. Null sinon. */
export const parseCables = (value: unknown): Cable[] | null => {
  if (!Array.isArray(value) || value.length > MAX_CABLES) return null
  const seen = new Set<string>()
  const cables: Cable[] = []
  for (const item of value) {
    if (typeof item !== 'object' || item === null) return null
    const { id, points } = item as { id?: unknown; points?: unknown }
    if (typeof id !== 'string' || !ID.test(id) || seen.has(id)) return null
    if (!Array.isArray(points) || points.length < 2 || points.length > MAX_POINTS || !points.every(isPoint)) return null
    seen.add(id)
    cables.push({ id, points: points.map(([x, y, z]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000, Math.round(z * 1000) / 1000]) })
  }
  return cables
}

export const createCablesStore = (file: DocStore) => ({
  /** Les câbles gardés ; aucun si le document manque ou est illisible. */
  get: (): Cable[] => {
    try {
      return parseCables(JSON.parse(file.read())) ?? []
    } catch {
      return []
    }
  },
  /** Remplace tous les câbles ; rend ce qui est gardé. */
  set: (cables: Cable[]): Cable[] => {
    file.write(JSON.stringify(cables))
    return cables
  },
})

export type CablesStore = ReturnType<typeof createCablesStore>
