// Le projecteur (lumière blanche) des caméras qui en ont un (CAMERA_SPOTLIGHTS : « pommier » et « potager ») : lire s'il est allumé, l'allumer, l'éteindre.
// Commandé depuis l'onglet Lumière de la WebApp, comme une lampe ; la vue 3D montre son état.
import type { ReolinkCamera, ReolinkClient } from '../lib/reolinkClient.ts'

/** Une caméra à projecteur : son nom (celui de la WebApp), son adresse et son compte. */
export interface SpotlightCameraConfig extends ReolinkCamera {
  camera: string
}

/** Une caméra sans projecteur configuré : la route répond 404. */
export class UnknownSpotlightCamera extends Error {}

/** L'état d'un projecteur ; `on` null : la caméra ne répond pas (API HTTP coupée, caméra éteinte). */
export interface SpotlightState {
  camera: string
  on: boolean | null
}

interface Options {
  cameras: SpotlightCameraConfig[]
  client: Pick<ReolinkClient, 'getSpotlight' | 'setSpotlight'>
}

export const createSpotlightService = ({ cameras, client }: Options) => ({
  /** Chaque projecteur et son état, dans l'ordre de CAMERA_SPOTLIGHTS ; une caméra muette ne fait pas échouer les autres. */
  list: (): Promise<SpotlightState[]> =>
    Promise.all(
      cameras.map(async (config) => ({
        camera: config.camera,
        on: await client.getSpotlight(config).catch(() => null),
      })),
    ),
  /** Allume ou éteint. Lève UnknownSpotlightCamera, ou l'erreur de la caméra. */
  set: async (name: string, on: boolean): Promise<SpotlightState> => {
    const config = cameras.find((candidate) => candidate.camera === name)
    if (!config) throw new UnknownSpotlightCamera(name)
    await client.setSpotlight(config, on)
    return { camera: name, on }
  },
})

export type SpotlightService = ReturnType<typeof createSpotlightService>
