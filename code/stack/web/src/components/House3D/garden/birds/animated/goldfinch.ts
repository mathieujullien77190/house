import { headingTo } from '@/components/House3D/garden/birds/flight'
import { bout } from './ground'
import { createScript, type Span } from './script'
import type { Planner } from './types'

const MANNER = { slow: 1.25, takeoff: 0, land: 0.42, walk: 0.1 }
/** Il picore doucement mais longtemps : le morceau de l'animation où la tête descend (s), joué au ralenti, de 4 à 7 fois. */
const PECK: Span = [2.9, 3.8]
const SLOW = { speed: 0.6, times: 4, more: 4 }
/** Avant de s'envoler : de 4 à 7 séries au sol. */
const BOUTS = [4, 4]
/** Où il va ensuite : la part des envols vers la mangeoire, puis vers son perchoir, le fil (le reste : plus loin dans l'herbe). */
const GOES = { feeder: 0.3, perch: 0.4 }
/** Dans le plateau, le saut pour avancer (m). */
const FORWARD = 0.015

/**
 * La vie du chardonneret, comme celle des moineaux : par terre, il avance d'un à trois sauts puis picore doucement et longtemps ; après quelques séries, il vole
 * sur le fil électrique ou plus loin dans l'herbe, s'y repose, chante parfois. De temps en temps, il va manger dans la mangeoire.
 */
export const goldfinchPlan: Planner = (spots, draw) => {
  // Son perchoir : le fil électrique, sinon un arbre proche (la pergola, un projet qu'on peut cacher, n'en est pas un).
  const { grass } = spots
  const perch = spots.wire ?? spots.tree
  if (!perch) return null
  const script = createScript('goldfinch', MANNER, grass(), draw)
  const peck = (): void => script.repeat('peck', PECK, SLOW.times + Math.floor(draw() * SLOW.more), SLOW.speed)
  const rest = (): void => {
    script.stay('idle', 1 + draw() * 2)
    script.stay('idle', 10 + draw() * 16, 0.45, true)
    if (draw() < 0.6) script.play(draw() < 0.6 ? 'sing' : 'lean')
    script.stay('idle', 1.5)
  }
  // Droit dans le plateau, dans l'axe de son vol : il picore, avance, picore encore.
  const feed = (): void => {
    const from = script.where().at
    const centre = spots.tray(0)
    const middle = centre.back.clone().lerp(centre.front, 0.5)
    const heading = headingTo(middle.x - from.x, middle.z - from.z)
    const { back, front } = spots.tray(heading)
    script.fly({ at: back, heading })
    peck()
    script.hop(front, FORWARD)
    peck()
  }
  let down = true
  return script.plan(() => {
    if (!down) {
      script.fly(grass())
      down = true
      return
    }
    for (let count = BOUTS[0] + Math.floor(draw() * BOUTS[1]); count > 0; count -= 1) bout(script, spots, draw, peck)
    const k = draw()
    if (k < GOES.feeder) {
      feed()
      down = false
      return
    }
    down = k >= GOES.feeder + GOES.perch
    script.fly(down ? grass() : perch())
    rest()
  })
}
