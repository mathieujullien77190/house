import type { AcUnit, CameraPower, CameraRow, HueLight, PlugState, ShutterInfo } from '@/types'

/** Une pièce du pont Hue de la démo : son nom et les identifiants de ses lampes. */
export interface DemoRoom {
  id: string
  name: string
  lightIds: string[]
}

/** Tout ce que la démo garde en mémoire (rien n'est écrit nulle part) : ce que la vue 3D peut changer, et le reste figé. */
export interface DemoState {
  cameras: CameraRow[]
  power: CameraPower[]
  rooms: DemoRoom[]
  lights: HueLight[]
  shutters: ShutterInfo[]
  acUnits: AcUnit[]
  plug: PlugState
}

/** Ce que répond une route de la démo : le statut HTTP et le corps JSON. */
export interface DemoReply {
  status: number
  body: unknown
}
