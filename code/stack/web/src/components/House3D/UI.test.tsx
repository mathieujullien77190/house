import { fireEvent, render, screen, within } from '@testing-library/react'
import { createRef } from 'react'
import { NO_WEBGL_TEXT } from './constants'
import House3DUI from './UI'
import type { House3DUIProps } from './UI'

const props = (over: Partial<House3DUIProps> = {}): House3DUIProps => ({
  supported: true,
  links: 'none' as const,
  onLinks: vi.fn(),
  fieldsOn: false,
  projectsOn: true,
  devicesOn: true,
  onDevices: vi.fn(),
  onProjects: vi.fn(),
  onFields: vi.fn(),
  legendOn: false,
  onLegend: vi.fn(),
  light: 'day',
  onLight: vi.fn(),
  matrixOn: false,
  onMatrix: vi.fn(),
  onReset: vi.fn(),
  openNames: [],
  hostRef: createRef<HTMLDivElement>(),
  ...over,
})

describe('House3DUI', () => {
  it('sans WebGL : le titre et un message, rien d’autre', () => {
    render(<House3DUI {...props({ supported: false })} />)
    expect(screen.getByText(NO_WEBGL_TEXT)).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })
  it('sur bureau : réinitialiser (l’icône de la scène), Vue Matrix / Vue normale, boutons ronds à icône, ni titre ni compte des lampes', () => {
    const p = props()
    const view = render(<House3DUI {...p} />)
    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser la vue' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vue Matrix' }))
    expect(p.onReset).toHaveBeenCalledTimes(1)
    expect(p.onMatrix).toHaveBeenCalledTimes(1)
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['▦', '⚒', '⌁', 'ⓘ', '☀', '↻'])
    expect(screen.getByRole('button', { name: 'Vue Matrix' })).toHaveAttribute('title', 'Vue Matrix')
    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.queryByRole('tab', { name: 'Vue 1' })).toBeNull()
    expect(p.hostRef.current).toBe(screen.getByRole('img'))
    view.rerender(<House3DUI {...props({ matrixOn: true })} />)
    expect(screen.getByRole('button', { name: 'Vue normale' })).toBeInTheDocument()
  })
  it('les ouvertures ouvertes : une étiquette chacune en haut à gauche, rien quand tout est fermé', () => {
    const view = render(<House3DUI {...props()} />)
    expect(screen.queryByRole('list', { name: 'Ouvert' })).toBeNull()
    view.rerender(<House3DUI {...props({ openNames: ['Portail', 'Portillon'] })} />)
    expect(within(screen.getByRole('list', { name: 'Ouvert' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Portail', 'Portillon'])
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
    const button = screen.getByRole('button', { name: 'Lumière : Jour' })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(button)
    expect(p.onLight).toHaveBeenCalledWith('now')
  })
  it('la lumière « Heure actuelle » : bouton enfoncé, le clic revient à « Jour »', () => {
    const p = props({ light: 'now' })
    render(<House3DUI {...p} />)
    const button = screen.getByRole('button', { name: 'Lumière : Heure actuelle' })
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(button.textContent).toBe('◐')
    fireEvent.click(button)
    expect(p.onLight).toHaveBeenCalledWith('day')
  })
  it('en vue Matrix (l’ouverture d’un téléphone) : le bouton de la vue normale reste là, la légende non, ni onglets d’images', () => {
    render(<House3DUI {...props({ matrixOn: true })} />)
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['▦', '⚒', '⌁', '◔', '⇄', '☀', '↻'])
    expect(screen.queryByRole('button', { name: 'Légende' })).toBeNull()
    expect(screen.queryByRole('tab', { name: /^Vue \d$/ })).toBeNull()
    expect(document.querySelector('img')).toBeNull()
  })
  it('les projets : un bouton enfoncé tant qu’ils sont montrés, dans les deux vues', () => {
    const p = props()
    const view = render(<House3DUI {...p} />)
    const button = screen.getByRole('button', { name: 'Projets' })
    expect(button).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(button)
    expect(p.onProjects).toHaveBeenCalledTimes(1)
    view.rerender(<House3DUI {...props({ projectsOn: false, devicesOn: true, onDevices: vi.fn(), matrixOn: true })} />)
    expect(screen.getByRole('button', { name: 'Projets' })).toHaveAttribute('aria-pressed', 'false')
  })
  it('le champ des caméras et les liaisons : en vue Matrix seulement', () => {
    const p = props({ matrixOn: true })
    const view = render(<House3DUI {...p} />)
    const fields = screen.getByRole('button', { name: 'Champ des caméras' })
    expect(fields).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(fields)
    expect(p.onFields).toHaveBeenCalledTimes(1)
    const links = screen.getByRole('button', { name: 'Liaisons : Rien' })
    expect(links).toHaveAttribute('aria-pressed', 'false')
    expect(links.textContent).toBe('⇄')
    fireEvent.click(links)
    expect(p.onLinks).toHaveBeenCalledWith('freebox')
    const q = props({ matrixOn: true, links: 'player' })
    view.rerender(<House3DUI {...q} />)
    const last = screen.getByRole('button', { name: 'Liaisons : TV box' })
    expect(last).toHaveAttribute('aria-pressed', 'true')
    expect(last.textContent).toBe('⇄TV box')
    fireEvent.click(last)
    expect(q.onLinks).toHaveBeenCalledWith('none')
    view.rerender(<House3DUI {...props({ matrixOn: true, fieldsOn: true })} />)
    expect(screen.getByRole('button', { name: 'Champ des caméras' })).toHaveAttribute('aria-pressed', 'true')
    view.rerender(<House3DUI {...props()} />)
    expect(screen.queryByRole('button', { name: 'Champ des caméras' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Liaisons/ })).toBeNull()
  })
  it('un choix inconnu retombe sur le premier (liaisons « Rien », lumière « Jour »)', () => {
    render(<House3DUI {...props({ matrixOn: true, links: 'x' as never, light: 'x' as never })} />)
    expect(screen.getByRole('button', { name: 'Liaisons : Rien' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lumière : Jour' })).toBeInTheDocument()
  })
  it('aucun bouton d’édition des câbles', () => {
    render(<House3DUI {...props()} />)
    expect(screen.queryByRole('button', { name: 'Câbles' })).toBeNull()
  })
})
