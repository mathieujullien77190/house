// Les climatisations, partagées par l'onglet Clim et la vue 3D de Home : la lecture partagée de `/ac` (`acPoll`) demandée toutes les 10 s, un changement part par `POST /ac/<id>` et la réponse de l'API (l'unité avec le changement appliqué) remplace tout de suite l'unité.
// Une lecture qui échoue garde la dernière liste lue et dit pourquoi (`problem`) : l'onglet Clim n'affiche alors que le message.
import { useState } from 'react'
import { POLL_MS } from '@/components/AcPanel/constants'
import { ApiError, setAc } from '@/lib/api'
import { acPoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'
import type { AcPatch, AcUnit } from '@/types'

/** 'loading' avant la première réponse, 'none' : aucune unité configurée (503), 'off' : l'API ne répond pas, null : tout va bien. */
export type AcProblem = 'loading' | 'none' | 'off' | null

export interface AcUnits {
  /** Les unités, ou null tant qu'aucune lecture n'a réussi. */
  units: AcUnit[] | null
  problem: AcProblem
  /** L'unité dont un ordre est en route, et celle dont le dernier ordre a échoué. */
  busy: string | null
  failed: string | null
  /** Un changement (alimentation, mode, consigne, ventilateur, ailette). */
  change: (id: string, patch: AcPatch) => void
}

/** Le salon en premier, les autres dans l'ordre de l'API (le tri est stable). */
export const salonFirst = (units: AcUnit[]): AcUnit[] => [...units].sort((a, b) => Number(b.id === 'salon') - Number(a.id === 'salon'))

export const useAcUnits = (apiKey: string): AcUnits => {
  const { data, error } = usePoll(acPoll, apiKey, POLL_MS)
  const units = data ? salonFirst(data) : null
  const problem: AcProblem = error !== null ? (error instanceof ApiError && error.status === 503 ? 'none' : 'off') : data === undefined ? 'loading' : null
  const [busy, setBusy] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)

  const change = (id: string, patch: AcPatch) => {
    setBusy(id)
    setFailed(null)
    setAc(apiKey, id, patch)
      .then((unit) => acPoll.set(apiKey, (current) => (current ? current.map((candidate) => (candidate.id === id ? unit : candidate)) : current)))
      .catch(() => setFailed(id))
      .finally(() => setBusy(null))
  }

  return { units, problem, busy, failed, change }
}
