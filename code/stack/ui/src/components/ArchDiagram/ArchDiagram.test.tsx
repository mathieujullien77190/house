import { render, screen } from '@testing-library/react'
import ArchDiagram from './ArchDiagram'
import { ARROW_CLASS, ARROW_DASHED_CLASS, ARROW_LIVE_CLASS, ARROW_VPN_CLASS, LABEL_CLASS, LIVE_LABEL_CLASS, NOTE_CLASS, VPN_LABEL_CLASS } from './constants'
import { diskPath, panelTitlePos, titleY } from './helpers'
import type { ArchView } from './types'

const VIEW: ArchView = {
  id: 'essai',
  label: 'Essai',
  ariaLabel: 'Un schéma d’essai',
  viewBox: '0 0 400 300',
  panels: [
    { id: 'p1', x: 0, y: 0, w: 200, h: 100, tone: 'panel', title: 'Cadre' },
    { id: 'p2', x: 0, y: 100, w: 200, h: 100, tone: 'warm', title: 'Docker' },
    { id: 'p3', x: 200, y: 0, w: 200, h: 100, tone: 'panel', title: 'À droite', titleEnd: true },
  ],
  boxes: [{ id: 'b1', x: 10, y: 10, w: 100, h: 60, tone: 'green', title: 'Bloc', lines: ['ligne un', 'ligne deux'] }],
  arrows: [
    { id: 'a1', d: 'M0 0 H10' },
    { id: 'a2', d: 'M0 0 H20', dashed: true },
    { id: 'a3', d: 'M0 0 H30', vpn: true, both: true },
    { id: 'a4', d: 'M0 0 H40', live: true },
  ],
  labels: [
    { id: 'l1', x: 0, y: 0, text: 'simple' },
    { id: 'l2', x: 0, y: 0, text: 'note', note: true, anchor: 'end' },
    { id: 'l3', x: 0, y: 0, text: 'tunnel', vpn: true },
    { id: 'l4', x: 0, y: 0, text: 'direct', live: true },
  ],
  disks: [
    { id: 'd1', cx: 300, cy: 200, title: 'SQLite', lines: ['événements', 'images'] },
    { id: 'd2', cx: 100, cy: 250, rx: 90, title: 'SSD', lines: ['clips'] },
  ],
}

describe('ArchDiagram', () => {
  it('dessine cadres, blocs, disques et libellés, avec un nom accessible', () => {
    render(<ArchDiagram view={VIEW} />)
    expect(screen.getByRole('img', { name: 'Un schéma d’essai' })).toBeInTheDocument()
    for (const text of ['Cadre', 'Docker', 'À droite', 'Bloc', 'ligne un', 'ligne deux', 'SQLite', 'événements', 'SSD', 'clips', 'simple', 'note']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
    expect(screen.getByText('note')).toHaveAttribute('text-anchor', 'end')
    expect(screen.getByText('simple')).toHaveAttribute('text-anchor', 'start')
  })

  it('donne à chaque flèche et chaque libellé sa couleur, et une pointe de plus aux flèches doubles', () => {
    const { container } = render(<ArchDiagram view={VIEW} />)
    const paths = [...container.querySelectorAll('svg > path')]
    expect(paths.map((p) => p.getAttribute('class'))).toEqual([ARROW_CLASS, ARROW_DASHED_CLASS, ARROW_VPN_CLASS, ARROW_LIVE_CLASS])
    expect(paths[2]).toHaveAttribute('marker-start', 'url(#arch-arrow-essai)')
    expect(paths[0]).not.toHaveAttribute('marker-start')
    expect(paths[3]).toHaveAttribute('marker-end', 'url(#arch-arrow-essai-live)')
    expect(screen.getByText('simple')).toHaveAttribute('class', LABEL_CLASS)
    expect(screen.getByText('note')).toHaveAttribute('class', NOTE_CLASS)
    expect(screen.getByText('tunnel')).toHaveAttribute('class', VPN_LABEL_CLASS)
    expect(screen.getByText('direct')).toHaveAttribute('class', LIVE_LABEL_CLASS)
  })

  it('dessine sans disque quand la vue n’en a pas', () => {
    const { container } = render(<ArchDiagram view={{ ...VIEW, disks: undefined }} />)
    expect(container.querySelectorAll('ellipse')).toHaveLength(0)
  })

  it('place les titres de cadre et de bloc et le corps d’un disque', () => {
    expect(panelTitlePos(VIEW.panels[0])).toEqual({ x: 20, y: 28, anchor: 'start' })
    expect(panelTitlePos(VIEW.panels[1])).toEqual({ x: 16, y: 122, anchor: 'start' })
    expect(panelTitlePos(VIEW.panels[2])).toEqual({ x: 384, y: 28, anchor: 'end' })
    expect(titleY(VIEW.boxes[0])).toBe(26)
    expect(diskPath(VIEW.disks![0])).toMatch(/^M230 200 v68/)
    expect(diskPath(VIEW.disks![1])).toMatch(/^M10 250 v50/)
  })
})
