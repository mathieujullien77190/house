import { useEffect, useState } from 'react'
import { fetchAbsence, fetchIntrusion, fetchVacation, lightsOffAll, setAbsence, setIntrusion } from '@/lib/api'
import { usePageVisible } from '@/lib/usePageVisible'
import type { AbsenceState, IntrusionState, VacationState } from '@/types'
import HomeBarUI from './UI'
import { ERROR_TEXT, INTRUSION_RESULT_TEXT, NO_LIGHT_TEXT, OFF_RESULT_TEXT, POLL_MS } from './constants'
import type { HomeBarProps } from './types'

/** La barre de la Home : éteindre toutes les lumières (sauf la volière), « Je pars » / « Je reviens » (l'absence), et l'état (vacances, absent, présent) (relu toutes les 30 s, page visible et Home affichée). */
const HomeBar = ({ apiKey, active = true }: HomeBarProps) => {
  const [absence, setAbsenceState] = useState<AbsenceState | null>(null)
  const [vacation, setVacation] = useState<VacationState | null>(null)
  const [intrusion, setIntrusionState] = useState<IntrusionState | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const visible = usePageVisible()

  useEffect(() => {
    if (!visible || !active) return
    let cancelled = false
    const load = () => {
      void fetchAbsence(apiKey).then((next) => !cancelled && setAbsenceState(next)).catch(() => undefined)
      void fetchIntrusion(apiKey).then((next) => !cancelled && setIntrusionState(next)).catch(() => undefined)
      void fetchVacation(apiKey).then((next) => !cancelled && setVacation(next)).catch(() => undefined)
    }
    load()
    const timer = window.setInterval(load, POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [apiKey, visible, active])

  const run = (order: () => Promise<void>) => {
    setBusy(true)
    setMessage('')
    order()
      .catch(() => setMessage(ERROR_TEXT))
      .finally(() => setBusy(false))
  }

  const onLightsOff = () =>
    run(async () => {
      const result = await lightsOffAll(apiKey)
      setMessage(result.off === 0 && result.failed === 0 ? NO_LIGHT_TEXT : OFF_RESULT_TEXT(result.off, result.failed))
    })

  // Arrêtée : premier clic = demande confirmation, second = lance l'alarme et les lampes. En cours : un clic l'arrête tout de suite.
  const onIntrusion = () => {
    if (!intrusion?.active && !confirming) {
      setMessage('')
      setConfirming(true)
      return
    }
    const start = !intrusion?.active
    setConfirming(false)
    run(async () => {
      const result = await setIntrusion(apiKey, start)
      setIntrusionState({ active: result.active, since: result.since })
      if (start) {
        const detail = result as IntrusionState & { lights?: number; alarm?: boolean | null }
        setMessage(INTRUSION_RESULT_TEXT(detail.lights ?? 0, detail.alarm ?? null))
      }
    })
  }

  const onAbsence = () =>
    run(async () => {
      const next = await setAbsence(apiKey, !absence?.away)
      setAbsenceState({ away: next.away, since: next.since })
    })

  return <HomeBarUI absence={absence} vacation={vacation} intrusion={intrusion} confirming={confirming} busy={busy} message={message} onLightsOff={onLightsOff} onAbsence={onAbsence} onIntrusion={onIntrusion} onIntrusionCancel={() => setConfirming(false)} />
}

export default HomeBar
