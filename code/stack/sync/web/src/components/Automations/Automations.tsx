import { useEffect, useState } from 'react'
import { fetchSettings, fetchSunsetLights } from '@/lib/api'
import AutomationsUI from './UI'
import { buildGroups } from './helpers'
import type { AutomationsProps, LiveSources } from './types'

const EMPTY: LiveSources = { cameras: null, sunset: null }

/**
 * L'onglet « Automatisations » : le catalogue écrit à la main (`AUTOMATIONS`), plus l'état du moment de celles que House Sync règle lui-même
 * (réglages des caméras, allumage au coucher du soleil), relus à chaque rafraîchissement. Une lecture ratée laisse seulement l'état vide.
 */
const Automations = ({ refreshTick }: AutomationsProps) => {
  const [sources, setSources] = useState<LiveSources>(EMPTY)

  useEffect(() => {
    let cancelled = false
    void Promise.all([fetchSettings().catch(() => null), fetchSunsetLights().catch(() => null)]).then(([cameras, sunset]) => {
      if (!cancelled) setSources({ cameras, sunset })
    })
    return () => {
      cancelled = true
    }
  }, [refreshTick])

  return <AutomationsUI groups={buildGroups(sources)} />
}

export default Automations
