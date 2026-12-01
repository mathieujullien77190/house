import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Timeline, type TimelineMarker } from '../../../src'
import { boxed } from '../../decorators'
import { prose } from '../../i18n'
import { source } from '../../source'
import en from './Timeline.en.md?raw'
import fr from './Timeline.fr.md?raw'
import dayCode from './Day.source.md?raw'
import verticalCode from './Vertical.source.md?raw'

type RangeId = '10m' | '1h' | '6h' | '24h'

const RANGES: { id: RangeId; label: string }[] = [
  { id: '10m', label: '10 min' },
  { id: '1h', label: '1 h' },
  { id: '6h', label: '6 h' },
  { id: '24h', label: '24 h' },
]

const TICKS = ['18:00', '21:00', '00:00', '03:00', '06:00', '09:00', '12:00', '15:00'].map((label, i) => ({ x: 6 + i * 12.5, label }))

const MARKERS: TimelineMarker[] = [
  { id: 'a', x: 22, width: 1.2, text: 'person · 25/10/2026 22:10 · 15 s', selected: false, ongoing: false },
  { id: 'b', x: 61, width: 2.4, text: 'person · 25/10/2026 07:30 · 21 s', selected: true, ongoing: false },
  { id: 'c', x: 84.5, width: 2.5, text: 'person · 25/10/2026 15:58 · en cours', selected: false, ongoing: true },
  // Clips repérés par Claude : une couleur par catégorie.
  { id: 'd', x: 30, width: 1.2, text: 'Humain · 25/10/2026 23:10', selected: false, ongoing: false, claude: 'person' },
  { id: 'e', x: 36, width: 1.2, text: 'Oiseau · 26/10/2026 00:20', selected: false, ongoing: false, claude: 'bird' },
  { id: 'f', x: 42, width: 1.2, text: 'Chat · 26/10/2026 01:30', selected: false, ongoing: false, claude: 'cat' },
  { id: 'g', x: 48, width: 1.2, text: 'Autre animal · 26/10/2026 02:40', selected: false, ongoing: false, claude: 'animal' },
  { id: 'h', x: 70, width: 1.2, text: 'Autre · 26/10/2026 11:00', selected: false, ongoing: false, claude: 'other' },
]

const COVERAGE = [
  { x: 0, width: 40 },
  { x: 55, width: 45 },
]

/** La story tient la fenêtre et la sélection ; dans l'app, un hook calcule positions et graduations. */
const Day = ({ vertical = false }: { vertical?: boolean }) => {
  const [range, setRange] = useState<RangeId | ''>('24h')
  const [selected, setSelected] = useState('b')
  const [cursorX, setCursorX] = useState<number | null>(61)
  return (
    <Timeline
      vertical={vertical}
      ranges={RANGES}
      range={range}
      live
      ticks={TICKS}
      markers={MARKERS.map((marker) => ({ ...marker, selected: marker.id === selected }))}
      coverage={COVERAGE}
      nowX={87}
      extra={<span className="text-xs text-muted">×1</span>}
      cursorX={cursorX}
      onRange={setRange}
      onNow={() => {
        setSelected('')
        setCursorX(null)
      }}
      onSelect={(id) => {
        const marker = MARKERS.find((m) => m.id === id)
        setSelected(id)
        if (marker) setCursorX(marker.x)
      }}
    />
  )
}

const meta: Meta<typeof Timeline> = {
  title: 'Caméras/Timeline',
  component: Timeline,
  decorators: [boxed],
  parameters: prose({ fr, en }),
}

export default meta

export const DayStory: StoryObj<typeof Timeline> = {
  name: 'Day',
  parameters: source(dayCode),
  render: () => <Day />,
}

export const VerticalStory: StoryObj<typeof Timeline> = {
  name: 'Vertical',
  parameters: source(verticalCode),
  render: () => <Day vertical />,
}
