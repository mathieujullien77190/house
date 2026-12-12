// L'anti-voleur (onglet Automatisations de la WebApp) : un interrupteur, document `anti-theft` de `house_state` `{enabled}` (coupé par défaut). Activé, la présence est simulée par des lumières qui s'allument
// à heures de soleil (`services/vacationLightsService.ts`). Indépendant du mode vacances (ils ne se commandent pas) ; l'onglet Automatisations les range dans le même groupe.
import type { DocStore } from '../lib/docStore.ts'

export interface AntiTheftState {
  enabled: boolean
}

export const createAntiTheft = (store: DocStore) => {
  const get = (): AntiTheftState => {
    try {
      return { enabled: (JSON.parse(store.read()) as { enabled?: unknown }).enabled === true }
    } catch {
      return { enabled: false }
    }
  }
  return {
    get,
    setEnabled: (enabled: boolean): AntiTheftState => {
      const next = { enabled }
      store.write(JSON.stringify(next))
      return next
    },
  }
}

export type AntiTheft = ReturnType<typeof createAntiTheft>
