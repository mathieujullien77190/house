import { bout } from './ground'
import { createScript, type Span } from './script'
import type { Planner } from './types'

const MANNER = { slow: 1.25, takeoff: 0, land: 0.42, walk: 0.1 }
/** Dans l'animation pour picorer, le moment du coup de bec (s) : un ou deux après chaque saut. */
const PECK: Span = [2.15, 2.75]
const PECKS = 2
/** Avant de partir plus loin ou sur le fil : de 10 à 18 séries au sol. */
const BOUTS = [10, 9]

/**
 * La vie d'un moineau : par terre, il bouge souvent : au plus trois sauts de suite, un ou deux coups de bec après chacun ; de temps en temps il se penche,
 * regarde ou se repose ; après une dizaine de séries ou plus, il vole
 * (ailes battantes, vol plané, atterrissage) plus loin dans l'herbe ou sur le fil électrique, s'y met au repos, puis redescend ou repart.
 */
export const sparrowPlan: Planner = (spots, draw) => {
  // Son perchoir : le fil électrique, sinon un arbre proche (la pergola, un projet qu'on peut cacher, n'en est pas un).
  const { grass } = spots
  const perch = spots.wire ?? spots.tree
  if (!perch) return null
  const script = createScript('sparrow', MANNER, grass(), draw)
  const rest = (): void => {
    script.stay('idle', 1 + draw() * 2)
    script.stay('idle', 12 + draw() * 18, 0.45, true)
    if (draw() < 0.5) {
      script.play('lean')
      script.stay('idle', 6 + draw() * 10, 0.45, true)
    }
    script.stay('idle', 1.5)
  }
  const peck = (): void => script.repeat('peck', PECK, 1 + Math.floor(draw() * PECKS))
  let up = false
  return script.plan(() => {
    if (up) {
      script.fly(grass())
      up = false
      return
    }
    for (let count = BOUTS[0] + Math.floor(draw() * BOUTS[1]); count > 0; count -= 1) bout(script, spots, draw, peck, true)
    up = draw() < 0.55
    script.fly(up ? perch() : grass())
    rest()
  })
}
