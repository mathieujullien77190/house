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
