export interface AutomationsProps {
  apiKey: string
}

/** Une automatisation de l'onglet : son interrupteur. `id` : `hue:<règle>`, `ac`, `heating`, `shutter:<volet>:open|close`, `claude:recaps|alerts|emptyClips`. */
export interface AutomationRow {
  id: string
  name: string
  detail: string
  on: boolean
}

export interface AutomationGroup {
  id: 'lights' | 'ac' | 'heating' | 'shutters' | 'claude'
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
