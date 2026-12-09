import * as THREE from 'three'
import { headingTo } from '@/components/House3D/garden/birds/flight'
import { clipLength } from '@house/objects/birds/model'
import { createScript, type Span } from './script'
import type { Planner } from './types'

/** La marche (m/s) : il ne court jamais. */
const SPEED = 0.55
/** Dans l'animation au repos (s) : la tête levée, il regarde. */
const WATCH: Span = [1.8, 6.5]
/** Entre deux longs arrêts, de 3 à 5 lignes. */
const LINES = { least: 3, more: 3 }
/** La part des lignes prolongées d'un virage ; le rayon du virage (m). */
const BEND = { share: 0.4, radius: 0.6 }
/** La pause au bout d'une ligne, avant le demi-tour (s). */
const PAUSE = { least: 5, more: 10 }
/** Les longs arrêts (s) : assis, 1 min au plus ; couché, 5 min au plus ; debout, 30 s au plus. */
const SIT = { least: 25, more: 35 }
const LIE = { least: 90, more: 210 }
const STAND = { least: 15, more: 15 }

/** Le chemin d'un coin à l'autre, en passant s'il y en a trois par un virage arrondi au coin du milieu. */
const pathOf = ([from, corner, to]: THREE.Vector3[]): THREE.Curve<THREE.Vector3> => {
  if (!to) return new THREE.LineCurve3(from, corner)
  const enter = corner.clone().add(from.clone().sub(corner).setLength(BEND.radius))
  const leave = corner.clone().add(to.clone().sub(corner).setLength(BEND.radius))
  const path = new THREE.CurvePath<THREE.Vector3>()
  path.add(new THREE.LineCurve3(from, enter))
  path.add(new THREE.QuadraticBezierCurve3(enter, corner, leave))
  path.add(new THREE.LineCurve3(leave, to))
  return path
}

/**
 * La vie du renard sur le toit de la cage (grillage et tôle) : il marche d'un bout à l'autre d'une ligne du tour du toit, parfois avec un virage vers la
 * suivante, toujours au pas ; au bout, il fait une pause, puis un demi-tour. Après quelques lignes, l'arrêt est long : il s'assied, se couche, ou regarde
 * autour de lui et flaire, avant son demi-tour.
 */
export const foxPlan: Planner = (spots, draw) => {
  const { roof } = spots
  if (!roof) return null
  const corners = roof()
  const at = (index: number): THREE.Vector3 => corners[((index % 4) + 4) % 4]
  let corner = Math.floor(draw() * 4)
  let way = 1
  const ahead = at(corner + way).clone().sub(at(corner))
  const script = createScript('fox', { slow: 1, takeoff: 0, land: 0, walk: SPEED, floor: spots.roofAt }, { at: at(corner), heading: headingTo(ahead.x, ahead.z) }, draw)
  const watch = (): void => script.repeat('idle', WATCH, 1)
  // Après un long arrêt, une courte pause debout, puis le demi-tour.
  const stop = (): void => {
    const k = draw()
    if (k < 0.35) script.settle('sit', SIT.least + draw() * SIT.more)
    else if (k < 0.75) script.settle('lie', LIE.least + draw() * LIE.more)
    else {
      // Debout : il regarde, flaire le toit, puis reste là.
      const total = STAND.least + draw() * STAND.more
      watch()
      script.play('lean')
      script.stay('idle', Math.max(1, total - (WATCH[1] - WATCH[0]) - clipLength('fox', 'lean') - PAUSE.least))
    }
  }
  const line = (): void => {
    const sides = draw() < BEND.share ? 2 : 1
    script.stroll(pathOf(Array.from({ length: sides + 1 }, (_, step) => at(corner + way * step))))
    corner += way * sides
  }
  const back = (): void => {
    script.pivot(script.where().heading + Math.PI)
    way = -way
  }
  return script.plan(() => {
    for (let lines = LINES.least + Math.floor(draw() * LINES.more); lines > 0; lines -= 1) {
      line()
      if (lines > 1) {
        script.stay('idle', PAUSE.least + draw() * PAUSE.more)
        back()
      }
    }
    stop()
    script.stay('idle', PAUSE.least)
    back()
  })
}
