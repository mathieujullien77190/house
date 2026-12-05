import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildCatalog } from '@/docs/helpers'
import Documentation from './Documentation'
import { hashOf, parseHash } from './helpers'

vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), render: vi.fn().mockResolvedValue({ svg: '<svg></svg>' }) } }))

const CATALOG = buildCatalog({
  'docs/README.md': '# Accueil\n\nVoir [la caméra](1-cam/direct/README.md) ou [le dépôt](../README.md).\n\n- [Caméras](1-cam/README.md) : x\n',
  'docs/1-cam/README.md': '# Caméras\n\n- [Le direct](direct/README.md) : x\n- **Groupe**\n  - [Le zoom](zoom/README.md) : y\n',
  'docs/1-cam/direct/README.md': '# Le direct\n\nVers [le zoom, section](../zoom/README.md#plus-loin), [ici](#bas), [ailleurs](../absente/README.md).\n\n## Bas\n',
  'docs/1-cam/zoom/README.md': '# Le zoom\n\n## Plus loin\n\ntexte\n',
})

const WITH_IMAGES = buildCatalog({
  'docs/README.md': '# Accueil\n\n![Schéma](5-electronique/elec-mangeoire/img/montage-3d.png) et ![Fantôme](img/absente.png)\n',
})

const scrollIntoView = vi.fn()
const scrollTo = vi.fn()

beforeEach(() => {
  window.history.replaceState(null, '', '#')
  Element.prototype.scrollIntoView = scrollIntoView
  vi.stubGlobal('scrollTo', scrollTo)
  scrollIntoView.mockClear()
  scrollTo.mockClear()
})

afterEach(() => window.history.replaceState(null, '', '#'))

const page = (name: string) => screen.getByRole('button', { name })

describe('helpers', () => {
  it('hashOf et parseHash vont et viennent', () => {
    expect(hashOf('1-cam/zoom', '')).toBe('#doc/1-cam/zoom')
    expect(hashOf('1-cam/zoom', 'plus-loin')).toBe('#doc/1-cam/zoom#plus-loin')
    expect(parseHash('#doc/1-cam/zoom#plus-loin')).toEqual({ id: '1-cam/zoom', anchor: 'plus-loin' })
    expect(parseHash('#doc/1-cam')).toEqual({ id: '1-cam', anchor: '' })
    expect(parseHash('#autre')).toEqual({ id: '', anchor: '' })
  })
})

describe('Documentation', () => {
  it('affiche les images du dépôt et le texte de celles qui manquent', () => {
    render(<Documentation theme="light" catalog={WITH_IMAGES} />)
    expect(screen.getByText('Fantôme')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Schéma' })).toBeTruthy()
  })

  it('s’ouvre sur l’accueil avec le sommaire complet', () => {
    render(<Documentation theme="light" catalog={CATALOG} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Accueil' })).toBeTruthy()
    expect(page('Accueil').getAttribute('aria-current')).toBe('page')
    expect(page('Caméras')).toBeTruthy()
    expect(page('Le direct')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Groupe' })).toBeTruthy()
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 })
  })

  it('une page du sommaire s’ouvre, se garde dans l’adresse et ferme le menu', () => {
    render(<Documentation theme="light" catalog={CATALOG} />)
    fireEvent.click(screen.getByRole('button', { name: /Sommaire/ }))
    expect(screen.getByRole('button', { name: /Sommaire/ }).getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(page('Le zoom'))
    expect(screen.getByRole('heading', { level: 1, name: 'Le zoom' })).toBeTruthy()
    expect(window.location.hash).toBe('#doc/1-cam/zoom')
    expect(page('Le zoom').getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('button', { name: /Sommaire/ }).getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(page('Caméras'))
    expect(page('Caméras').getAttribute('aria-current')).toBe('page')
  })

  it('un lien relatif d’une page mène à l’autre page, à son ancre', () => {
    window.history.replaceState(null, '', '#doc/1-cam/direct')
    render(<Documentation theme="dark" catalog={CATALOG} />)
    fireEvent.click(screen.getByRole('link', { name: 'le zoom, section' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Le zoom' })).toBeTruthy()
    expect(window.location.hash).toBe('#doc/1-cam/zoom#plus-loin')
    expect(scrollIntoView).toHaveBeenCalled()
  })

  it('un lien d’ancre seule reste sur la page ; un lien vers une page inconnue n’est pas un lien', () => {
    window.history.replaceState(null, '', '#doc/1-cam/direct')
    render(<Documentation theme="light" catalog={CATALOG} />)
    expect(screen.queryByRole('link', { name: 'ailleurs' })).toBeNull()
    fireEvent.click(screen.getByRole('link', { name: 'ici' }))
    expect(window.location.hash).toBe('#doc/1-cam/direct#bas')
    expect(scrollIntoView).toHaveBeenCalled()
  })

  it('une adresse inconnue donne l’accueil, et un lien du dépôt n’est que du texte', () => {
    window.history.replaceState(null, '', '#doc/nimporte-quoi')
    render(<Documentation theme="light" catalog={CATALOG} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Accueil' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'le dépôt' })).toBeNull()
  })

  it('la recherche réduit le sommaire, retire l’accueil, et dit quand rien ne répond', () => {
    render(<Documentation theme="light" catalog={CATALOG} />)
    const search = screen.getByRole('searchbox', { name: 'Chercher dans les titres' })
    fireEvent.change(search, { target: { value: 'zoom' } })
    expect(screen.queryByRole('button', { name: 'Le direct' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Accueil' })).toBeNull()
    expect(page('Le zoom')).toBeTruthy()
    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(screen.getByText('Aucune page ne correspond.')).toBeTruthy()
  })
})
