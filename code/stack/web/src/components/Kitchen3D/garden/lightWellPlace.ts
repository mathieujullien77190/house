import { BASE, REST } from '@/components/Kitchen3D/constants'
import { LOW } from './constants'
import { SITE } from './layout'

/**
 * La cour anglaise de la fenêtre de la cave (façade nord, sous la chambre d'invité) : son ouverture (repère du jardin, m) et sa profondeur.
 * `face` : le nu du soubassement ; la cour avance de `deep` vers le nord et fait `wide` de long ; son fond est 1 m sous la bande de béton.
 * Le sol (la bande de béton et la pelouse dessous) y est percé : `ground.ts` lit cette ouverture.
 */
export const LIGHT_WELL = (() => {
  const face = SITE.house[1] - BASE.setback
  const z = (REST.west + REST.guestEast) / 2
  const [wide, deep, wall] = [1.5, 0.5, 0.12]
  return { face, z, wide, deep, wall, ground: -LOW, floor: -LOW - 1, hole: { x0: face + 0.003, x1: face + deep, z0: z - wide / 2, z1: z + wide / 2 } }
})()
