import type { HueLight, PlugState, RainMode, Spotlight } from '@/types'

export interface CameraIndicatorsProps {
  /** Les températures déjà mises en forme (« 9,5 °C »), un bloc chacune. */
  temperatures: string[]
  /** La lampe de la caméra, ou null : pas de rond. */
  lamp: HueLight | null
  /** Un clic sur le rond de la lampe : l'allume ou l'éteint (sans : le clic ouvre l'infobulle). */
  onLamp?: () => void
  /** Le curseur d'intensité de la lampe, sur ordinateur (sans : pas de curseur). */
  onBrightness?: (bri: number) => Promise<void>
  /** Un clic sur le chauffage : l'allume (pendant la durée de l'onglet Volière) ou l'éteint. Sans : le clic ouvre l'infobulle. */
  onPlug?: () => void
  /** Le projecteur de la caméra, ou null (ou absent) : pas de rond. */
  spotlight?: Spotlight | null
  /** Un clic sur le rond du projecteur : l'allume ou l'éteint. */
  onSpotlight?: () => void
  /** La prise connectée de la caméra, ou null : pas de carré. */
  plug: PlugState | null
  /** Le mode pluie de la caméra : pluie ou pluie forte montre son symbole ; éteint ou absent, rien. */
  rain?: RainMode
  /** La recherche des yeux tourne sur la caméra (réglage allumé, la nuit) : le symbole 👁️ est montré. */
  eyes?: boolean
  /** La détection de mouvement tourne vraiment sur la caméra (champ `motion` de `GET /direct`) : le symbole 🏃 est montré. */
  motion?: boolean
  /** Un mouvement est en cours maintenant (champ `moving` de `GET /direct`) : la pastille « Mouvement détecté » est montrée. */
  moving?: boolean
}
