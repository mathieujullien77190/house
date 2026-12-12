import { useEffect, useState } from 'react'
import { fetchAbsence, fetchVacation, lightsOffAll, setAbsence } from '@/lib/api'
import { usePageVisible } from '@/lib/usePageVisible'
import type { AbsenceState, VacationState } from '@/types'
import HomeBarUI from './UI'
import { ERROR_TEXT, NO_LIGHT_TEXT, OFF_RESULT_TEXT, POLL_MS } from './constants'
import type { HomeBarProps } from './types'

/** La barre de la Home : éteindre toutes les lumières (sauf la volière), « Je pars » / « Je reviens » (l'absence), et l'état (vacances, absent, présent) (relu toutes les 30 s, page visible et Home affichée). */
const HomeBar = ({ apiKey, active = true }: HomeBarProps) => {
  const [absence, setAbsenceState] = useState<AbsenceState | null>(null)
  const [vacation, setVacation] = useState<VacationState | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const visible = usePageVisible()

  useEffect(() => {
    if (!visible || !active) return
    let cancelled = false
    const load = () => {
      void fetchAbsence(apiKey).then((next) => !cancelled && setAbsenceState(next)).catch(() => undefined)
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

  const onAbsence = () =>
    run(async () => {
      const next = await setAbsence(apiKey, !absence?.away)
      setAbsenceState({ away: next.away, since: next.since })
    })

  return <HomeBarUI absence={absence} vacation={vacation} busy={busy} message={message} onLightsOff={onLightsOff} onAbsence={onAbsence} />
}

export default HomeBar
