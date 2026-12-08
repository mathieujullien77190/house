import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MultiLineChart, Tabs, type ChartSeries } from '../../../src'
import { boxed } from '../../decorators'
import { prose } from '../../i18n'
import { source } from '../../source'
import en from './MultiLineChart.en.md?raw'
import fr from './MultiLineChart.fr.md?raw'
import temperaturesCode from './Temperatures.source.md?raw'
import zoomCode from './Zoom.source.md?raw'

/** Le 7 décembre 2026 à midi (secondes) : la fin des courbes. */
const END = 1796641200
const HOUR = 3600

/** Une courbe d'un point par heure sur `hours` heures, qui ondule autour de `base`. */
const wave = (hours: number, base: number, swing: number, shift: number) =>
  Array.from({ length: hours + 1 }, (_, index) => ({ x: END - (hours - index) * HOUR, y: base + swing * Math.sin((index + shift) / 4) }))

const TEMPERATURES: ChartSeries[] = [
  { id: 'outside', label: 'Dehors', tone: 'accent', points: wave(24, 3, 4, 0) },
  { id: 'aviary', label: 'Volière', tone: 'orange', points: wave(24, 6, 3, 2) },
  { id: 'wind', label: 'Vent', tone: 'muted', bars: true, points: wave(24, 4, 2, 5) },
]

type Period = 'day' | 'week'

const PERIODS: { id: Period; label: string }[] = [
  { id: 'day', label: '24 h' },
  { id: 'week', label: '7 j' },
]

const POWER: Record<Period, ChartSeries[]> = {
  day: [{ id: 'heater', label: 'Chauffage', tone: 'orange', points: wave(24, 400, 350, 0) }],
  week: [{ id: 'heater', label: 'Chauffage', tone: 'orange', points: wave(168, 400, 350, 0) }],
}

/** La période est au parent : la changer change `zoomKey`, donc revient à la vue entière. */
const ZoomDemo = () => {
  const [period, setPeriod] = useState<Period>('day')
  return (
    <>
      <Tabs label="Période" options={PERIODS} value={period} onChange={setPeriod} />
      <MultiLineChart
        label="Puissance du chauffage"
        unit="W"
        series={POWER[period]}
        startLabel={period === 'day' ? '−24 h' : '−7 j'}
        endLabel="maintenant"
        emptyText="Pas encore de mesure"
        zoomable
        zoomKey={period}
        pickable
      />
    </>
  )
}

const meta: Meta<typeof MultiLineChart> = {
  title: 'Données/MultiLineChart',
  component: MultiLineChart,
  decorators: [boxed],
  parameters: prose({ fr, en }),
}

export default meta

export const Temperatures: StoryObj<typeof MultiLineChart> = {
  name: 'Températures',
  parameters: source(temperaturesCode),
  args: {
    label: 'Températures des dernières 24 heures',
    unit: '°C',
    series: TEMPERATURES,
    startLabel: '−24 h',
    endLabel: 'maintenant',
    emptyText: 'Pas encore de mesure',
  },
}

export const Zoom: StoryObj<typeof MultiLineChart> = {
  parameters: source(zoomCode),
  render: () => <ZoomDemo />,
}
