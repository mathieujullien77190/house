// L'absence (boutons « Je pars » / « Je reviens » de l'onglet Automatisations) : document `absence` de `house_state`, `{away, since, saved}`.
// « Je pars » : garde d'abord ce qui est allumé (lumières, clims), puis l'éteint. « Je reviens » : remet les clims qui étaient allumées et allume seulement la lampe « Entrée » (`ENTRANCE.hall`), pas les autres lumières.
// Aucune automatisation n'est réglée (c'est le rôle du mode vacances). Jamais la volière : ses lumières (un nom qui contient « perruche » ou « volière », `isAviary`) ne sont ni éteintes ni rallumées.
// Chaque ordre est tenté un par un : un appareil muet ne bloque pas les autres, le nombre d'échecs est rendu (`failed`). Les actions possibles sont des tables (`leave` / `back`), faciles à étendre.
import type { DocStore } from '../lib/docStore.ts'
import type { HueState } from '../lib/hueClient.ts'
import type { AcUnitInfo } from './acService.ts'
import type { RoomDto } from './hueService.ts'
import { isAviary } from '../lib/aviary.ts'
import { ENTRANCE } from './entranceService.ts'

/** Ce qui était allumé au départ. */
export interface AbsenceSaved {
  lights: string[]
  ac: string[]
}

export interface AbsenceState {
  away: boolean
  /** Le départ (secondes depuis 1970) ; null si présent. */
  since: number | null
}

export interface AbsenceResult extends AbsenceState {
  failed: number
}

/** Le message du chat pour un départ ou un retour, avec sa date et son heure. */
export const absenceMessage = (away: boolean, at: number = Date.now(), timeZone = 'Europe/Paris'): string => {
  const time = new Date(at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone })
  return `${away ? '🚪 **Départ**' : '🏠 **Retour**'} · ${time}`
}

const EMPTY_SAVED: AbsenceSaved = { lights: [], ac: [] }

interface Stored extends AbsenceState {
  saved: AbsenceSaved
}

interface Options {
  store: DocStore
  ac: { state: () => Promise<AcUnitInfo[]>; update: (id: string, patch: { power: boolean }) => Promise<unknown> } | null
  hue: { list: () => Promise<RoomDto[]>; setLight: (id: string, state: HueState) => Promise<unknown> } | null
  /** Appelé une fois « Je pars » ou « Je reviens » fait (l'interrupteur de la détection d'intrusion s'y règle : `app.ts`). */
  onChange?: () => void
  now?: () => number
  log?: (message: string) => void
}

export const createAbsence = ({ store, ac, hue, onChange, now = () => Math.floor(Date.now() / 1000), log = (message) => console.log(message) }: Options) => {
  const read = (): Stored => {
    try {
      const parsed = JSON.parse(store.read()) as Partial<Stored>
      return { away: parsed.away === true, since: typeof parsed.since === 'number' ? parsed.since : null, saved: { ...EMPTY_SAVED, ...(parsed.saved ?? {}) } }
    } catch {
      return { away: false, since: null, saved: { ...EMPTY_SAVED } }
    }
  }
  /** Tente chaque ordre ; rend le nombre d'échecs. */
  const attempt = async (actions: (() => Promise<unknown>)[]): Promise<number> => {
    let failed = 0
    for (const action of actions) {
      try {
        await action()
      } catch {
        failed++
      }
    }
    return failed
  }

  const leave = async (): Promise<number> => {
    const rooms = hue ? await hue.list().catch(() => []) : []
    const lights = rooms.filter((room) => !isAviary(room.name)).flatMap((room) => room.lights.filter((light) => light.on && !isAviary(light.name)).map((light) => light.id))
    const units = ac ? await ac.state().catch(() => []) : []
    const acOn = units.filter((unit) => unit.reachable && unit.power && !isAviary(unit.name)).map((unit) => unit.id)
    // Gardé avant d'agir : ce qui était allumé n'est jamais perdu.
    store.write(JSON.stringify({ away: true, since: now(), saved: { lights, ac: acOn } } satisfies Stored))
    return (
      (await attempt(lights.map((id) => () => hue!.setLight(id, { on: false })))) + (await attempt(acOn.map((id) => () => ac!.update(id, { power: false }))))
    )
  }

  const back = async (saved: AbsenceSaved): Promise<number> => {
    store.write(JSON.stringify({ away: false, since: null, saved: EMPTY_SAVED } satisfies Stored))
    return (
      (await attempt(hue ? [() => hue.setLight(ENTRANCE.hall, { on: true })] : [])) + (await attempt(saved.ac.map((id) => () => ac!.update(id, { power: true }))))
    )
  }

  return {
    get: (): AbsenceState => {
      const { away, since } = read()
      return { away, since }
    },
    /** « Je pars » (true) ou « Je reviens » (false) ; sans changement d'état, ne fait rien. */
    set: async (away: boolean): Promise<AbsenceResult> => {
      const current = read()
      if (current.away === away) return { away, since: current.since, failed: 0 }
      const failed = away ? await leave() : await back(current.saved)
      onChange?.()
      log(`absence : ${away ? 'départ' : 'retour'}${failed > 0 ? ` (${failed} ordres sans réponse)` : ''}`)
      return { away, since: read().since, failed }
    },
  }
}

export type Absence = ReturnType<typeof createAbsence>
