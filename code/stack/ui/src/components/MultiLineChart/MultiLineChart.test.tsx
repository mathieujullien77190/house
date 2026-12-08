import { fireEvent, render, screen } from '@testing-library/react'
import MultiLineChart from './MultiLineChart'
import { PICK_HINT, ZOOM_HINT, ZOOM_RESET_LABEL } from './constants'
import { barsOf, extentOf, formatEdge, formatPicked, formatTick, pathOf, valueAt, zoomedExtent } from './helpers'
import type { ChartSeries } from './types'

const series: ChartSeries[] = [
  { id: 'a', label: 'Météo', tone: 'accent', points: [{ x: 0, y: 4.2 }, { x: 10, y: 9.7 }] },
  { id: 'b', label: 'Clim salon', tone: 'orange', points: [{ x: 0, y: 19 }, { x: 10, y: 20 }] },
  { id: 'c', label: 'Seul', tone: 'green', points: [{ x: 5, y: 12 }] },
]

describe('MultiLineChart', () => {
  it('trace les séries à deux points et les liste toutes dans la légende', () => {
    const { container } = render(<MultiLineChart series={series} unit="°C" label="Températures" startLabel="il y a 7 j" endLabel="maintenant" emptyText="rien" />)
    expect(container.querySelectorAll('path')).toHaveLength(2)
    expect(screen.getByRole('img', { name: 'Températures' })).toBeInTheDocument()
    expect(screen.getByText('Seul')).toBeInTheDocument()
    expect(screen.getByText('il y a 7 j')).toBeInTheDocument()
    expect(screen.getByText('4 °C')).toBeInTheDocument()
  })

  it('répartit les repères de temps et borne l’échelle au domaine', () => {
    const { container } = render(<MultiLineChart series={series} label="x" emptyText="rien" timeLabels={['lun', 'mar', 'mer']} domain={{ from: 0, to: 20 }} />)
    expect(screen.getByText('mar')).toBeInTheDocument()
    expect(container.querySelector('path')?.getAttribute('d')).toContain('150.0')
  })

  it('une série en bâtons trace un trait par point, même à un seul point', () => {
    const bars: ChartSeries = { id: 'v', label: 'Vent', tone: 'muted', bars: true, points: [{ x: 5, y: 12 }] }
    const { container } = render(<MultiLineChart series={[series[0], bars]} label="x" emptyText="rien" />)
    expect(container.querySelectorAll('path')).toHaveLength(2)
    expect(container.querySelectorAll('path')[1].getAttribute('d')).toContain(' V')
  })

  it('montre le texte vide sans série de deux points', () => {
    render(<MultiLineChart series={[series[2]]} label="x" emptyText="rien" />)
    expect(screen.getByText('rien')).toBeInTheDocument()
  })
})

/** Le graphique, avec une zone de `width` px de large. */
const chart = (width = 300): HTMLElement => {
  const svg = screen.getByRole('img')
  svg.getBoundingClientRect = () => ({ left: 0, top: 0, right: width, bottom: 120, width, height: 120, x: 0, y: 0, toJSON: () => ({}) })
  return svg
}

describe('MultiLineChart zoomable', () => {
  it('sans zoom : pas de consigne ni de bouton ; avec : graphique plus haut, consigne, « Tout voir » seulement une fois zoomé', () => {
    const { rerender } = render(<MultiLineChart series={series} label="x" emptyText="rien" startLabel="avant" endLabel="maintenant" />)
    expect(screen.queryByText(ZOOM_HINT)).toBeNull()
    expect(screen.getByRole('img').getAttribute('class')).toContain('h-[7.5rem]')
    rerender(<MultiLineChart series={series} label="x" emptyText="rien" startLabel="avant" endLabel="maintenant" zoomable />)
    expect(screen.getByText(ZOOM_HINT)).toBeInTheDocument()
    expect(screen.getByRole('img').getAttribute('class')).toContain('h-[13rem]')
    expect(screen.queryByRole('button', { name: ZOOM_RESET_LABEL })).toBeNull()
    expect(screen.getByText('avant')).toBeInTheDocument()
  })

  it('la molette zoome : l’échelle verticale se resserre sur le visible, les bords donnent leur date ; « Tout voir » et une autre clé reviennent à la vue entière', () => {
    const wide: ChartSeries[] = [{ id: 'w', label: 'Puissance', tone: 'accent', points: [{ x: 0, y: 0 }, { x: 5000, y: 10 }, { x: 10000, y: 100 }] }]
    const props = { series: wide, label: 'x', emptyText: 'rien', startLabel: 'avant', endLabel: 'maintenant', unit: 'W', zoomable: true }
    const { rerender } = render(<MultiLineChart {...props} zoomKey="jour" />)
    expect(screen.getByText('100 W')).toBeInTheDocument()
    // Zoom au plus serré sur le bord gauche : seul le premier point reste visible.
    fireEvent.wheel(chart(), { deltaY: -100000, clientX: 0 })
    expect(screen.queryByText('100 W')).toBeNull()
    expect(screen.getAllByText('1 W')).toHaveLength(2)
    expect(screen.queryByText('avant')).toBeNull()
    expect(screen.getByText(formatEdge(0, 200))).toBeInTheDocument()
    expect(screen.getByText(formatEdge(200, 200))).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: ZOOM_RESET_LABEL }))
    expect(screen.getByText('100 W')).toBeInTheDocument()
    expect(screen.getByText('avant')).toBeInTheDocument()
    fireEvent.wheel(chart(), { deltaY: -100000, clientX: 0 })
    expect(screen.queryByText('avant')).toBeNull()
    rerender(<MultiLineChart {...props} zoomKey="semaine" />)
    expect(screen.getByText('avant')).toBeInTheDocument()
  })
})

describe('MultiLineChart pickable', () => {
  it('sans l’option, un clic ne pose rien et aucune consigne n’est montrée', () => {
    const { container } = render(<MultiLineChart series={series} label="x" emptyText="rien" />)
    fireEvent.click(chart(), { clientX: 150 })
    expect(screen.queryByText(PICK_HINT)).toBeNull()
    expect(container.querySelectorAll('line')).toHaveLength(3)
  })

  it('un clic pose un trait : la date exacte et la valeur de chaque courbe à cet instant, sauf hors de la courbe', () => {
    const { container } = render(<MultiLineChart series={series} unit="°C" label="x" emptyText="rien" pickable />)
    expect(screen.getByText(PICK_HINT)).toBeInTheDocument()
    fireEvent.click(chart(), { clientX: 150 })
    expect(screen.queryByText(PICK_HINT)).toBeNull()
    expect(screen.getByText(formatPicked(5))).toBeInTheDocument()
    // Météo : entre 4,2 et 9,7 ; clim : entre 19 et 20 ; « Seul » a un point exactement là.
    expect(screen.getByText('7 °C')).toBeInTheDocument()
    expect(screen.getByText('20 °C', { selector: 'span.flex' })).toBeInTheDocument()
    expect(screen.getByText('12 °C', { selector: 'span.flex' })).toBeInTheDocument()
    const line = container.querySelectorAll('line')[3]
    expect(line.getAttribute('x1')).toBe('150')
    // Au bord droit, « Seul » n’a plus de valeur ; un clic hors du cadre est ramené au bord.
    fireEvent.click(chart(), { clientX: 900 })
    expect(screen.getByText(formatPicked(10))).toBeInTheDocument()
    expect(screen.queryByText('12 °C', { selector: 'span.flex' })).toBeNull()
    expect(container.querySelectorAll('line')[3].getAttribute('x1')).toBe('300')
  })

  it('une zone sans largeur ne pose rien ; une abscisse unique pose le trait au bord gauche', () => {
    const flat: ChartSeries[] = [{ id: 'p', label: 'p', tone: 'muted', points: [{ x: 3, y: 0 }, { x: 3, y: 1 }] }]
    const { container } = render(<MultiLineChart series={flat} label="x" emptyText="rien" pickable />)
    fireEvent.click(chart(0), { clientX: 150 })
    expect(screen.getByText(PICK_HINT)).toBeInTheDocument()
    fireEvent.click(chart(), { clientX: 150 })
    expect(screen.getByText(formatPicked(3))).toBeInTheDocument()
    expect(container.querySelectorAll('line')[3].getAttribute('x1')).toBe('0')
  })

  it('un trait sorti de la fenêtre du zoom n’est plus montré', () => {
    const wide: ChartSeries[] = [{ id: 'w', label: 'Puissance', tone: 'accent', points: [{ x: 0, y: 0 }, { x: 10000, y: 100 }] }]
    render(<MultiLineChart series={wide} label="x" emptyText="rien" zoomable pickable />)
    fireEvent.click(chart(), { clientX: 300 })
    expect(screen.getByText(formatPicked(10000))).toBeInTheDocument()
    fireEvent.wheel(chart(), { deltaY: -100000, clientX: 0 })
    expect(screen.queryByText(formatPicked(10000))).toBeNull()
    expect(screen.getByText(PICK_HINT)).toBeInTheDocument()
    // Avant la fenêtre : zoom sur le bord droit, trait resté au bord gauche.
    fireEvent.click(screen.getByRole('button', { name: ZOOM_RESET_LABEL }))
    fireEvent.click(chart(), { clientX: 0 })
    fireEvent.wheel(chart(), { deltaY: -100000, clientX: 300 })
    expect(screen.getByText(PICK_HINT)).toBeInTheDocument()
  })
})

describe('MultiLineChart, échelle de droite', () => {
  const degrees: ChartSeries = { id: 't', label: 'Dehors', tone: 'danger', axis: 'right', points: [{ x: 0, y: -2 }, { x: 10, y: 8 }] }
  const lone: ChartSeries = { id: 'u', label: 'Salon', tone: 'muted', axis: 'right', points: [{ x: 5, y: 3 }] }

  it('une série de droite a son échelle, son unité et ses pointillés, sans changer l’échelle de gauche', () => {
    const { container } = render(<MultiLineChart series={[series[1], degrees, lone]} unit="W" rightUnit="°C" label="x" emptyText="rien" pickable />)
    expect(screen.getByText('19 W')).toBeInTheDocument()
    expect(screen.getByText('-2 °C')).toBeInTheDocument()
    expect(screen.getByText('8 °C')).toBeInTheDocument()
    // La série à un seul point n’est pas tracée.
    expect(container.querySelectorAll('path')).toHaveLength(2)
    expect(container.querySelectorAll('path')[1].getAttribute('stroke-dasharray')).toBe('5 3')
    expect(screen.getByText('Dehors').querySelector('span')?.getAttribute('class')).toContain('border-danger')
    fireEvent.click(chart(), { clientX: 150 })
    expect(screen.getAllByText('3 °C', { selector: 'span.flex' })).toHaveLength(2)
    expect(screen.getByText('20 W', { selector: 'span.flex' })).toBeInTheDocument()
  })

  it('seule, la série de droite donne le temps et l’échelle de gauche reste vide ; zoomable : l’échelle de droite est plus haute', () => {
    const { container, rerender } = render(<MultiLineChart series={[degrees]} label="x" emptyText="rien" />)
    expect(screen.getByText('8')).toBeInTheDocument()
    expect(screen.getAllByText('-2')).toHaveLength(1)
    expect(container.querySelectorAll('path')).toHaveLength(1)
    rerender(<MultiLineChart series={[degrees]} label="x" emptyText="rien" zoomable />)
    expect(screen.getByText('8').parentElement?.getAttribute('class')).toContain('h-[13rem]')
  })
})

describe('helpers', () => {
  it('extentOf : bornes arrondies, au moins un degré d’écart, null sans courbe', () => {
    expect(extentOf(series)).toEqual({ minX: 0, maxX: 10, minY: 4, maxY: 20 })
    expect(extentOf([{ id: 'p', label: 'p', tone: 'muted', points: [{ x: 0, y: 5 }, { x: 1, y: 5 }] }])).toEqual({ minX: 0, maxX: 1, minY: 5, maxY: 6 })
    expect(extentOf([series[2]])).toBeNull()
    expect(extentOf(series, { from: -5, to: 50 })).toEqual({ minX: -5, maxX: 50, minY: 4, maxY: 20 })
  })
  it('pathOf : vide sous deux points, une abscisse unique ne divise pas par zéro', () => {
    expect(pathOf(series[2], { minX: 0, maxX: 1, minY: 0, maxY: 1 })).toBe('')
    expect(pathOf({ id: 'p', label: 'p', tone: 'muted', points: [{ x: 3, y: 0 }, { x: 3, y: 1 }] }, { minX: 3, maxX: 3, minY: 0, maxY: 1 })).toBe('M0.0,120.0 L0.0,0.0')
  })
  it('barsOf : un bâton par point dans le cadre, les autres sont ignorés, une abscisse unique ne divise pas par zéro', () => {
    const extent = { minX: 0, maxX: 10, minY: 0, maxY: 10 }
    const bars: ChartSeries = { id: 'v', label: 'v', tone: 'muted', bars: true, points: [{ x: -1, y: 5 }, { x: 0, y: 10 }, { x: 10, y: 0 }, { x: 11, y: 5 }] }
    expect(barsOf(bars, extent)).toBe('M0.0,120 V0.0 M300.0,120 V120.0')
    expect(barsOf({ ...bars, points: [{ x: 3, y: 1 }] }, { minX: 3, maxX: 3, minY: 0, maxY: 1 })).toBe('M0.0,120 V0.0')
  })
  it('zoomedExtent : la vue entière ne change rien ; une fenêtre resserre l’échelle sur ses points, ou garde l’échelle entière sans point', () => {
    const full = { minX: 0, maxX: 100, minY: 0, maxY: 50 }
    const s: ChartSeries[] = [
      { id: 'a', label: 'a', tone: 'accent', points: [{ x: 0, y: 2.5 }, { x: 40, y: 7.2 }, { x: 100, y: 50 }] },
      { id: 'b', label: 'b', tone: 'green', points: [{ x: 45, y: 40 }] },
    ]
    expect(zoomedExtent(s, full, { start: 0, span: 1 })).toBe(full)
    expect(zoomedExtent(s, full, { start: 0, span: 0.5 })).toEqual({ minX: 0, maxX: 50, minY: 2, maxY: 8 })
    expect(zoomedExtent(s, full, { start: 0.4, span: 0.1 })).toEqual({ minX: 40, maxX: 50, minY: 7, maxY: 8 })
    expect(zoomedExtent(s, full, { start: 0.5, span: 0.25 })).toEqual({ minX: 50, maxX: 75, minY: 0, maxY: 50 })
  })
  it('valueAt : la valeur entre les deux points voisins, exacte sur un point, null hors de la courbe', () => {
    const s: ChartSeries = { id: 'a', label: 'a', tone: 'accent', points: [{ x: 10, y: 0 }, { x: 20, y: 10 }, { x: 40, y: 30 }] }
    expect(valueAt(s, 15)).toBe(5)
    expect(valueAt(s, 20)).toBe(10)
    expect(valueAt(s, 10)).toBe(0)
    expect(valueAt(s, 5)).toBeNull()
    expect(valueAt(s, 41)).toBeNull()
    expect(valueAt({ ...s, points: [] }, 5)).toBeNull()
  })
  it('formatEdge : jour, mois, heure et minute, avec les secondes sous une heure de fenêtre', () => {
    const noon = new Date(2026, 11, 7, 20, 53, 10).getTime() / 1000
    expect(formatEdge(noon, 7200)).toBe('07/12 20:53')
    expect(formatEdge(noon, 600)).toBe('07/12 20:53:10')
  })
  it('formatPicked : le jour de la semaine, la date et l’heure à la seconde', () => {
    const text = formatPicked(new Date(2026, 11, 7, 20, 53, 10).getTime() / 1000)
    expect(text).toContain('lundi')
    expect(text).toContain('07/12/2026')
    expect(text).toContain('20:53:10')
  })
  it('formatTick', () => {
    expect(formatTick(12.4, '°C')).toBe('12 °C')
    expect(formatTick(12.4, '')).toBe('12')
  })
})
