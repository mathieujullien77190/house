/** La couleur d'un fil (et de la broche où il arrive) : les vraies couleurs quand on les connaît. */
export type WireColor = 'red' | 'black' | 'brown' | 'orange' | 'yellow' | 'blue' | 'green' | 'purple' | 'white' | 'grey'

/** board : carte (ESP32…), module : petite carte (CC1101, PCA9685, LED IR), device : appareil (servo, moteur, caméra, switch), power : alimentation, dashed : prévu ou hors du montage. */
export type WiringPartTone = 'board' | 'module' | 'device' | 'power' | 'dashed'

/** Un rectangle : titre centré en haut (à y + 20), puis chaque ligne de `lines` 16 px plus bas, centrées. */
export interface WiringPart {
  id: string
  x: number
  y: number
  w: number
  h: number
  tone: WiringPartTone
  title: string
  lines?: string[]
}

/** Une broche : un rond de la couleur du fil ; le texte est à droite (`right`) ou à gauche (`left`, aligné à droite). */
export interface WiringPin {
  id: string
  x: number
  y: number
  label: string
  color: WireColor
  side: 'left' | 'right'
}

/** Un fil : une polyligne `"x,y x,y …"` ; `label` sert d'infobulle (« G18 → SCK »). */
export interface Wire {
  id: string
  points: string
  color: WireColor
  label: string
}

/** Un petit texte gris. */
export interface WiringNote {
  id: string
  x: number
  y: number
  text: string
  anchor?: 'start' | 'middle' | 'end'
}

export interface WiringView {
  id: string
  ariaLabel: string
  viewBox: string
  parts: WiringPart[]
  pins: WiringPin[]
  wires: Wire[]
  notes?: WiringNote[]
}

export interface WiringDiagramProps {
  view: WiringView
}
