export interface HomeProps {
  apiKey: string
  /** Ouvre la page d'une caméra (l'onglet Caméras, son détail) : celle d'un modèle de caméra cliqué dans la vue 3D. */
  /** Ouvre une caméra ; avec `eventId`, sur ce clip (un clic sur un warning de mouvement de la vue 3D). */
  onOpenCamera: (camera: string, eventId?: string) => void
}
