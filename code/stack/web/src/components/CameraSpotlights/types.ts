export interface CameraSpotlightsProps {
  apiKey: string
}

/** Une ligne : le projecteur d'une caméra. */
export interface SpotlightRow {
  camera: string
  label: string
  on: boolean
  /** La caméra ne répond pas, ou une commande est en cours : l'interrupteur est grisé. */
  disabled: boolean
}

export interface CameraSpotlightsUIProps {
  rows: SpotlightRow[]
  onChange: (camera: string, on: boolean) => void
}
