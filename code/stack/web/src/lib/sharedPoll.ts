// Un sondage partagé de l'API : une seule lecture d'une ressource (`/poe`, `/hue`, `/events`…) quel que soit le nombre de composants qui la suivent. Chacun demande une cadence
// (`usePoll`) ; la plus courte des demandes en cours l'emporte, une seule requête à la fois. Plus aucune demande : plus de lecture (la dernière réponse reste en mémoire).
// Les demandes s'arrêtent quand la page est cachée (`usePageVisible`) ou sous un `PollActive` à faux (la Home cachée). Une réponse qui ne change rien ne prévient personne.
import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from 'react'
import { usePageVisible } from '@/lib/usePageVisible'

export interface PollState<T> {
  /** La dernière lecture réussie (ou l'état rendu par un ordre), undefined avant. */
  data: T | undefined
  /** L'erreur de la dernière lecture, null si elle a réussi. */
  error: unknown
}

export interface SharedPoll<T> {
  get: (apiKey: string) => PollState<T>
  subscribe: (apiKey: string, listener: () => void) => () => void
  /** Demande une lecture toutes les `ms` jusqu'à l'appel du retour ; ignore la visibilité de la page. */
  want: (apiKey: string, ms: number) => () => void
  /** Remplace l'état (la réponse d'un ordre, la première lecture) : une lecture partie avant est ignorée, la suivante attend une cadence. */
  set: (apiKey: string, update: (current: T | undefined) => T | undefined) => void
}

interface Entry<T> {
  state: PollState<T>
  listeners: Set<() => void>
  wants: Map<symbol, number>
  timer: ReturnType<typeof setTimeout> | undefined
  busy: boolean
  /** Change à chaque `set` : une lecture partie avant ne l'écrase pas. */
  generation: number
  /** Le début de la dernière lecture (ou le dernier `set`), en millisecondes. */
  last: number
}

const EMPTY = { data: undefined, error: null }

/** Toutes les ressources, pour les remettre à zéro (`resetPolls`, les tests). */
const resets: (() => void)[] = []

export const resetPolls = (): void => resets.forEach((reset) => reset())

export const createSharedPoll = <T>(fetcher: (apiKey: string) => Promise<T>): SharedPoll<T> => {
  const entries = new Map<string, Entry<T>>()
  resets.push(() => {
    entries.forEach((entry) => clearTimeout(entry.timer))
    entries.clear()
  })

  const entryOf = (apiKey: string): Entry<T> => {
    const found = entries.get(apiKey)
    if (found) return found
    const created: Entry<T> = { state: EMPTY, listeners: new Set(), wants: new Map(), timer: undefined, busy: false, generation: 0, last: -Infinity }
    entries.set(apiKey, created)
    return created
  }

  const write = (entry: Entry<T>, next: PollState<T>) => {
    const previous = entry.state
    const sameData = next.data === previous.data || JSON.stringify(next.data) === JSON.stringify(previous.data)
    if (sameData && next.error === null && previous.error === null) return
    entry.state = { data: sameData ? previous.data : next.data, error: next.error }
    entry.listeners.forEach((listener) => listener())
  }

  const plan = (apiKey: string, entry: Entry<T>) => {
    clearTimeout(entry.timer)
    entry.timer = undefined
    if (entry.wants.size === 0 || entry.busy) return
    const wait = entry.last + Math.min(...entry.wants.values()) - Date.now()
    if (wait <= 0) load(apiKey, entry)
    else entry.timer = setTimeout(() => load(apiKey, entry), wait)
  }

  const load = (apiKey: string, entry: Entry<T>) => {
    entry.timer = undefined
    entry.busy = true
    entry.last = Date.now()
    const generation = entry.generation
    fetcher(apiKey)
      .then(
        (data) => {
          if (generation === entry.generation) write(entry, { data, error: null })
        },
        (error: unknown) => {
          if (generation === entry.generation) write(entry, { data: entry.state.data, error })
        },
      )
      .finally(() => {
        entry.busy = false
        plan(apiKey, entry)
      })
  }

  return {
    get: (apiKey) => entryOf(apiKey).state,
    subscribe: (apiKey, listener) => {
      const entry = entryOf(apiKey)
      entry.listeners.add(listener)
      return () => entry.listeners.delete(listener)
    },
    want: (apiKey, ms) => {
      const entry = entryOf(apiKey)
      const id = Symbol(apiKey)
      entry.wants.set(id, ms)
      plan(apiKey, entry)
      return () => {
        entry.wants.delete(id)
        plan(apiKey, entry)
      }
    },
    set: (apiKey, update) => {
      const entry = entryOf(apiKey)
      entry.generation += 1
      entry.last = Date.now()
      write(entry, { data: update(entry.state.data), error: null })
      plan(apiKey, entry)
    },
  }
}

/** Faux : les sondages en dessous s'arrêtent (la Home cachée sur un autre onglet), leurs dernières valeurs restent. */
export const PollActive = createContext(true)

/** L'état partagé d'une ressource, suivi sans rien demander. */
export const usePollState = <T>(poll: SharedPoll<T>, apiKey: string): PollState<T> => {
  const subscribe = useCallback((listener: () => void) => poll.subscribe(apiKey, listener), [poll, apiKey])
  const getSnapshot = useCallback(() => poll.get(apiKey), [poll, apiKey])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/** Demande une lecture toutes les `ms` tant que `enabled`, la page visible et le `PollActive` du dessus vrai. */
export const usePollInterval = <T>(poll: SharedPoll<T>, apiKey: string, ms: number, enabled = true): void => {
  const visible = usePageVisible()
  const active = useContext(PollActive)
  const on = enabled && visible && active
  useEffect(() => (on ? poll.want(apiKey, ms) : undefined), [poll, apiKey, ms, on])
}

/** Les deux : l'état partagé et la demande de lecture. */
export const usePoll = <T>(poll: SharedPoll<T>, apiKey: string, ms: number, enabled = true): PollState<T> => {
  usePollInterval(poll, apiKey, ms, enabled)
  return usePollState(poll, apiKey)
}
