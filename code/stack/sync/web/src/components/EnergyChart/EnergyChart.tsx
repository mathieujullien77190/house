import { useEffect, useState } from 'react'
import { fetchEnergyLive, fetchEnergySeries, fetchTemperatures } from '@/lib/api'
import type { EnergyPoint, EnergySource, HeatingRun, LivePoint, TemperaturePoint } from '@/types'
import { DEFAULT_RANGE, DEFAULT_SOURCES, HOUR_SECONDS, INSTANT_NOTE, PERIOD_LABELS, SOURCES, TEMPERATURE_NOTE } from './constants'
import type { RangeId } from './constants'
import { buildLiveSeries, buildSeries, buildTemperatureSeries, buildTotals, dayText, noteOf, sumTotals, temperatureDays, timeLabels, windowOf } from './helpers'
import type { EnergyChartProps } from './types'
import EnergyChartUI from './UI'

/** Le graphique de la consommation dans le temps : on choisit la période (fixe ou deux dates), la grandeur (puissance, énergie, coût) et les sources à montrer. */
const EnergyChart = ({ refreshTick, tree }: EnergyChartProps) => {
  const [points, setPoints] = useState<EnergyPoint[]>([])
  const [runs, setRuns] = useState<HeatingRun[]>([])
  const [live, setLive] = useState<LivePoint[]>([])
  const [temperatures, setTemperatures] = useState<TemperaturePoint[]>([])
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
        // En vue « Instant », les mesures de la dernière heure en plus des cumuls par heure (pour le tableau).
        // Des températures illisibles ne privent pas de la consommation.
        const [result, measures, degrees] = await Promise.all([
          fetchEnergySeries(asked.from, asked.to),
          range === 'instant' ? fetchEnergyLive() : [],
          fetchTemperatures(temperatureDays(asked.from, at)).catch(() => []),
        ])
        if (!cancelled) {
          setTemperatures(degrees)
          setLive(measures)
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
  // En vue « Instant », seule l'heure en cours est comptée (`buildTotals` retire une heure au début de la fenêtre).
  const instant = range === 'instant'
  const counted = instant ? { from: Math.floor(window.to / HOUR_SECONDS) * HOUR_SECONDS + HOUR_SECONDS, to: window.to } : window
  const totals = buildTotals(points, SOURCES.map((source) => source.id), counted)
  const degrees = buildTemperatureSeries(temperatures, shown, window)
  const note = instant ? INSTANT_NOTE : noteOf(window, shown.includes('heating'))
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
      series={[...(instant ? buildLiveSeries(live, shown, window) : buildSeries(points, shown, window, runs)), ...degrees]}
      domain={window}
      timeLabels={timeLabels(window)}
      note={degrees.length > 0 ? `${note} ${TEMPERATURE_NOTE}` : note}
      sum={sumTotals(totals)}
      tree={tree}
      period={Object.fromEntries(totals.map((total) => [total.id, { kwh: total.kwh, cost: total.cost }]))}
      periodLabel={PERIOD_LABELS[range]}
    />
  )
}

export default EnergyChart
