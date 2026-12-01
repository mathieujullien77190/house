import { render, screen } from '@testing-library/react'
import WiringDiagram from './WiringDiagram'
import { PART_CLASS, WIRE_STROKE } from './constants'
import type { WiringView } from './types'

const VIEW: WiringView = {
  id: 'essai',
  ariaLabel: 'Un câblage d’essai',
  viewBox: '0 0 400 200',
  parts: [
    { id: 'esp', x: 10, y: 10, w: 120, h: 100, tone: 'board', title: 'ESP32', lines: ['Wi-Fi', 'USB-C'] },
    { id: 'servo', x: 250, y: 10, w: 100, h: 60, tone: 'device', title: 'Servo' },
  ],
  pins: [
    { id: 'g1', x: 130, y: 40, label: 'GPIO 1', color: 'orange', side: 'left' },
    { id: 's1', x: 250, y: 40, label: 'signal', color: 'orange', side: 'right' },
  ],
  wires: [{ id: 'w1', points: '130,40 250,40', color: 'orange', label: 'GPIO 1 → signal' }],
  notes: [
    { id: 'n1', x: 10, y: 190, text: 'à confirmer' },
    { id: 'n2', x: 390, y: 190, text: 'à droite', anchor: 'end' },
  ],
}

describe('WiringDiagram', () => {
  it('dessine pièces, lignes, broches et notes, avec un nom accessible', () => {
    render(<WiringDiagram view={VIEW} />)
    expect(screen.getByRole('img', { name: 'Un câblage d’essai' })).toBeInTheDocument()
    for (const text of ['ESP32', 'Wi-Fi', 'USB-C', 'Servo', 'GPIO 1', 'signal', 'à confirmer']) expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.getByText('à droite')).toHaveAttribute('text-anchor', 'end')
    expect(screen.getByText('à confirmer')).toHaveAttribute('text-anchor', 'start')
  })

  it('place le texte d’une broche du côté demandé', () => {
    render(<WiringDiagram view={VIEW} />)
    expect(screen.getByText('GPIO 1')).toHaveAttribute('x', '121')
    expect(screen.getByText('GPIO 1')).toHaveAttribute('text-anchor', 'end')
    expect(screen.getByText('signal')).toHaveAttribute('x', '259')
    expect(screen.getByText('signal')).toHaveAttribute('text-anchor', 'start')
  })

  it('colore les fils et les pièces, et donne une infobulle à chaque fil', () => {
    const { container } = render(<WiringDiagram view={VIEW} />)
    expect(container.querySelector('polyline')?.getAttribute('class')).toContain(WIRE_STROKE.orange)
    expect(screen.getByText('GPIO 1 → signal').tagName).toBe('title')
    expect(container.querySelector('rect')?.getAttribute('class')).toBe(PART_CLASS.board)
  })

  it('dessine sans notes quand il n’y en a pas', () => {
    render(<WiringDiagram view={{ ...VIEW, notes: undefined }} />)
    expect(screen.queryByText('à confirmer')).not.toBeInTheDocument()
  })
})
