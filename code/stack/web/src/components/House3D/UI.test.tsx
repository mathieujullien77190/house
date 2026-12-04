import { fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { NO_WEBGL_TEXT } from './constants'
import House3DUI from './UI'
import type { House3DUIProps } from './UI'

const props = (over: Partial<House3DUIProps> = {}): House3DUIProps => ({
  supported: true,
  legendOn: false,
  onLegend: vi.fn(),
  light: 'day',
  onLight: vi.fn(),
  matrixOn: false,
  onMatrix: vi.fn(),
  onTop: vi.fn(),
  onReset: vi.fn(),
  lit: 2,
  lamps: 5,
  hostRef: createRef<HTMLDivElement>(),
  ...over,
})

describe('House3DUI', () => {
  it('sans WebGL : le titre et un message, rien d’autre', () => {
    render(<House3DUI {...props({ supported: false })} />)
    expect(screen.getByText(NO_WEBGL_TEXT)).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })
  it('sur bureau : vue du dessus, réinitialiser, Vue Matrix / Vue normale, le compte des lampes, la lumière, la scène et les paramètres', () => {
    const p = props()
    const view = render(<House3DUI {...p} />)
    fireEvent.click(screen.getByRole('button', { name: 'Vue du dessus' }))
    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser la vue' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vue Matrix' }))
    expect(p.onTop).toHaveBeenCalledTimes(1)
    expect(p.onReset).toHaveBeenCalledTimes(1)
    expect(p.onMatrix).toHaveBeenCalledTimes(1)
    expect(document.body.textContent).toContain('2')
    expect(screen.queryByRole('tab', { name: 'Vue 1' })).toBeNull()
    expect(p.hostRef.current).toBe(screen.getByRole('img'))
    view.rerender(<House3DUI {...props({ matrixOn: true })} />)
    expect(screen.getByRole('button', { name: 'Vue normale' })).toBeInTheDocument()
  })
  it('la légende : un bouton enfoncé quand elle est montrée, absent en vue Matrix', () => {
    const p = props()
    const view = render(<House3DUI {...p} />)
    const button = screen.getByRole('button', { name: 'Légende' })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(button)
    expect(p.onLegend).toHaveBeenCalledTimes(1)
    view.rerender(<House3DUI {...props({ legendOn: true })} />)
    expect(screen.getByRole('button', { name: 'Légende' })).toHaveAttribute('aria-pressed', 'true')
    view.rerender(<House3DUI {...props({ matrixOn: true })} />)
    expect(screen.queryByRole('button', { name: 'Légende' })).toBeNull()
  })
  it('la lumière se choisit', () => {
    const p = props()
    render(<House3DUI {...p} />)
    fireEvent.click(screen.getByRole('tab', { name: 'Heure actuelle' }))
    expect(p.onLight).toHaveBeenCalledWith('now')
  })
  it('en vue Matrix (l’ouverture d’un téléphone) : le bouton de la vue normale reste là, la légende non, ni onglets d’images', () => {
    render(<House3DUI {...props({ matrixOn: true })} />)
    expect(screen.getAllByRole('button')).toHaveLength(3)
    expect(screen.queryByRole('button', { name: 'Légende' })).toBeNull()
    expect(screen.queryByRole('tab', { name: /^Vue \d$/ })).toBeNull()
    expect(document.querySelector('img')).toBeNull()
  })
})
