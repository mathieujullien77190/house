import type { CameraSetting } from '@/components/SettingsSection'
import type { SunsetLightsSettings } from '@/components/SunsetLights'

/** Qui fait tourner l'automatisation : un conteneur de la pile, le pont Hue, l'hôte du mini PC ou Docker lui-même. */
export type AutomationService = 'sync' | 'motion' | 'api' | 'hue' | 'host' | 'docker'

/** Les réglages que la page sait lire sans frais (`GET /api/settings`, `GET /api/sunset-lights`) pour montrer l'état d'une automatisation. */
export type LiveKey = 'clips' | 'sensitivity' | 'link' | 'eyes' | 'fps' | 'snapshots' | 'rain' | 'fog' | 'wind' | 'retention' | 'labels' | 'sunset'

/** Une automatisation : ce qui agit ou tourne tout seul, sans clic de l'utilisateur. */
export interface Automation {
  id: string
  name: string
  /** Ce qu'elle fait, en une phrase. */
  what: string
  /** Quand elle tourne : le rythme ou ce qui la déclenche. */
  when: string
  service: AutomationService
  /** Le code (ou la doc) où elle vit, chemin depuis code/stack. */
  source: string
  /** Le réglage qui donne son état en direct, s'il y en a un. */
  live?: LiveKey
}

/** Ce que la page a pu lire : null si la lecture a échoué (l'état n'est alors pas montré). */
export interface LiveSources {
  cameras: CameraSetting[] | null
  sunset: SunsetLightsSettings | null
}

/** Une ligne à afficher : l'automatisation et son état du moment (null : rien de connu). */
export interface AutomationRow extends Automation {
  state: string | null
}

export interface AutomationGroup {
  service: AutomationService
  title: string
  detail: string
  rows: AutomationRow[]
}

export interface AutomationsProps {
  /** Change à chaque rafraîchissement de la page : les réglages sont relus. */
  refreshTick: number
}

export interface AutomationsUIProps {
  groups: AutomationGroup[]
}
