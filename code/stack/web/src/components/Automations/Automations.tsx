import { useEffect, useState } from 'react'
import { fetchAcOutdoorRule, fetchAcSchedule, fetchAutomations, fetchClaudeAutomations, fetchHeating, fetchShutters, fetchAbsence, fetchCarAbsence, fetchAntiTheft, fetchWifiGuard, setWifiGuard, fetchMotionIntrusion, setMotionIntrusion, fetchFridge, fetchVacation, saveHeating, setAcOutdoorRule, setAcSchedule, setClaudeAutomations, setHueAutomation, setAbsence, setCarAbsence, setAntiTheft, setFridge, setShutterAuto, setVacation, fetchNightClub, setNightClub } from '@/lib/api'
import { usePageVisible } from '@/lib/usePageVisible'
import AutomationsUI from './UI'
import { POLL_MS, TOGGLE_ERROR } from './constants'
import { groupsOf, withToggle, type AutomationSources } from './helpers'
import type { AutomationsProps } from './types'

/** Chaque source lue à part : une source muette (pas de pont, pas de prise…) cache seulement son groupe. */
const readSources = async (apiKey: string): Promise<AutomationSources> => {
  const [nightClub, wifiGuard, carAbsence, absence, fridge, antiTheft, motionIntrusion, vacation, hue, ac, acOutdoor, heating, shutters, claude] = await Promise.all([
    fetchNightClub(apiKey).catch(() => null),
    fetchWifiGuard(apiKey).catch(() => null),
    fetchCarAbsence(apiKey).catch(() => null),
    fetchAbsence(apiKey).catch(() => null),
    fetchFridge(apiKey).catch(() => null),
    fetchAntiTheft(apiKey).catch(() => null),
    fetchMotionIntrusion(apiKey).catch(() => null),
    fetchVacation(apiKey).catch(() => null),
    fetchAutomations(apiKey).catch(() => null),
    fetchAcSchedule(apiKey).catch(() => null),
    fetchAcOutdoorRule(apiKey).catch(() => null),
    fetchHeating(apiKey).catch(() => null),
    fetchShutters(apiKey).catch(() => null),
    fetchClaudeAutomations(apiKey).catch(() => null),
  ])
  return { nightClub, wifiGuard, carAbsence, absence, fridge, antiTheft, motionIntrusion, vacation, hue, ac, acOutdoor, heating, shutters, claude }
}

/** L'ordre qui active ou coupe une automatisation, selon son identifiant (`AutomationRow.id`). */
const send = (apiKey: string, id: string, on: boolean, siren?: boolean): Promise<unknown> => {
  const [kind, first, second] = id.split(':')
  if (kind === 'wifiGuard') return setWifiGuard(apiKey, on)
  if (kind === 'carAbsence') return setCarAbsence(apiKey, on)
  if (kind === 'absence') return setAbsence(apiKey, on)
  if (kind === 'fridge') return setFridge(apiKey, on)
  if (kind === 'nightClub') return setNightClub(apiKey, on)
  if (kind === 'antiTheft') return setAntiTheft(apiKey, on)
  if (kind === 'motionIntrusion') return setMotionIntrusion(apiKey, on, siren)
  if (kind === 'vacation') return setVacation(apiKey, on)
  if (kind === 'hue') return setHueAutomation(apiKey, first, on)
  if (kind === 'ac') return setAcSchedule(apiKey, on)
  if (kind === 'acOutdoor') return setAcOutdoorRule(apiKey, on)
  if (kind === 'heating') return saveHeating(apiKey, { enabled: on })
  if (kind === 'shutter') return setShutterAuto(apiKey, first, { [second]: on })
  return setClaudeAutomations(apiKey, { [first]: on })
}

/** L'onglet Automatisations : les règles des lumières (pont Hue), les clims programmées, la clim du salon selon le dehors, le chauffage, les volets et les automatismes de Claude, chacun avec son ON / OFF. */
const Automations = ({ apiKey }: AutomationsProps) => {
  const [sources, setSources] = useState<AutomationSources | null>(null)
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set())
  const [error, setError] = useState('')
  const visible = usePageVisible()

  useEffect(() => {
    if (!visible) return
    let cancelled = false
    const load = () =>
      readSources(apiKey).then((next) => {
        if (!cancelled) setSources(next)
      })
    void load()
    const timer = window.setInterval(() => void load(), POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [apiKey, visible])

  // L'interrupteur change tout de suite ; un refus de l'API le remet comme avant, avec un message.
  const toggle = (id: string, on: boolean, siren?: boolean) => {
    // Trois positions : un refus remet l'état d'avant, pas seulement l'inverse.
    const before = sources?.motionIntrusion ?? null
    setError('')
    setBusy((current) => new Set([...current, id]))
    setSources((current) => current && withToggle(current, id, on, siren))
    send(apiKey, id, on, siren)
      .catch(() => {
        setSources((current) => current && (id === 'motionIntrusion' ? { ...current, motionIntrusion: before } : withToggle(current, id, !on)))
        setError(TOGGLE_ERROR)
      })
      // Le mode vacances change les autres automatisations : on relit tout de suite.
      .then(() => (id === 'vacation' ? readSources(apiKey).then(setSources) : undefined))
      .finally(() => setBusy((current) => new Set([...current].filter((other) => other !== id))))
  }

  return <AutomationsUI groups={sources && groupsOf(sources)} busy={busy} error={error} onToggle={toggle} />
}

export default Automations
