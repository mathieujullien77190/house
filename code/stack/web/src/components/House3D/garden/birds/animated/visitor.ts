import { headingTo } from '@/components/House3D/garden/birds/flight'
import { createScript, type Span } from './script'
import type { AnimatedKind, Planner } from './types'

const MANNER = { slow: 1.2, takeoff: 0, land: 0.42, walk: 0.1, swoop: true }
/** Dans l'animation pour picorer, le moment du coup de bec (s) : répété, la mésange mange sans attendre. */
const PECK: Span = [2.15, 2.75]
/** À la mangeoire, entre ses deux repas : le saut pour avancer (m). */
const FORWARD = 0.015
/** Chaque fois, de 1 à `PECKS` coups de bec, au hasard. */
const PECKS = 3
/** À l'écart, entre deux repas : de 4 à 6 moments (environ trois quarts de minute). */
const AWAY = { moments: 4, more: 3 }

/**
 * La vie d'une mésange : elle se pose dans le plateau de la mangeoire, donne un à trois coups de bec aussitôt, avance, fait demi-tour ou les deux (sans sauter
 * de côté), de nouveau un à trois coups de bec, puis s'en va sur le fil électrique, y attend longtemps (regarde, se penche, se
 * repose) et revient.
 */
export const visitorPlan =
  (kind: AnimatedKind): Planner =>
  (spots, draw) => {
    const perch = spots.wire
    if (!perch) return null
    const script = createScript(kind, MANNER, perch(), draw)
    const wait = (): void => {
      script.stay('idle', 4 + draw() * 5)
      const moments = AWAY.moments + Math.floor(draw() * AWAY.more)
      for (let count = moments; count > 0; count -= 1) {
        const k = draw()
        if (k < 0.5) script.play('lean', 2)
        else if (k < 0.75) script.stay('idle', 7 + draw() * 8, 0.45, true)
        else script.stay('idle', 2 + draw() * 5)
        // Après le premier moment, il se retourne sur place vers le jardin, d'où il redescendra.
        if (count === moments) script.about()
      }
    }
    const feed = (): void => {
      // Droit dans le plateau, dans l'axe de son vol.
      const from = script.where().at
      const centre = spots.tray(0)
      const middle = centre.back.clone().lerp(centre.front, 0.5)
      const heading = headingTo(middle.x - from.x, middle.z - from.z)
      const { back, front } = spots.tray(heading)
      const peck = (): void => script.repeat('peck', PECK, 1 + Math.floor(draw() * PECKS))
      script.fly({ at: back, heading })
      peck()
      const k = draw()
      if (k < 2 / 3) script.hop(front, FORWARD)
      if (k >= 1 / 3) script.turn(script.where().heading + Math.PI)
      peck()
    }
    return script.plan(() => {
      wait()
      feed()
      script.fly(perch())
    })
  }
