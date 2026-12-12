import type { LiveHistory } from '@/lib/live'
import type { Theme } from '@/lib/useTheme'
import type { AcEnergy, RackEnergy, CameraEnergy, Media, Docker, HeatingEnergy, HueBridge, LampEnergy, MachineEnergy, NetworkInterface, Overview, Specs, System } from '@/types'

export type Status = 'locked' | 'checking' | 'ready'

export type TabId = 'db' | 'disk' | 'energy' | 'system' | 'docker' | 'automations' | 'settings' | 'docs'

export interface AppUIProps {
  status: Status
  message: string
  overview: Overview | null
  /** La consommation, null tant qu'elle n'est pas lue. */
  /** L'énergie des caméras depuis le début du suivi, null tant qu'elle n'est pas lue. */
  cameraEnergy: CameraEnergy | null
  lampEnergy: LampEnergy | null
  machineEnergy: MachineEnergy | null
  heatingEnergy: HeatingEnergy | null
  acEnergy: AcEnergy | null
  /** La baie réseau mesurée ; absente : pas de ligne. */
  rackEnergy?: RackEnergy | null
  fridgeEnergy?: MachineEnergy | null
  deskEnergy?: MachineEnergy | null
  washerEnergy?: MachineEnergy | null
  tvEnergy?: MachineEnergy | null
  /** La mémoire et le processeur, null tant qu'ils ne sont pas lus. */
  system: System | null
  /** Les caractéristiques de la machine, null tant qu'elles ne sont pas lues. */
  specs: Specs | null
  /** Les cartes réseau (câble RJ45 et WiFi), null tant qu'elles ne sont pas lues. */
  network: NetworkInterface[] | null
  /** Le pont Hue (joignable ou non), null tant qu'il n'est pas lu. */
  bridge: HueBridge | null
  /** Les dernières mesures du processeur et de la mémoire, en pourcentage. */
  history: LiveHistory
  /** Les caractéristiques de la machine sont ouvertes au départ (écran de bureau), fermées sur mobile. */
  specsOpen: boolean
  /** Les conteneurs Docker, null tant qu'ils ne sont pas lus. */
  docker: Docker | null
  /** Heure du dernier chargement, vide avant le premier. */
  loadedAt: string
  media: Media | null
  /** Change à chaque rafraîchissement : les sections rechargent leur page. */
  refreshTick: number
  /** Le moment (secondes depuis 1970) de la dernière intrusion non remise à zéro (fond rouge) ; null : aucune. */
  intrusionSince: number | null
  onIntrusionReset: () => void
  tab: TabId
  onTab: (tab: TabId) => void
  onConnect: (key: string) => void
  onLogout: () => void
  /** Le thème de la page (clair par défaut) et le bouton qui le bascule. */
  theme: Theme
  onTheme: () => void
  onOpen: (media: Media) => void
  onClose: () => void
}
