// Le mode vacances (onglet Automatisations de la WebApp) : un seul interrupteur qui RÈGLE les autres automatisations, rien d'autre. Document `vacation` de `house_state`, `{enabled, since, saved}`.
// À l'activation : sont coupés les alarmes de l'enceinte Google Home (tous les créneaux), les clims programmées, la clim du salon selon le dehors, les règles du pont Hue (horaires et détecteurs) et l'ouverture / fermeture automatiques des volets.
// Ce qui était activé avant est gardé dans `saved`, AVANT de couper quoi que ce soit. À la désactivation : seules les automatisations qui étaient activées sont rallumées.
// Aucun appareil n'est commandé : ni clim éteinte, ni lumière éteinte, ni volet fermé (les ordres directs restent possibles).
// **Tout ce qui touche la volière (les perruches) n'est jamais touché** (`isAviary` : un nom ou une phrase qui contient « perruche » ou « volière ») : ses règles du pont Hue (y compris une règle
// commune qui la citerait), et son chauffage. Les automatisations de Claude ne sont pas touchées.
import { isAviary } from '../lib/aviary.ts'
import type { DocStore } from '../lib/docStore.ts'

/** Ce qui était activé avant le mode vacances (null : la famille n'existe pas sur cette installation). */
export interface VacationSaved {
  acSchedule: boolean | null
  acOutdoor: boolean | null
  hueRules: string[]
  /** Les créneaux d'alarme qui étaient actifs (« HH:MM » → son). */
  alarms: Record<string, number>
  shuttersAuto: Record<string, { open: boolean; close: boolean }>
}

export interface VacationState {
  enabled: boolean
  /** Le début du mode (secondes depuis 1970) ; null s'il est coupé. */
  since: number | null
}

/** L'état rendu par l'API : le mode, et le nombre de règles du pont Hue qui n'ont pas répondu pendant le changement (0 en lecture simple). */
export interface VacationResult extends VacationState {
  failed: number
}

const EMPTY_SAVED: VacationSaved = { acSchedule: null, acOutdoor: null, hueRules: [], alarms: {}, shuttersAuto: {} }

interface Stored extends VacationState {
  saved: VacationSaved
}

interface Options {
  store: DocStore
  acSchedule: { get: () => { enabled: boolean }; setEnabled: (enabled: boolean) => unknown } | null
  acOutdoor: { status: () => Promise<{ enabled: boolean }>; setEnabled: (enabled: boolean) => unknown } | null
  alarms: { state: () => { slots: Record<string, number> }; update: (patch: unknown) => unknown } | null
  hue: { automations: () => Promise<{ id: string; name: string; enabled: boolean; lines: string[] }[]>; setAutomation: (id: string, enabled: boolean) => Promise<void> } | null
  shuttersAuto: { ids: string[]; state: () => Record<string, { open: boolean; close: boolean }>; setOptions: (id: string, patch: { open?: boolean; close?: boolean }) => boolean } | null
  /** Appelé une fois le mode activé ou coupé (l'interrupteur de la détection d'intrusion s'y règle : `app.ts`). */
  onChange?: () => void
  now?: () => number
  log?: (message: string) => void
}

export { isAviary }

export const createVacation = ({ store, alarms, acSchedule, acOutdoor, hue, shuttersAuto, onChange, now = () => Math.floor(Date.now() / 1000), log = (message) => console.log(message) }: Options) => {
  const read = (): Stored => {
    try {
      const parsed = JSON.parse(store.read()) as Partial<Stored>
      return { enabled: parsed.enabled === true, since: typeof parsed.since === 'number' ? parsed.since : null, saved: { ...EMPTY_SAVED, ...(parsed.saved ?? {}) } }
    } catch {
      return { enabled: false, since: null, saved: { ...EMPTY_SAVED } }
    }
  }
  /** Règle chaque règle du pont une à une ; rend le nombre de celles qui n'ont pas répondu. */
  const setRules = async (ids: string[], enabled: boolean): Promise<number> => {
    let failed = 0
    for (const id of ids) {
      try {
        await hue?.setAutomation(id, enabled)
      } catch {
        failed++
      }
    }
    return failed
  }

  const enable = async (): Promise<number> => {
    const rules = hue ? await hue.automations().catch(() => []) : []
    const saved: VacationSaved = {
      acSchedule: acSchedule ? acSchedule.get().enabled : null,
      acOutdoor: acOutdoor ? (await acOutdoor.status().catch(() => ({ enabled: false }))).enabled : null,
      hueRules: rules.filter((rule) => rule.enabled && !isAviary([rule.name, ...rule.lines].join(' '))).map((rule) => rule.id),
      alarms: alarms ? { ...alarms.state().slots } : {},
      shuttersAuto: shuttersAuto ? shuttersAuto.state() : {},
    }
    // Gardé avant d'agir : ce qui était activé n'est jamais perdu.
    store.write(JSON.stringify({ enabled: true, since: now(), saved } satisfies Stored))
    alarms?.update(Object.fromEntries(Object.keys(saved.alarms).map((slot) => [slot, null])))
    acSchedule?.setEnabled(false)
    acOutdoor?.setEnabled(false)
    for (const id of shuttersAuto?.ids ?? []) shuttersAuto?.setOptions(id, { open: false, close: false })
    return setRules(saved.hueRules, false)
  }

  const disable = async (saved: VacationSaved): Promise<number> => {
    store.write(JSON.stringify({ enabled: false, since: null, saved: EMPTY_SAVED } satisfies Stored))
    if (alarms && Object.keys(saved.alarms).length > 0) alarms.update(saved.alarms)
    if (acSchedule && saved.acSchedule !== null) acSchedule.setEnabled(saved.acSchedule)
    if (acOutdoor && saved.acOutdoor !== null) acOutdoor.setEnabled(saved.acOutdoor)
    for (const [id, options] of Object.entries(saved.shuttersAuto)) shuttersAuto?.setOptions(id, options)
    return setRules(saved.hueRules, true)
  }

  return {
    get: (): VacationState => {
      const { enabled, since } = read()
      return { enabled, since }
    },
    /** Active ou coupe le mode ; sans changement d'état, ne fait rien. */
    set: async (enabled: boolean): Promise<VacationResult> => {
      const current = read()
      if (current.enabled === enabled) return { enabled, since: current.since, failed: 0 }
      const failed = enabled ? await enable() : await disable(current.saved)
      const { since } = read()
      onChange?.()
      log(`mode vacances : ${enabled ? 'activé' : 'coupé'}${failed > 0 ? ` (${failed} règles du pont sans réponse)` : ''}`)
      return { enabled, since, failed }
    },
  }
}

export type Vacation = ReturnType<typeof createVacation>
