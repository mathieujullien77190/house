import type { TabOption } from '@house/ui'
import type { Status } from '@/lib/useHouse'
import type { Theme } from '@/lib/useTheme'
import type { Camera, EventRow, TabId } from '@/types'

export interface AppUIProps {
  status: Status
  message: string
  apiKey: string
  cameras: Camera[]
  events: EventRow[]
  /** Écran de téléphone (sous 1024 px) : la vue d'une caméra prend tout l'écran, sans titre ni menu. */
  mobile: boolean
  /** Le thème de la page (clair par défaut) et le bouton qui le bascule. */
  theme: Theme
  onTheme: () => void
  /** La démo (GitHub Pages ou choisie) : un bandeau, sept pages, pas de Claude. */
  demo: boolean
  /** Le bouton « Quitter la démo » du bandeau ; absent sur GitHub Pages (pas de vraie API là). */
  onQuitDemo?: () => void
  tab: TabId
  /** Le nom de la caméra ouverte en détail, ou null pour la mosaïque. */
  openCamera: string | null
  /** Le clip ouvert avec la caméra, ou rien. */
  openEvent?: string
  /** L'instant (secondes) de l'image à montrer avec la caméra ouverte (depuis l'image d'une autre caméra). */
  openAt?: number
  /** Le rang de la vitesse de défilement des images gardée d'une caméra à l'autre. */
  openRate?: number
  /** Le son du direct ouvert sur la caméra d'où l'on vient. */
  openSound?: boolean
  isRead: (id: string) => boolean
  onRead: (id: string) => void
  onOpenCamera: (camera: string | null, eventId?: string, at?: number, rate?: number, sound?: boolean) => void
  tabs: TabOption<TabId>[]
  onTab: (tab: TabId) => void
  /** Le bouton de Claude d'une caméra : la fenêtre du chat s'ouvre, le champ de la question prêt. */
  onAskAi: () => void
  /** Change à chaque bouton de Claude d'une caméra : le champ de la fenêtre prend la main. */
  aiFocus: number
  /** La fenêtre du chat est ouverte. */
  aiOpen: boolean
  onAiToggle: () => void
  onAiClose: () => void
  /** Les messages du chat pas encore vus sur cet appareil (pastille sur le bouton de Claude). */
  aiUnread: number
  onConnect: (key: string) => void
}
