import type { Script } from './script'
import type { Spots } from './spots'

/** De `least` à `most` sauts de suite avant de picorer ; la longueur d'un saut (m) et sa hauteur (m). */
const HOP = { least: 3, most: 10, short: 0.07, long: 0.13, high: 0.025 }
/** Après avoir picoré, de temps en temps autre chose : il se penche (`lean`), regarde autour de lui (`look`) ou se repose un peu (`rest`) : la part des séries. */
const THEN = { lean: 0.12, look: 0.1, rest: 0.08 }

/** Une série au sol d'un petit passereau : trois à dix sauts dans la même direction (à peu près), puis il picore (`peck`, à sa façon) ; `idles` : il fait parfois autre chose ensuite. */
export const bout = (script: Script, spots: Spots, draw: () => number, peck: () => void, idles = true): void => {
  let aim = draw() * 2 * Math.PI
  for (let hops = HOP.least + Math.floor(draw() * (HOP.most - HOP.least + 1)); hops > 0; hops -= 1) {
    const next = spots.step(script.where().at, aim, HOP.short + draw() * (HOP.long - HOP.short))
    if (!next) break
    script.hop(next.to, HOP.high)
    aim = next.aim + (draw() - 0.5) * 0.7
  }
  peck()
  if (!idles) return
  const k = draw()
  if (k < THEN.lean) script.play('lean')
  else if (k < THEN.lean + THEN.look) script.stay('idle', 1.5 + draw() * 2.5)
  else if (k < THEN.lean + THEN.look + THEN.rest) script.stay('idle', 4 + draw() * 5, 0.45, true)
}
