import { REFERENCE_HOUR, REFERENCE_MINUTE } from './constants'

/** Le dernier « midi et demi » local passé, en secondes : celui d'aujourd'hui, sinon d'hier. */
export const referenceInstant = (now: Date): number => {
  const day = new Date(now)
  day.setHours(REFERENCE_HOUR, REFERENCE_MINUTE, 0, 0)
  if (day.getTime() > now.getTime()) day.setDate(day.getDate() - 1)
  return Math.floor(day.getTime() / 1000)
}
