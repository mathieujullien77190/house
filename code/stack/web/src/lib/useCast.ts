// Le direct d'une caméra sur la télé (Chromecast) : l'état partagé de `/cast` (`castPoll`, toutes les 10 s) et de quoi lancer ou arrêter. Rien d'autre : ni pause ni volume.
import { useState } from 'react'
import { isDemo } from '@/demo/env'
import { startCast, stopCast } from '@/lib/api'
import { castPoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'

const REFRESH_MS = 10_000

/** `available` faux : télé non configurée (503), pas encore lue, ou démo (aucune lecture). `casting` : c'est cette caméra qui est sur la télé. */
export const useCast = (apiKey: string, camera: string) => {
  const demo = isDemo()
  const { data } = usePoll(castPoll, apiKey, REFRESH_MS, !demo)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const casting = data?.camera === camera
  const toggle = () => {
    if (busy) return
    setBusy(true)
    setFailed(false)
    const order = casting ? stopCast(apiKey) : startCast(apiKey, camera)
    order
      .then(
        (next) => castPoll.set(apiKey, () => next),
        () => setFailed(true),
      )
      .finally(() => setBusy(false))
  }
  return { available: !demo && data !== undefined, casting, busy, failed, toggle }
}
