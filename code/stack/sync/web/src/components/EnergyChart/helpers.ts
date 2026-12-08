import type { ChartSeries } from '@house/ui'
import type { EnergyPoint, EnergySource, HeatingRun, LivePoint, TemperaturePoint } from '@/types'
import { DAY_SECONDS, HEATER_WATTS, HOUR_SECONDS, RANGE_DAYS, RUN_STEP_SECONDS, RUNS_MAX_DAYS, RUNS_NOTE, SOURCES, STEPS, TEMPERATURE_MAX_DAYS, TEMPERATURES, TIME_MARKS } from './constants'
import type { RangeId } from './constants'
import type { SourceTotal } from './types'

/** Le jour d'aujourd'hui moins `back` jours, au format des champs de date (AAAA-MM-JJ, heure du navigateur). */
export const dayText = (now: number, back = 0): string => {
  const date = new Date((now - back * DAY_SECONDS) * 1000)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** Le début (secondes) du jour `day` (AAAA-MM-JJ), heure du navigateur ; null si la date est vide ou fausse. */
export const dayStart = (day: string): number | null => {
  const time = new Date(`${day}T00:00:00`).getTime()
  return Number.isNaN(time) ? null : Math.floor(time / 1000)
}

/** La fenêtre (secondes) de la période : fixe (N jours avant `now`) ou choisie à la main (du début de `from` à la fin de `to`, pas après `now`). */
export const windowOf = (range: RangeId, now: number, from: string, to: string): { from: number; to: number } => {
  if (range !== 'custom') return { from: now - RANGE_DAYS[range] * DAY_SECONDS, to: now }
  const start = dayStart(from) ?? now - DAY_SECONDS
  const end = Math.min(now, (dayStart(to) ?? now) + DAY_SECONDS)
  return end > start ? { from: start, to: end } : { from: start, to: start + DAY_SECONDS }
}

/** L'intervalle de moyenne de la fenêtre (une ligne de `STEPS`). */
export const stepOf = (window: { from: number; to: number }): (typeof STEPS)[number] => STEPS.find((step) => window.to - window.from <= step.maxDays * DAY_SECONDS) ?? STEPS[STEPS.length - 1]

/** Les chauffes sont dessinées une à une sur une fenêtre courte. */
export const showsRuns = (window: { from: number; to: number }): boolean => window.to - window.from <= RUNS_MAX_DAYS * DAY_SECONDS

/** La phrase sous le graphique : l'intervalle de moyenne, et les chauffes si elles sont dessinées une à une. */
export const noteOf = (window: { from: number; to: number }, heatingShown: boolean): string => `${stepOf(window).note}${heatingShown && showsRuns(window) ? ` ${RUNS_NOTE}` : ''}`

/** Le début (secondes) du jour local qui contient `at`. */
const dayOf = (at: number): number => {
  const date = new Date(at * 1000)
  return Math.floor(new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() / 1000)
}

/** La courbe des chauffes : à zéro entre deux chauffes, chaque chauffe à ses puissances mesurées (toutes les 10 s) ou, non mesurée, en palier à la puissance du radiateur. */
export const runPoints = (runs: HeatingRun[], window: { from: number; to: number }): { x: number; y: number }[] => {
  const points: { x: number; y: number }[] = []
  for (const run of runs) {
    const flat = run.mean ?? HEATER_WATTS
    const values = run.watts.length > 0 ? run.watts : [flat, flat]
    const step = run.watts.length > 0 ? RUN_STEP_SECONDS : run.seconds
    points.push({ x: run.at - 1, y: 0 })
    values.forEach((watts, index) => points.push({ x: run.at + index * step, y: watts }))
    points.push({ x: run.at + (values.length - 1) * step + 1, y: 0 })
  }
  const first = points[0]
  const last = points[points.length - 1]
  return [...(first.x > window.from ? [{ x: window.from, y: 0 }] : []), ...points, ...(last.x < window.to ? [{ x: window.to, y: 0 }] : [])]
}

/**
 * Les courbes des sources affichées : les points de la fenêtre regroupés par heure ou par jour, dans la grandeur choisie.
 * Une fenêtre qui commence avant le premier relevé d'une source : sa courbe ne commence qu'à ce relevé (aucun zéro inventé).
 */
export const buildSeries = (points: EnergyPoint[], shown: EnergySource[], window: { from: number; to: number }, runs: HeatingRun[] = []): ChartSeries[] => {
  const hours = stepOf(window).hours
  const stepSeconds = hours * HOUR_SECONDS
  return SOURCES.filter((source) => shown.includes(source.id)).flatMap((source) => {
    // Le chauffage en puissance, sur une fenêtre courte : ses vraies chauffes (0 W, puis la puissance mesurée, puis 0 W), pas sa moyenne par heure, qui l'aplatit.
    if (source.id === 'heating' && runs.length > 0 && showsRuns(window)) return [{ id: source.id, label: source.label, tone: source.tone, points: runPoints(runs, window) }]
    // Chaque tranche : l'énergie de ses heures et leur nombre ; la puissance moyenne est l'énergie divisée par les heures réellement relevées (une tranche en cours n'est pas sous-estimée).
    const groups = new Map<number, { wh: number; hours: number }>()
    for (const point of points) {
      if (point.source !== source.id || point.at < window.from - HOUR_SECONDS || point.at > window.to) continue
      // Par jour : le jour local ; sinon des tranches comptées depuis le début du jour local du point.
      const day = dayOf(point.at)
      const key = hours >= 24 ? day : day + Math.floor((point.at - day) / stepSeconds) * stepSeconds
      const group = groups.get(key) ?? { wh: 0, hours: 0 }
      group.wh += point.wh
      group.hours += 1
      groups.set(key, group)
    }
    const chart = [...groups.entries()].sort(([a], [b]) => a - b).map(([x, group]) => ({ x, y: group.wh / group.hours }))
    // Un seul point (un suivi qui vient de commencer) ne dessine aucune courbe : on part de zéro au pas d'avant.
    const drawn = chart.length === 1 ? [{ x: chart[0].x - stepSeconds, y: 0 }, ...chart] : chart
    return drawn.length > 0 ? [{ id: source.id, label: source.label, tone: source.tone, points: drawn }] : []
  })
}

/** Les courbes de la vue « Instant » : les mesures telles quelles, sans moyenne. */
export const buildLiveSeries = (points: LivePoint[], shown: EnergySource[], window: { from: number; to: number }): ChartSeries[] =>
  SOURCES.filter((source) => shown.includes(source.id)).flatMap((source) => {
    const mine = points.filter((point) => point.source === source.id && point.at >= window.from && point.at <= window.to).map((point) => ({ x: point.at, y: point.watts }))
    return mine.length > 0 ? [{ id: source.id, label: source.label, tone: source.tone, points: mine }] : []
  })

/** Le nombre de jours de températures à demander pour couvrir la fenêtre. */
export const temperatureDays = (from: number, now: number): number => Math.min(TEMPERATURE_MAX_DAYS, Math.max(1, Math.ceil((now - from) / DAY_SECONDS) + 1))

/**
 * Les courbes de températures des sources affichées. Un relevé par heure : on garde les deux heures d'avant la fenêtre (le trait part du bord gauche)
 * et un dernier relevé récent est prolongé jusqu'au bord droit.
 */
export const buildTemperatureSeries = (points: TemperaturePoint[], shown: EnergySource[], window: { from: number; to: number }): ChartSeries[] => {
  const margin = 2 * HOUR_SECONDS
  const of = (column: string) => points.filter((point) => point.name === column && point.at >= window.from - margin && point.at <= window.to)
  return TEMPERATURES.filter((temperature) => shown.includes(temperature.source)).flatMap((temperature) => {
    const first = of(temperature.column)
    const covers = first.length > 0 && first[0].at <= window.from + margin
    const chosen = covers || !temperature.fallback || of(temperature.fallback.column).length === 0 ? temperature : temperature.fallback
    const drawn = of(chosen.column).map((point) => ({ x: point.at, y: point.celsius }))
    if (drawn.length === 0) return []
    const last = drawn[drawn.length - 1]
    if (last.x < window.to && last.x >= window.to - margin) drawn.push({ x: window.to, y: last.y })
    return [{ id: `temperature-${temperature.column}`, label: chosen.label, tone: temperature.tone, points: drawn, axis: 'right' as const }]
  })
}

/** Le total de chaque source affichée sur la fenêtre. */
export const buildTotals = (points: EnergyPoint[], shown: EnergySource[], window: { from: number; to: number }): SourceTotal[] =>
  SOURCES.filter((source) => shown.includes(source.id)).map((source) => {
    const mine = points.filter((point) => point.source === source.id && point.at >= window.from - HOUR_SECONDS && point.at <= window.to)
    return { id: source.id, label: source.label, kwh: mine.reduce((sum, point) => sum + point.wh, 0) / 1000, cost: mine.reduce((sum, point) => sum + point.cost, 0) }
  })

/** La somme des sources affichées, sans compter deux fois ce que la baie mesurée contient déjà (caméras, mini PC) quand elle est affichée avec eux. */
export const sumTotals = (totals: SourceTotal[]): { kwh: number; cost: number } => {
  const withRack = totals.some((total) => total.id === 'rack')
  const counted = totals.filter((total) => !(withRack && (total.id === 'cameras' || total.id === 'machine')))
  return { kwh: counted.reduce((sum, total) => sum + total.kwh, 0), cost: counted.reduce((sum, total) => sum + total.cost, 0) }
}

/** Les repères de temps sous le graphique : l'heure sur une journée, le jour au-delà, le mois sur une longue période. */
export const timeLabels = (window: { from: number; to: number }): string[] => {
  const span = window.to - window.from
  return Array.from({ length: TIME_MARKS }, (_, index) => {
    const date = new Date((window.from + (span * index) / (TIME_MARKS - 1)) * 1000)
    if (span <= DAY_SECONDS) return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    if (span > 60 * DAY_SECONDS) return date.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' })
    return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })
  })
}

export const kwhText = (kwh: number): string => `${kwh.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kWh`
export const euroText = (euros: number): string => `${euros.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
