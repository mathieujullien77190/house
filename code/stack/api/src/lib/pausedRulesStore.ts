// Les règles de détecteur « coupées » par House. Le pont refuse de désactiver une règle de détecteur (« The instance doesn't support triggers. ») :
// couper une règle met donc toutes ses tranches sur « ne rien faire », et ses vraies tranches sont gardées ici pour les remettre.
import type { MotionSlot } from './automations.ts'
import type { DocStore } from './docStore.ts'

/** Les vraies tranches horaires de chaque règle coupée, par identifiant de règle. */
export type PausedRules = Record<string, MotionSlot[]>

const NOTHING = [{ action: 'do_nothing' }]
const doesNothing = (list: { action?: unknown }[] | undefined): boolean => (list ?? []).every((entry) => entry.action === 'do_nothing')

/** Les mêmes tranches (heures et délais) qui n'allument ni n'éteignent rien. */
export const neutralSlots = (slots: MotionSlot[]): MotionSlot[] =>
  slots.map((slot) => ({
    ...slot,
    on_motion: { recall_single: NOTHING },
    ...(slot.on_no_motion ? { on_no_motion: { ...slot.on_no_motion, recall_single: NOTHING } } : {}),
  }))

/** Vrai si aucune tranche n'agit : faux dès qu'on a remis une action dans l'appli Hue. */
export const isNeutral = (slots: MotionSlot[]): boolean => slots.every((slot) => doesNothing(slot.on_motion?.recall_single) && doesNothing(slot.on_no_motion?.recall_single))

export const createPausedRulesStore = (file: DocStore) => {
  /** Lève une erreur si le document ne se lit pas : il ne doit pas être écrasé. */
  const load = (): PausedRules => {
    try {
      return JSON.parse(file.read()) as PausedRules
    } catch (error) {
      if ((error as { code?: string }).code === 'ENOENT') return {}
      throw error
    }
  }
  return {
    all: (): PausedRules => {
      try {
        return load()
      } catch {
        return {}
      }
    },
    save: (id: string, slots: MotionSlot[]): void => file.write(JSON.stringify({ ...load(), [id]: slots })),
    remove: (id: string): void => {
      const rules = load()
      delete rules[id]
      file.write(JSON.stringify(rules))
    },
  }
}

export type PausedRulesStore = ReturnType<typeof createPausedRulesStore>
