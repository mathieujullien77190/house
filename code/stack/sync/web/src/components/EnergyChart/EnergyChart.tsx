import { useEffect, useState } from 'react'
import { fetchEnergySeries } from '@/lib/api'
import type { EnergyPoint, EnergySource, HeatingRun } from '@/types'
import { DEFAULT_RANGE, DEFAULT_SOURCES, PERIOD_LABELS, SOURCES } from './constants'
import type { RangeId } from './constants'
import { buildSeries, buildTotals, dayText, noteOf, sumTotals, timeLabels, windowOf } from './helpers'
import type { EnergyChartProps } from './types'
import EnergyChartUI from './UI'

/** Le graphique de la consommation dans le temps : on choisit la période (fixe ou deux dates), la grandeur (puissance, énergie, coût) et les sources à montrer. */
const EnergyChart = ({ refreshTick, tree }: EnergyChartProps) => {
  const [points, setPoints] = useState<EnergyPoint[]>([])
  const [runs, setRuns] = useState<HeatingRun[]>([])
  // L'instant de la dernière lecture : une période fixe va de là à N jours en arrière.
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000))
  const [range, setRange] = useState<RangeId>(DEFAULT_RANGE)
  const [from, setFrom] = useState(() => dayText(Math.floor(Date.now() / 1000), 7))
  const [to, setTo] = useState(() => dayText(Math.floor(Date.now() / 1000)))
  const [shown, setShown] = useState<EnergySource[]>(DEFAULT_SOURCES)
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const at = Math.floor(Date.now() / 1000)
      const asked = windowOf(range, at, from, to)
      try {
        const result = await fetchEnergySeries(asked.from, asked.to)
        if (!cancelled) {
          setPoints(result.points)
          setRuns(result.runs)
          setNow(at)
        }
      } catch {
        // Le graphique garde ce qu'il montre ; le prochain rafraîchissement réessaie.
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [refreshTick, range, from, to])
  const window = windowOf(range, now, from, to)
  // La période de chaque source, affichée ou non : le tableau les montre toutes.
  const totals = buildTotals(points, SOURCES.map((source) => source.id), window)
  return (
    <EnergyChartUI
      range={range}
      onRange={setRange}
      from={from}
      to={to}
      onFrom={setFrom}
      onTo={setTo}
      shown={shown}
      onToggle={(source) => setShown((current) => (current.includes(source) ? current.filter((id) => id !== source) : [...current, source]))}
      series={buildSeries(points, shown, window, runs)}
      domain={window}
      timeLabels={timeLabels(window)}
      note={noteOf(window, shown.includes('heating'))}
      sum={sumTotals(totals)}
      tree={tree}
      period={Object.fromEntries(totals.map((total) => [total.id, { kwh: total.kwh, cost: total.cost }]))}
      periodLabel={PERIOD_LABELS[range]}
    />
  )
}

export default EnergyChart
