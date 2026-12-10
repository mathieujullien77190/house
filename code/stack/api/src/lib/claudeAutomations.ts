// Les automatismes de Claude que l'utilisateur peut couper (onglet Automatisations) : les récaps de 8 h et 20 h (`remote/ai/house-ai.py --recap`
// lit l'interrupteur avant de commencer), les alertes des caméras dans le chat (`aiAlerts.ts`) et la suppression des clips où le scan ne voit rien
// (`emptyClips` : coupée, `PUT /clips/:id/claude` avec `kind: none` ne range rien, `claudeEmptyClips.ts`), et le scan des clips lui-même
// (`scan` : coupé, `remote/scan/claude-scan.py --live` n'appelle plus Claude). Document `claude-automations` de `house_state`,
// `{recaps, alerts, emptyClips, scan}` ; tout est activé par défaut, et une valeur manquante ou abîmée vaut activée.
import type { DocStore } from './docStore.ts'

export interface ClaudeAutomations {
  recaps: boolean
  alerts: boolean
  emptyClips: boolean
  scan: boolean
}

const DEFAULTS: ClaudeAutomations = { recaps: true, alerts: true, emptyClips: true, scan: true }

export const createClaudeAutomations = (file: DocStore) => {
  const get = (): ClaudeAutomations => {
    try {
      const parsed = JSON.parse(file.read()) as Partial<Record<keyof ClaudeAutomations, unknown>>
      return { recaps: parsed.recaps !== false, alerts: parsed.alerts !== false, emptyClips: parsed.emptyClips !== false, scan: parsed.scan !== false }
    } catch {
      return { ...DEFAULTS }
    }
  }
  return {
    get,
    /** Change un ou plusieurs interrupteurs ; rend l'ensemble. */
    set: (patch: Partial<ClaudeAutomations>): ClaudeAutomations => {
      const next = { ...get(), ...patch }
      file.write(JSON.stringify(next))
      return next
    },
  }
}

export type ClaudeAutomationsStore = ReturnType<typeof createClaudeAutomations>
