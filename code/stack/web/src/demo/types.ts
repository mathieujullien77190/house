import type { ZonePoint } from '@house/ui'
import type { AcUnit, CameraMarker, CameraPower, CameraRow, EventRow, HueLight, PlugState, ShutterInfo } from '@/types'

/** Une pièce du pont Hue de la démo : son nom et les identifiants de ses lampes. */
export interface DemoRoom {
  id: string
  name: string
  lightIds: string[]
}

/** Une extinction en douceur en cours (la forme de `FadeState`, sans valeur manquante). */
export interface DemoFade {
  fading: true
  ends_at: number
  started_at: number
  duration_seconds: number
  from_bri: number
}

/** Les réglages du chauffage automatique de la démo (la page Prise y lit et y écrit). */
export interface DemoHeating {
  enabled: boolean
  thresholdC: number
  minutes: number
  motionGuard: boolean
  cooldownMinutes: number
  lastActivationAt: number | null
  nextAllowedAt: number | null
}

/** Tout ce que la démo garde en mémoire (rien n'est écrit nulle part, un rechargement repart de zéro) : ce que les pages et la vue 3D peuvent changer, et le reste figé. */
export interface DemoState {
  cameras: CameraRow[]
  power: CameraPower[]
  events: EventRow[]
  /** Les enregistrements lancés à la main : l'identifiant du clip et son début (secondes depuis 1970), par caméra. */
  recordings: Record<string, { id: string; startedAt: number }>
  rooms: DemoRoom[]
  lights: HueLight[]
  /** Les extinctions en douceur en cours, par lampe. */
  fades: Record<string, DemoFade>
  shutters: ShutterInfo[]
  acUnits: AcUnit[]
  plug: PlugState
  /** Quand la prise s'est allumée et quand son minuteur la coupe (secondes depuis 1970), ou null. */
  plugSince: number | null
  plugEnd: number | null
  heating: DemoHeating
  zones: Record<string, ZonePoint[]>
  markers: Record<string, CameraMarker[]>
}

/** Ce que répond une route de la démo : le statut HTTP et le corps (du JSON, ou un texte brut avec son type). */
export interface DemoReply {
  status: number
  body: unknown
  /** Un corps déjà écrit (une image SVG) et son type : il part tel quel. */
  contentType?: string
  headers?: Record<string, string>
}
