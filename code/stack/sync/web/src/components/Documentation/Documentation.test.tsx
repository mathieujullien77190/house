import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildCatalog } from '@/docs/helpers'
import Documentation from './Documentation'

const CATALOG = buildCatalog(
  {
    './pages/1-vue/01-systeme.md': '# Le système\n\nVoir [le réseau](#reseau), [rien](#inconnue).\n\n{{schema:arch-materiel}}\n\n{{schema:cablage-mangeoire}}',
    './pages/1-vue/02-reseau.md': '# Réseau\n\n## Adresses\n',
    './pages/2-apps/1-webapp/01-webapp.md': '# La WebApp\n',
  },
  { '1-vue': 'Vue d’ensemble', '2-apps': 'Applications', '1-webapp': 'WebApp' },
)

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  window.history.replaceState(null, '', '#')
})
afterEach(() => vi.unstubAllGlobals())

describe('Documentation', () => {
  it('ouvre la première page, avec ses schémas', () => {
    render(<Documentation catalog={CATALOG} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Le système' })).toBeTruthy()
    expect(screen.getAllByRole('img').length).toBe(2)
    expect(screen.queryByRole('button', { name: /Précédente/ })).toBeNull()
  })

  it('ouvre la page de l’adresse #doc/<id>', () => {
    window.history.replaceState(null, '', '#doc/reseau')
    render(<Documentation catalog={CATALOG} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Réseau' })).toBeTruthy()
  })

  it('suit les liens et les pages voisines, garde la page dans l’adresse, remonte en haut et referme le menu', () => {
    render(<Documentation catalog={CATALOG} />)
    fireEvent.click(screen.getByRole('button', { name: /Sommaire/ }))
    expect(screen.getByRole('button', { name: /Sommaire/ }).getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(screen.getByRole('link', { name: 'le réseau' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Réseau' })).toBeTruthy()
    expect(window.location.hash).toBe('#doc/reseau')
    expect(window.scrollTo).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /Sommaire/ }).getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: /Suivante/ }))
    expect(screen.getByRole('heading', { level: 1, name: 'La WebApp' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Précédente/ }))
    expect(screen.getByRole('heading', { level: 1, name: 'Réseau' })).toBeTruthy()
  })

  it('reste sur la page quand un lien mène à une page inconnue', () => {
    render(<Documentation catalog={CATALOG} />)
    fireEvent.click(screen.getByRole('link', { name: 'rien' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Le système' })).toBeTruthy()
  })

  it('réduit le sommaire à la recherche', () => {
    render(<Documentation catalog={CATALOG} />)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'adresses' } })
    expect(screen.getByRole('button', { name: 'Réseau' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'La WebApp' })).toBeNull()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } })
    expect(screen.getByText('Aucune page ne correspond.')).toBeTruthy()
  })

  it('prend la documentation du dépôt par défaut', () => {
    render(<Documentation />)
    expect(screen.getByRole('navigation', { name: 'Sommaire' })).toBeTruthy()
  })
})
