export interface HeatingField {
  id: string
  label: string
  /** Ce que la personne voit et tape (le parent le convertit). */
  value: string
  /** `number` : un entier ; `decimal` : un nombre avec virgule ou point ; `time` : une heure HH:MM. */
  kind: 'number' | 'decimal' | 'time'
  /** Une aide courte sous le champ. */
  hint?: string
  onChange: (value: string) => void
}

/** Un choix entre plusieurs modes de la règle (« Rien », « Règle », « Bêta »), à la place de la case « activer ». */
export interface HeatingModes {
  /** Le nom du groupe, lu par les lecteurs d'écran. */
  label: string
  options: { id: string; label: string }[]
  value: string
  onChange: (id: string) => void
  /** Une phrase sous le choix : ce que fait le mode choisi. */
  hint?: string
}

export interface HeatingPanelProps {
  /** La case « activer » ; ignorée quand `modes` est donné. */
  enabledLabel: string
  enabled: boolean
  onEnabledChange: (enabled: boolean) => void
  /** Le choix du mode, qui remplace la case. */
  modes?: HeatingModes
  fields: HeatingField[]
  saveLabel: string
  saving: boolean
  onSave: () => void
  /** Pourquoi l'enregistrement a échoué. */
  error?: string | null
  /** Pour un bloc étroit (l'aperçu du chauffage sur la carte) : deux colonnes quelle que soit la largeur de l'écran, textes plus petits. */
  compact?: boolean
}
