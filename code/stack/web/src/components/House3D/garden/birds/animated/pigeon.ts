import * as THREE from 'three'
import { createScript, type Span } from './script'
import type { Planner } from './types'

/** La marche : 0,8 s par cycle de l'animation (m/s). */
const MANNER = { slow: 1.35, takeoff: 0.6, land: 1, walk: 0.28, sweep: true }
/** Sur le fil : de 2 à 3 moments ; au sol : de 3 à 4 groupes, chacun de 3 à 4 fois « marcher (de `short` à `long` m) puis picorer », suivis d'autre chose. */
const WIRE = [2, 2]
const GROUND = { groups: 3, moreGroups: 2, steps: 3, moreSteps: 2, short: 0.15, long: 0.45 }
/** Dans l'animation pour picorer (s) : la tête descend, donne trois coups de bec en bas (`down` : la première fois, `again` : les suivantes), puis remonte (`up`). */
const PECK: Record<'down' | 'again' | 'up', Span> = { down: [0.8, 3.3], again: [1.1, 3.3], up: [3.3, 3.95] }
/** Il reste la tête en bas pour 2 à 3 séries de coups de bec. */
const BOUT = { least: 2, more: 2 }

/** La vie du pigeon ramier : posé sur le fil (il regarde, se repose), il descend dans l'herbe, y marche et picore, puis remonte sur le fil. */
export const pigeonPlan: Planner = (spots, draw) => {
  const { wire, grass } = spots
  if (!wire) return null
  const script = createScript('pigeon', MANNER, wire(), draw)
  const perch = (): void => {
    const moments = WIRE[0] + Math.floor(draw() * WIRE[1])
    for (let count = moments; count > 0; count -= 1) {
      if (draw() < 0.4) script.stay('idle', 10 + draw() * 12, 0.45, true)
      else script.stay('idle', 4 + draw() * 6)
      // Après le premier moment, il se retourne vers le jardin.
      if (count === moments) script.about()
    }
  }
  // La tête en bas pour plusieurs séries de coups de bec, puis relevée.
  const peck = (): void => {
    script.repeat('peck', PECK.down, 1)
    for (let more = BOUT.least + Math.floor(draw() * BOUT.more) - 1; more > 0; more -= 1) script.repeat('peck', PECK.again, 1)
    script.repeat('peck', PECK.up, 1)
  }
  // Au sol : il marche, il picore, il marche, il picore… puis fait autre chose (regarde, se repose un instant), et recommence.
  const feed = (): void => {
    let aim = draw() * 2 * Math.PI
    for (let group = GROUND.groups + Math.floor(draw() * GROUND.moreGroups); group > 0; group -= 1) {
      for (let count = GROUND.steps + Math.floor(draw() * GROUND.moreSteps); count > 0; count -= 1) {
        const next = spots.step(script.where().at, aim, THREE.MathUtils.lerp(GROUND.short, GROUND.long, draw()))
        if (next) {
          script.walk(next.to)
          aim = next.aim + (draw() - 0.5) * 1.2
        }
        peck()
      }
      if (draw() < 0.3) script.stay('idle', 5 + draw() * 4, 0.45, true)
      else script.stay('idle', 2 + draw() * 3)
    }
  }
  return script.plan(() => {
    perch()
    script.fly(grass())
    script.stay('idle', 1 + draw() * 2)
    feed()
    script.fly(wire())
  })
}
