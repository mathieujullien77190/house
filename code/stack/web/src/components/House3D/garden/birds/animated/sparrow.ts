import { bout } from './ground'
import { createScript, type Span } from './script'
import type { Planner } from './types'

const MANNER = { slow: 1.25, takeoff: 0, land: 0.42, walk: 0.1, swoop: true, stoop: true }
/** Dans l'animation pour picorer, le moment où la tête plonge (s), pour un coup de bec franc : de un à trois à la suite. */
const PECK: Span = [3, 3.9]
const PECK_SPEED = 1.1
const PECKS = 3
/** Avant de partir plus loin ou sur le fil : de 4 à 7 séries au sol. */
const BOUTS = [4, 4]

/**
 * La vie d'un moineau : par terre, il ne fait que sautiller (trois à dix sauts de suite) et picorer (un à trois coups de bec) ; après
 * quelques séries, il vole (ailes battantes, vol plané, atterrissage) plus loin dans l'herbe ou sur le fil électrique. Sur le fil seulement, il se
 * repose, se penche, se retourne, puis redescend.
 */
// (Ses vols n'ont pas de paliers : `fly(…, 0)`.)
export const sparrowPlan: Planner = (spots, draw) => {
  // Son seul perchoir : le fil électrique.
  const { grass, wire: perch } = spots
  if (!perch) return null
  const script = createScript('sparrow', MANNER, grass(), draw)
  // Sur le fil : il se repose face au voisin, puis se retourne sur place vers le jardin, d'où il redescendra.
  const rest = (): void => {
    script.stay('idle', 4 + draw() * 4)
    script.stay('idle', 12 + draw() * 18, 0.45, true)
    script.about()
    if (draw() < 0.5) {
      script.play('lean')
      script.stay('idle', 6 + draw() * 10, 0.45, true)
    }
    script.stay('idle', 2 + draw() * 3)
  }
  const peck = (): void => script.repeat('peck', PECK, 1 + Math.floor(draw() * PECKS), PECK_SPEED)
  let up = false
  return script.plan(() => {
    if (up) {
      script.fly(grass(), 0)
      up = false
      return
    }
    for (let count = BOUTS[0] + Math.floor(draw() * BOUTS[1]); count > 0; count -= 1) bout(script, spots, draw, peck, false)
    up = draw() < 0.55
    script.fly(up ? perch() : grass(), 0)
    if (up) rest()
  })
}
