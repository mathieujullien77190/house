export interface AutomationsProps {
  apiKey: string
}

/** Une automatisation de l'onglet : son interrupteur. `id` : `vacation`, `hue:<règle>`, `ac`, `acOutdoor`, `heating`, `shutter:<volet>:open|close`, `claude:scan|recaps|alerts|emptyClips`. */
interface AutomationRow {
  id: string
  name: string
  detail: string
  on: boolean
  /** Des choix à la place de l'interrupteur (« Sirène / Muet / OFF ») : `off` coupe, les autres activent avec ou sans sirène. */
  choice?: { options: { id: string; label: string }[]; value: string }
  /** Les paliers d'une règle, un par ligne, celui en cours mis en avant. */
  steps?: { text: string; active: boolean }[]
  /** Un bouton à la place de l'interrupteur (« Je pars » / « Je reviens ») : son texte ; un clic envoie l'inverse de `on`. */
  button?: string
  /** Une remarque sous les paliers. */
  note?: string
}

export interface AutomationGroup {
  id: 'wifi' | 'absence' | 'vacation' | 'lights' | 'ac' | 'heating' | 'shutters' | 'claude'
  title: string
  rows: AutomationRow[]
}

export interface AutomationsUIProps {
  /** Null tant que rien n'est lu. */
  groups: AutomationGroup[] | null
  /** Les interrupteurs dont l'ordre est en route. */
  busy: ReadonlySet<string>
  error: string
  onToggle: (id: string, on: boolean, siren?: boolean) => void
}
