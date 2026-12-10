import { useEffect, useState } from 'react'
import { fetchAlarms, ringAlarm, saveAlarms, stopAlarm } from '@/lib/api'
import { usePageVisible } from '@/lib/usePageVisible'
import type { AlarmsState } from '@/types'
import AlarmsUI from './UI'
import { POLL_MS, RING_ERROR, SAVE_ERROR, TEST_SOUND } from './constants'
import { soundOf, withPatch } from './helpers'
import type { AlarmsProps } from './types'

/** La page Alarmes : les créneaux de l'enceinte Google Home (toutes les 30 min), chacun avec son ON / OFF (le son est choisi tout seul), un essai et un arrêt. */
const Alarms = ({ apiKey }: AlarmsProps) => {
  const [state, setState] = useState<AlarmsState | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const visible = usePageVisible()

  useEffect(() => {
    if (!visible) return
    let cancelled = false
    const load = () =>
      fetchAlarms(apiKey)
        .then((next) => {
          if (!cancelled) setState(next)
        })
        .catch(() => undefined)
    void load()
    const timer = window.setInterval(() => void load(), POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [apiKey, visible])

  // Le créneau change tout de suite ; un refus de l'API le remet comme avant, avec un message.
  const save = (patch: Record<string, number | null>) => {
    setError('')
    setBusy(true)
    setState((current) => current && withPatch(current, patch))
    saveAlarms(apiKey, patch)
      .then(setState)
      .catch(() => {
        setError(SAVE_ERROR)
        return fetchAlarms(apiKey).then(setState)
      })
      .catch(() => undefined)
      .finally(() => setBusy(false))
  }

  const ring = (action: () => Promise<AlarmsState>) => {
    setError('')
    setBusy(true)
    action()
      .then(setState)
      .catch(() => setError(RING_ERROR))
      .finally(() => setBusy(false))
  }

  return (
    <AlarmsUI
      state={state}
      error={error}
      busy={busy}
      onSlotOn={(time, on) => save({ [time]: on ? soundOf(time) : null })}
      onRing={() => ring(() => ringAlarm(apiKey, TEST_SOUND))}
      onStop={() => ring(() => stopAlarm(apiKey))}
    />
  )
}

export default Alarms
