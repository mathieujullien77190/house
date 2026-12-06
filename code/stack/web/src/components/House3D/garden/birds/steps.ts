import * as THREE from 'three'
import type { Pose } from './types'

/** Le déroulé d'un plan : des étapes mises bout à bout (`add`), et l'étape en cours à l'instant `t` (`at`). */
export interface Schedule<Body extends { dur: number }> {
  add: (step: Body) => void
  /** L'étape en cours à `t` (qui ne recule pas) ; `extend` ajoute la suite du plan tant qu'il ne va pas jusque-là. Les étapes finies sont oubliées. */
  at: (t: number, extend: () => void) => Body & { start: number }
}

/** Un déroulé vide. */
export const createSchedule = <Body extends { dur: number }>(): Schedule<Body> => {
  const steps: (Body & { start: number })[] = []
  let end = 0
  return {
    add: (step) => {
      steps.push({ ...step, start: end })
      end += step.dur
    },
    at: (t, extend) => {
      while (end <= t) extend()
      while (steps.length > 1 && steps[1].start <= t) steps.shift()
      return steps[0]
    },
  }
}

/**
 * Le somme : à l'instant `lt` d'un somme de `dur` secondes, l'oiseau est tassé (de `crouch` au plus), les yeux fermés ; à mi-chemin, un œil s'ouvre et se referme.
 * Complète `pose`.
 */
export const nap = (pose: Pose, lt: number, dur: number, crouch = 1.4): void => {
  const ease = THREE.MathUtils.smoothstep
  const settled = ease(lt, 0, 0.8) * (1 - ease(lt, dur - 0.6, dur))
  const half = dur * 0.45
  pose.crouch = crouch * settled
  pose.sleep = settled
  pose.peek = ease(lt, half, half + 0.3) * (1 - ease(lt, half + 1.1, half + 1.4))
}
