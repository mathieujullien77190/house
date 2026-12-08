import { headingTo } from '@/components/House3D/garden/birds/flight'
import { bout } from './ground'
import { createScript, type Span } from './script'
import type { Planner } from './types'

const MANNER = { slow: 1.25, takeoff: 0, land: 0.42, walk: 0.1, swoop: true, stoop: true }
/** Le morceau de l'animation où la tête plonge (s), pour des coups de bec francs, 2 ou 3 fois (un côté puis l'autre). */
const PECK: Span = [3, 3.9]
const SERIES = { speed: 1.1, times: 2, more: 2 }
/** Avant de s'envoler : de 4 à 7 séries au sol. */
const BOUTS = [4, 4]
/** Où il va ensuite : la part des envols vers la mangeoire, puis vers son perchoir, le fil (le reste : plus loin dans l'herbe). */
const GOES = { feeder: 0.3, perch: 0.4 }
/** Dans le plateau, le saut pour avancer (m). */
const FORWARD = 0.015

/**
 * La vie du chardonneret, comme celle des moineaux : par terre, il avance de trois à dix sauts puis picore ; après quelques séries, il vole
 * sur le fil électrique ou plus loin dans l'herbe, s'y repose, chante parfois. De temps en temps, il va manger dans la mangeoire.
 */
export const goldfinchPlan: Planner = (spots, draw) => {
  // Son seul perchoir : le fil électrique.
  const { grass, wire: perch } = spots
  if (!perch) return null
  const script = createScript('goldfinch', MANNER, grass(), draw)
  const peck = (): void => script.repeat('peck', PECK, SERIES.times + Math.floor(draw() * SERIES.more), SERIES.speed)
  // `wired` : posé sur le fil, face au voisin ; il finit par se retourner d'un saut vers le jardin, d'où il redescendra.
  const rest = (wired: boolean): void => {
    script.stay('idle', 4 + draw() * 4)
    script.stay('idle', 10 + draw() * 16, 0.45, true)
    if (wired) script.about()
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
    // Un seul palier pour entrer dans la mangeoire.
    script.fly({ at: back, heading }, 1)
    peck()
    script.hop(front, FORWARD)
    peck()
  }
  let down = true
  // Il est dans la mangeoire : de si près, il descend sans paliers.
  let fed = false
  return script.plan(() => {
    if (!down) {
      script.fly(grass(), fed ? 0 : undefined)
      fed = false
      down = true
      return
    }
    for (let count = BOUTS[0] + Math.floor(draw() * BOUTS[1]); count > 0; count -= 1) bout(script, spots, draw, peck)
    const k = draw()
    if (k < GOES.feeder) {
      feed()
      down = false
      fed = true
      return
    }
    down = k >= GOES.feeder + GOES.perch
    script.fly(down ? grass() : perch())
    rest(!down)
  })
}
