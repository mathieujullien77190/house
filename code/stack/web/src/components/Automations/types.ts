export interface AutomationsProps {
  apiKey: string
}

/** Une automatisation de l'onglet : son interrupteur. `id` : `vacation`, `hue:<règle>`, `ac`, `acOutdoor`, `heating`, `shutter:<volet>:open|close`, `claude:scan|recaps|alerts|emptyClips`. */
interface AutomationRow {
  id: string
  name: string
  detail: string
  on: boolean
  /** Les paliers d'une règle, un par ligne, celui en cours mis en avant. */
  steps?: { text: string; active: boolean }[]
  /** Un bouton à la place de l'interrupteur (« Je pars » / « Je reviens ») : son texte ; un clic envoie l'inverse de `on`. */
  button?: string
  /** Une remarque sous les paliers. */
  note?: string
}

export interface AutomationGroup {
  id: 'absence' | 'vacation' | 'lights' | 'ac' | 'heating' | 'shutters' | 'claude'
  title: string
  rows: AutomationRow[]
}

export interface AutomationsUIProps {
  /** Null tant que rien n'est lu. */
  groups: AutomationGroup[] | null
  /** Les interrupteurs dont l'ordre est en route. */
  busy: ReadonlySet<string>
  error: string
  onToggle: (id: string, on: boolean) => void
}
