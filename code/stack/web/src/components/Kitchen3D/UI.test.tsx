import { fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { NO_WEBGL_TEXT, PHONE_VIEWS } from './constants'
import Kitchen3DUI from './UI'
import type { Kitchen3DUIProps } from './UI'

const props = (over: Partial<Kitchen3DUIProps> = {}): Kitchen3DUIProps => ({
  supported: true,
  phone: false,
  phoneView: 'matrix',
  onPhoneView: vi.fn(),
  light: 'day',
  onLight: vi.fn(),
  matrixOn: false,
  onMatrix: vi.fn(),
  onTop: vi.fn(),
  onReset: vi.fn(),
  lit: 2,
  lamps: 5,
  hostRef: createRef<HTMLDivElement>(),
  readoutRef: createRef<HTMLPreElement>(),
  copied: false,
  onCopy: vi.fn(),
  goText: '',
  goBad: false,
  onGoText: vi.fn(),
  onGo: vi.fn(),
  ...over,
})

describe('Kitchen3DUI', () => {
  it('sans WebGL : le titre et un message, rien d’autre', () => {
    render(<Kitchen3DUI {...props({ supported: false })} />)
    expect(screen.getByText(NO_WEBGL_TEXT)).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })
  it('sur bureau : vue du dessus, réinitialiser, Vue Matrix / Vue normale, le compte des lampes, la lumière, la scène et les paramètres', () => {
    const p = props()
    const view = render(<Kitchen3DUI {...p} />)
    fireEvent.click(screen.getByRole('button', { name: 'Vue du dessus' }))
    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser la vue' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vue Matrix' }))
    expect(p.onTop).toHaveBeenCalledTimes(1)
    expect(p.onReset).toHaveBeenCalledTimes(1)
    expect(p.onMatrix).toHaveBeenCalledTimes(1)
    expect(document.body.textContent).toContain('2')
    expect(screen.queryByRole('tab', { name: 'Vue 1' })).toBeNull()
    expect(p.hostRef.current).toBe(screen.getByRole('img'))
    expect(p.readoutRef.current?.tagName).toBe('PRE')
    view.rerender(<Kitchen3DUI {...props({ matrixOn: true })} />)
    expect(screen.getByRole('button', { name: 'Vue normale' })).toBeInTheDocument()
  })
  it('la lumière se choisit', () => {
    const p = props()
    render(<Kitchen3DUI {...p} />)
    fireEvent.click(screen.getByRole('tab', { name: 'Heure actuelle' }))
    expect(p.onLight).toHaveBeenCalledWith('now')
  })
  it('sur téléphone : des onglets Matrix et Vue 1 à 6, pas de bouton Matrix ; une vue image cache la scène', () => {
    const p = props({ phone: true })
    const view = render(<Kitchen3DUI {...p} />)
    expect(screen.queryByRole('button', { name: 'Vue Matrix' })).toBeNull()
    expect(screen.getAllByRole('tab', { name: /^Vue \d$/ })).toHaveLength(PHONE_VIEWS.length)
    fireEvent.click(screen.getByRole('tab', { name: 'Vue 3' }))
    expect(p.onPhoneView).toHaveBeenCalledWith('vue-3')
    expect(document.querySelector('img')).toBeNull()
    view.rerender(<Kitchen3DUI {...props({ phone: true, phoneView: 'vue-2', phoneImage: { image: '/x.jpg', label: 'Vue 2' } })} />)
    const image = document.querySelector('img') as HTMLImageElement
    expect(image.getAttribute('src')).toBe('/x.jpg')
    expect(image.alt).toBe('Vue 2 de la maison en 3D')
    expect(screen.getByRole('img', { name: /Cuisine en U/ }).classList.contains('hidden')).toBe(true)
  })
  it('les paramètres de la vue : copier (« Copié » une fois fait), saisir une vue, y aller, champ marqué faux', () => {
    const p = props({ goText: 'position x 1', goBad: true })
    const view = render(<Kitchen3DUI {...p} />)
    fireEvent.click(screen.getByRole('button', { name: 'Copier la vue' }))
    expect(p.onCopy).toHaveBeenCalledTimes(1)
    const field = screen.getByPlaceholderText('Colle ici une vue (position et cible) à rejoindre')
    expect(field).toHaveValue('position x 1')
    expect(field).toHaveAttribute('aria-invalid', 'true')
    fireEvent.change(field, { target: { value: 'autre' } })
    expect(p.onGoText).toHaveBeenCalledWith('autre')
    fireEvent.click(screen.getByRole('button', { name: 'Aller à cette vue' }))
    expect(p.onGo).toHaveBeenCalledTimes(1)
    view.rerender(<Kitchen3DUI {...props({ copied: true })} />)
    expect(screen.getByRole('button', { name: 'Copié' })).toBeInTheDocument()
  })
})
