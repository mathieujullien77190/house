import { describe, expect, it } from 'vitest'
import type { EnergyPoint, HeatingRun, TemperaturePoint } from '@/types'
import { DAY_SECONDS, HEATER_WATTS, HOUR_SECONDS, RUNS_NOTE, STEPS, TEMPERATURE_MAX_DAYS } from './constants'
import { buildSeries, buildTemperatureSeries, buildTotals, dayStart, dayText, euroText, kwhText, noteOf, runPoints, showsRuns, stepOf, sumTotals, temperatureDays, timeLabels, windowOf } from './helpers'

/** Minuit du 8 décembre 2026, heure du navigateur (les essais ne dépendent pas du fuseau). */
const DAY = Math.floor(new Date(2026, 11, 8).getTime() / 1000)
const NOON = DAY + 12 * HOUR_SECONDS
const point = (source: EnergyPoint['source'], at: number, wh: number, cost = 0): EnergyPoint => ({ source, at, wh, cost })

describe('dates et fenêtre', () => {
  it('dayText : le jour au format des champs de date, aujourd’hui ou des jours en arrière', () => {
    expect(dayText(NOON)).toBe('2026-12-08')
    expect(dayText(NOON, 7)).toBe('2026-12-01')
  })

  it('dayStart : le début du jour ; null pour une date vide ou fausse', () => {
    expect(dayStart('2026-12-08')).toBe(DAY)
    expect(dayStart('')).toBeNull()
  })

  it('windowOf : une période fixe finit maintenant', () => {
    expect(windowOf('day', NOON, '', '')).toEqual({ from: NOON - DAY_SECONDS, to: NOON })
    expect(windowOf('week', NOON, '', '')).toEqual({ from: NOON - 7 * DAY_SECONDS, to: NOON })
    expect(windowOf('all', NOON, '', '')).toEqual({ from: NOON - 400 * DAY_SECONDS, to: NOON })
  })

  it('windowOf : deux dates, du début de la première à la fin de la seconde, jamais après maintenant', () => {
    expect(windowOf('custom', NOON, '2026-12-01', '2026-12-03')).toEqual({ from: DAY - 7 * DAY_SECONDS, to: DAY - 4 * DAY_SECONDS })
    expect(windowOf('custom', NOON, '2026-12-01', '2026-12-08')).toEqual({ from: DAY - 7 * DAY_SECONDS, to: NOON })
    // Des dates vides : la dernière journée.
    expect(windowOf('custom', NOON, '', '')).toEqual({ from: NOON - DAY_SECONDS, to: NOON })
    // Une fin avant le début : une journée à partir du début.
    expect(windowOf('custom', NOON, '2026-12-05', '2026-12-01')).toEqual({ from: DAY - 3 * DAY_SECONDS, to: DAY - 2 * DAY_SECONDS })
  })

  it('stepOf : l’intervalle de moyenne grandit avec la période', () => {
    expect(stepOf({ from: 0, to: DAY_SECONDS }).hours).toBe(1)
    expect(stepOf({ from: 0, to: 7 * DAY_SECONDS }).hours).toBe(3)
    expect(stepOf({ from: 0, to: 30 * DAY_SECONDS }).hours).toBe(12)
    expect(stepOf({ from: 0, to: 400 * DAY_SECONDS }).hours).toBe(24)
    // Une fenêtre illisible : le plus grand intervalle.
    expect(stepOf({ from: 0, to: Number.NaN })).toBe(STEPS[STEPS.length - 1])
  })

  it('showsRuns et noteOf : les chauffes une à une seulement sur une fenêtre courte, et si le chauffage est affiché', () => {
    expect(showsRuns({ from: 0, to: 2 * DAY_SECONDS })).toBe(true)
    expect(showsRuns({ from: 0, to: 2 * DAY_SECONDS + 1 })).toBe(false)
    expect(noteOf({ from: 0, to: DAY_SECONDS }, true)).toBe(`Moyenne par heure. ${RUNS_NOTE}`)
    expect(noteOf({ from: 0, to: DAY_SECONDS }, false)).toBe('Moyenne par heure.')
    expect(noteOf({ from: 0, to: 7 * DAY_SECONDS }, true)).toBe('Moyenne par tranche de 3 heures.')
  })

  it('timeLabels : cinq repères, l’heure sur une journée, le jour au-delà, le mois sur une longue période', () => {
    const day = timeLabels({ from: DAY, to: DAY + DAY_SECONDS })
    expect(day).toEqual(['00:00', '06:00', '12:00', '18:00', '00:00'])
    const week = timeLabels({ from: DAY, to: DAY + 4 * DAY_SECONDS })
    expect(week).toEqual(['08/12', '09/12', '10/12', '11/12', '12/12'])
    const year = timeLabels({ from: DAY - 400 * DAY_SECONDS, to: DAY })
    expect(year).toHaveLength(5)
    expect(year[4]).toMatch(/déc\. 26/)
  })
})

describe('runPoints', () => {
  const window = { from: DAY, to: DAY + DAY_SECONDS }

  it('une chauffe mesurée : à zéro avant, ses puissances toutes les 10 s, à zéro après, et la fenêtre bordée de zéros', () => {
    const run: HeatingRun = { at: DAY + 100, seconds: 300, watts: [1800, 1810, 1790], mean: 1800 }
    expect(runPoints([run], window)).toEqual([
      { x: DAY, y: 0 },
      { x: DAY + 99, y: 0 },
      { x: DAY + 100, y: 1800 },
      { x: DAY + 110, y: 1810 },
      { x: DAY + 120, y: 1790 },
      { x: DAY + 121, y: 0 },
      { x: DAY + DAY_SECONDS, y: 0 },
    ])
  })

  it('une chauffe non mesurée : un palier à la puissance du radiateur (ou à sa moyenne connue) sur sa durée', () => {
    const flat: HeatingRun = { at: DAY + 100, seconds: 300, watts: [], mean: null }
    expect(runPoints([flat], window).slice(1, 5)).toEqual([
      { x: DAY + 99, y: 0 },
      { x: DAY + 100, y: HEATER_WATTS },
      { x: DAY + 400, y: HEATER_WATTS },
      { x: DAY + 401, y: 0 },
    ])
    expect(runPoints([{ ...flat, mean: 1500 }], window)[2]).toEqual({ x: DAY + 100, y: 1500 })
  })

  it('une chauffe à cheval sur les bords de la fenêtre : aucun zéro ajouté', () => {
    const run: HeatingRun = { at: DAY, seconds: DAY_SECONDS, watts: [], mean: null }
    const points = runPoints([run], window)
    expect(points[0]).toEqual({ x: DAY - 1, y: 0 })
    expect(points[points.length - 1]).toEqual({ x: DAY + DAY_SECONDS + 1, y: 0 })
    expect(points).toHaveLength(4)
  })
})

describe('buildSeries', () => {
  const points = [point('ac', DAY, 100), point('ac', DAY + HOUR_SECONDS, 200), point('ac', DAY + 3 * HOUR_SECONDS, 300), point('lamps', DAY, 5), point('ac', DAY - 10 * DAY_SECONDS, 999)]

  it('sur une journée : un point par heure, dans l’ordre des sources, seulement celles qui sont affichées et dans la fenêtre', () => {
    const series = buildSeries([...points].reverse(), ['lamps', 'ac', 'rack'], { from: DAY, to: DAY + DAY_SECONDS })
    expect(series.map((line) => line.id)).toEqual(['ac', 'lamps'])
    expect(series[0]).toMatchObject({ label: 'Pompes à chaleur', tone: 'danger' })
    expect(series[0].points).toEqual([
      { x: DAY, y: 100 },
      { x: DAY + HOUR_SECONDS, y: 200 },
      { x: DAY + 3 * HOUR_SECONDS, y: 300 },
    ])
    // Un seul point : la courbe part de zéro au pas d'avant.
    expect(series[1].points).toEqual([
      { x: DAY - HOUR_SECONDS, y: 0 },
      { x: DAY, y: 5 },
    ])
  })

  it('sur une semaine : la moyenne par tranche de 3 heures ; un point après la fenêtre est ignoré', () => {
    const series = buildSeries([...points, point('ac', DAY + 2 * DAY_SECONDS, 999)], ['ac'], { from: DAY - 6 * DAY_SECONDS, to: DAY + DAY_SECONDS })
    expect(series[0].points).toEqual([
      { x: DAY, y: 150 },
      { x: DAY + 3 * HOUR_SECONDS, y: 300 },
    ])
  })

  it('sur une longue période : la moyenne par jour', () => {
    const series = buildSeries([...points, point('ac', DAY + DAY_SECONDS, 50)], ['ac'], { from: DAY - 60 * DAY_SECONDS + DAY_SECONDS, to: DAY + 2 * DAY_SECONDS })
    expect(series[0].points.slice(-2)).toEqual([
      { x: DAY, y: 200 },
      { x: DAY + DAY_SECONDS, y: 50 },
    ])
  })

  it('le chauffage : ses chauffes une à une sur une fenêtre courte, sa moyenne au-delà ou sans chauffe', () => {
    const heating = [point('heating', DAY, 150), point('heating', DAY + HOUR_SECONDS, 50)]
    const run: HeatingRun = { at: DAY + 100, seconds: 300, watts: [1800], mean: 1800 }
    const short = { from: DAY, to: DAY + DAY_SECONDS }
    expect(buildSeries(heating, ['heating'], short, [run])[0].points).toEqual(runPoints([run], short))
    expect(buildSeries(heating, ['heating'], short)[0].points).toEqual([
      { x: DAY, y: 150 },
      { x: DAY + HOUR_SECONDS, y: 50 },
    ])
    expect(buildSeries(heating, ['heating'], { from: DAY - 6 * DAY_SECONDS, to: DAY + DAY_SECONDS }, [run])[0].points).toEqual([{ x: DAY - 3 * HOUR_SECONDS, y: 0 }, { x: DAY, y: 100 }])
  })
})

describe('totaux', () => {
  const window = { from: DAY, to: DAY + DAY_SECONDS }
  const points = [point('ac', DAY, 1000, 0.2), point('ac', DAY + HOUR_SECONDS, 500, 0.1), point('rack', DAY, 60, 0.01), point('cameras', DAY, 20, 0.004), point('machine', DAY, 10, 0.002), point('ac', DAY + 2 * DAY_SECONDS, 999, 9), point('ac', DAY - 2 * HOUR_SECONDS, 999, 9)]

  it('buildTotals : énergie (kWh) et coût de chaque source affichée, sur la fenêtre', () => {
    const totals = buildTotals(points, ['ac', 'lamps'], window)
    expect(totals.map((total) => total.id)).toEqual(['ac', 'lamps'])
    expect(totals[0].kwh).toBeCloseTo(1.5)
    expect(totals[0].cost).toBeCloseTo(0.3)
    expect(totals[1]).toMatchObject({ kwh: 0, cost: 0, label: 'Lampes Hue' })
  })

  it('sumTotals : la baie affichée contient déjà les caméras et le mini PC ; sans elle, ils comptent', () => {
    const withRack = sumTotals(buildTotals(points, ['ac', 'rack', 'cameras', 'machine'], window))
    expect(withRack.kwh).toBeCloseTo(1.56)
    expect(withRack.cost).toBeCloseTo(0.31)
    const without = sumTotals(buildTotals(points, ['ac', 'cameras', 'machine'], window))
    expect(without.kwh).toBeCloseTo(1.53)
    expect(without.cost).toBeCloseTo(0.306)
  })

  it('kwhText et euroText : deux décimales, à la française', () => {
    expect(kwhText(1.5)).toBe('1,50 kWh')
    expect(euroText(0.306)).toBe('0,31 €')
  })
})

describe('températures', () => {
  const window = { from: DAY, to: NOON }
  const reading = (name: string, at: number, celsius = 10): TemperaturePoint => ({ name, at, celsius })

  it('temperatureDays : de quoi couvrir la fenêtre, au moins un jour, jamais plus que le serveur', () => {
    expect(temperatureDays(NOON - DAY_SECONDS, NOON)).toBe(2)
    expect(temperatureDays(NOON + 2 * DAY_SECONDS, NOON)).toBe(1)
    expect(temperatureDays(0, NOON)).toBe(TEMPERATURE_MAX_DAYS)
  })

  it('les courbes suivent les sources affichées, sur l’échelle de droite ; un relevé récent va jusqu’au bord', () => {
    const points = [
      reading('clim_exterieur', DAY, 4),
      reading('clim_exterieur', NOON - HOUR_SECONDS, 6),
      reading('clim_salon', NOON, 20),
      reading('hue_motion_exterieur', DAY + HOUR_SECONDS, 5),
    ]
    const series = buildTemperatureSeries(points, ['ac'], window)
    expect(series.map((s) => s.label)).toEqual(['Dehors (sonde)', 'Salon'])
    expect(series.every((s) => s.axis === 'right')).toBe(true)
    expect(series[0].points).toEqual([{ x: DAY, y: 4 }, { x: NOON - HOUR_SECONDS, y: 6 }, { x: NOON, y: 6 }])
    // Un relevé déjà au bord n’est pas doublé.
    expect(series[1].points).toEqual([{ x: NOON, y: 20 }])
    // Un relevé trop ancien n’est pas prolongé.
    expect(buildTemperatureSeries(points, ['heating'], window)[0].points).toEqual([{ x: DAY + HOUR_SECONDS, y: 5 }])
    expect(buildTemperatureSeries(points, ['rack'], window)).toEqual([])
  })

  it('dehors : la météo quand la sonde ne remonte pas au début de la période, la sonde s’il n’y a pas de météo', () => {
    const late = reading('clim_exterieur', NOON - HOUR_SECONDS)
    expect(buildTemperatureSeries([late, reading('meteo', DAY)], ['ac'], window).map((s) => s.label)).toEqual(['Dehors (météo)'])
    expect(buildTemperatureSeries([reading('meteo', DAY)], ['ac'], window).map((s) => s.label)).toEqual(['Dehors (météo)'])
    expect(buildTemperatureSeries([late], ['ac'], window).map((s) => s.label)).toEqual(['Dehors (sonde)'])
    expect(buildTemperatureSeries([], ['ac', 'heating'], window)).toEqual([])
  })
})
