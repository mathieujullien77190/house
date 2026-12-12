import { COUNT_SUFFIX } from './constants'
import type { LightsLamp, LightsRoom } from './types'

/** La puissance max du pont : « allumer » envoie toujours cette luminosité. */
export const MAX_BRI = 254
/** Le blanc de la scène « Lumineux » de l'appli Hue (367 mireds, environ 2 700 K). */
export const BRIGHT_CT = 367
/** Allumer : à pleine luminosité et en blanc « Lumineux » (une lampe restée en couleur ou en veilleuse revient à un blanc clair). */
export const BRIGHT_ON = { on: true, bri: MAX_BRI, ct: BRIGHT_CT } as const

/** La luminosité du pont (1 à 254) en pourcentage (1 à 100). */
export const percentOf = (bri: number): number => Math.max(1, Math.round((bri / MAX_BRI) * 100))

/** Un pourcentage (1 à 100) en luminosité du pont (1 à 254). */
export const briOf = (percent: number): number => Math.min(MAX_BRI, Math.max(1, Math.round((percent / 100) * MAX_BRI)))

/** « 2/7 allumée(s) » à côté du titre d'une pièce. */
export const countText = (room: LightsRoom): string => `${room.lights.filter((light) => light.on).length}/${room.lights.length}${COUNT_SUFFIX}`

/** L'état d'un groupe de lampes pour son ON / OFF : « on » si toutes les lampes joignables sont allumées, « off » si aucune ne l'est, sinon rien (état mixte : les deux restent à cliquer). */
export const groupState = (lights: LightsLamp[]): 'on' | 'off' | '' => {
  const reachable = lights.filter((light) => light.reachable)
  if (reachable.length === 0) return 'off'
  const on = reachable.filter((light) => light.on).length
  return on === reachable.length ? 'on' : on === 0 ? 'off' : ''
}

/** La part de la couleur orange d'un bloc de lampe allumée selon sa luminosité (en %, de 1 à 100) : de 25 % (presque blanc) à 100 % ; le reste est le fond. Plus la lampe est basse, plus le jaune s'éclaircit. */
export const orangeShare = (percent: number): number => 25 + (75 * Math.min(100, Math.max(0, percent))) / 100

/** Le dessin de la petite ampoule (viewBox 24 × 24) : le verre rond et le culot. */
export const BULB_PATH = 'M12 2a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.7A7 7 0 0 0 12 2z'
