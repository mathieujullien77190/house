import type { ZonePoint } from '@house/ui'
import type { AcOutdoorRule, AcSchedule, AcUnit, CameraMarker, ClaudeAutomations, CameraPower, CameraRow, EventRow, HueAutomation, HueLight, PlugState, ShutterInfo, Spotlight, VacationState, AntiTheftState, MotionIntrusionState, AbsenceState, CarAbsenceState, IntrusionState } from '@/types'

/** Une pièce du pont Hue de la démo : son nom et les identifiants de ses lampes. */
export interface DemoRoom {
  id: string
  name: string
  lightIds: string[]
}

/** Une extinction en douceur en cours (la forme de `FadeState`, sans valeur manquante). */
interface DemoFade {
  fading: true
  ends_at: number
  started_at: number
  duration_seconds: number
  from_bri: number
}

/** Les réglages du chauffage automatique de la démo (la page Prise y lit et y écrit). */
interface DemoHeating {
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
  /** Le projecteur des caméras qui en ont un. */
  spotlights: Spotlight[]
  plug: PlugState
  /** Quand la prise s'est allumée et quand son minuteur la coupe (secondes depuis 1970), ou null. */
  plugSince: number | null
  plugEnd: number | null
  heating: DemoHeating
  /** Les règles des lumières, la clim programmée et les automatismes de Claude de l'onglet Automatisations : leurs ON / OFF ne changent que cette mémoire. */
  automations: HueAutomation[]
  acSchedule: AcSchedule
  vacation: VacationState
  antiTheft: AntiTheftState
  motionIntrusion: MotionIntrusionState
  absence: AbsenceState
  carAbsence: CarAbsenceState
  intrusion: IntrusionState
  fridgeOn: boolean
  acOutdoor: AcOutdoorRule
  claude: ClaudeAutomations
  zones: Record<string, ZonePoint[]>
  markers: Record<string, CameraMarker[]>
}

/** Ce que répond une route de la démo : le statut HTTP et le corps (du JSON), ou la photo fixe d'une caméra. */
export interface DemoReply {
  status: number
  body: unknown
  /** Une caméra dont la photo fixe (`public/demo/cameras/<caméra>.jpg`) est la réponse : `demoFetch` la charge, le corps est ignoré. */
  photo?: string
  headers?: Record<string, string>
}
