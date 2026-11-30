// Les caméras : ce que la WebApp affiche (le direct passe par /stream, relayé de go2rtc).
import type { CamerasRepository } from '../repositories/camerasRepository.ts'
import type { CameraRow } from '../types.ts'

/** `paused` : vrai tant que les analyses de la caméra sont en pause pour le zoom optique (`zoomPauseService.ts`) ; la détection de mouvement ne tourne alors pas. */
export const createCamerasService = (cameras: CamerasRepository, paused: (camera: string) => boolean = () => false) => ({
  liveStreams: (): CameraRow[] => cameras.liveStreams().map((row) => ({ ...row, motion: row.motion === true && !paused(row.camera) })),
  lastImages: (): CameraRow[] => cameras.lastImages(),
})

export type CamerasService = ReturnType<typeof createCamerasService>
