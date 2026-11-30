import { render, screen } from '@testing-library/react'
import SignalBars from './SignalBars'
import { titleOf } from './helpers'

const bars = () => Array.from(screen.getByRole('img').children)
const lit = () => bars().filter((bar) => !bar.className.includes('opacity-40'))

describe('SignalBars', () => {
  it('bon : trois barres vertes, la valeur en dBm, le niveau et la bande dans l’infobulle', () => {
    const { container } = render(<SignalBars dbm={-52} band="5GHz" />)
    expect(screen.getByRole('img', { name: 'signal bon' })).toBeInTheDocument()
    expect(bars()).toHaveLength(3)
    expect(lit()).toHaveLength(3)
    for (const bar of lit()) expect(bar.className).toContain('bg-green')
    expect(screen.getByText('-52 dBm')).toBeInTheDocument()
    expect((container.firstChild as HTMLElement).title).toBe('signal bon · -52 dBm · 5GHz')
  })

  it('moyen : deux barres orange ; faible : une rouge ; les autres pâles', () => {
    const { rerender } = render(<SignalBars dbm={-65} />)
    expect(screen.getByRole('img', { name: 'signal moyen' })).toBeInTheDocument()
    expect(lit()).toHaveLength(2)
    for (const bar of lit()) expect(bar.className).toContain('bg-orange')
    rerender(<SignalBars dbm={-80} />)
    expect(screen.getByRole('img', { name: 'signal faible' })).toBeInTheDocument()
    expect(lit()).toHaveLength(1)
    expect(lit()[0].className).toContain('bg-danger')
  })

  it('inconnu : trois barres grises et pâles, sans valeur', () => {
    const { container } = render(<SignalBars dbm={null} />)
    expect(screen.getByRole('img', { name: 'signal inconnu' })).toBeInTheDocument()
    expect(lit()).toHaveLength(0)
    expect(screen.queryByText(/dBm/)).toBeNull()
    expect((container.firstChild as HTMLElement).title).toBe('signal inconnu')
  })
})

describe('titleOf', () => {
  it('le niveau, la valeur, la bande quand elles sont connues', () => {
    expect(titleOf(-60, '2.4GHz')).toBe('signal bon · -60 dBm · 2.4GHz')
    expect(titleOf(-73, null)).toBe('signal faible · -73 dBm')
    expect(titleOf(undefined)).toBe('signal inconnu')
    expect(titleOf(0, '5GHz')).toBe('signal inconnu · 5GHz')
  })
})
