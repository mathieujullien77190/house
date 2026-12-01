import { fireEvent, render, screen } from '@testing-library/react'
import DocsLayout from './DocsLayout'
import { NAV_CLOSED_CLASS, NAV_OPEN_CLASS, PAGE_CURRENT_CLASS } from './constants'
import type { DocsLayoutProps, DocsNavSection } from './types'

const SECTIONS: DocsNavSection[] = [
  { id: 'vue', title: 'Vue d’ensemble', groups: [{ id: 'vue', pages: [{ id: 'systeme', title: 'Le système' }, { id: 'reseau', title: 'Réseau' }] }] },
  { id: 'apps', title: 'Applications', groups: [{ id: 'webapp', title: 'WebApp', pages: [{ id: 'webapp', title: 'La WebApp' }] }] },
]

const setup = (props: Partial<DocsLayoutProps> = {}) => {
  const handlers = { onSelect: vi.fn(), onQuery: vi.fn(), onMenuToggle: vi.fn() }
  render(
    <DocsLayout
      sections={SECTIONS}
      current="reseau"
      currentTitle="Réseau"
      query=""
      searchLabel="Chercher dans les titres"
      emptyText="Aucune page."
      menuOpen={false}
      menuLabel="Sommaire"
      {...handlers}
      {...props}
    >
      <p>Contenu de la page</p>
    </DocsLayout>,
  )
  return handlers
}

describe('DocsLayout', () => {
  it('montre le sommaire par rubriques et groupes, la page affichée marquée, et le contenu', () => {
    setup()
    expect(screen.getByRole('heading', { name: 'Vue d’ensemble' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'WebApp' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Réseau' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Réseau' })).toHaveClass(PAGE_CURRENT_CLASS.split(' ')[1])
    expect(screen.getByRole('button', { name: 'Le système' })).not.toHaveAttribute('aria-current')
    expect(screen.getByText('Contenu de la page')).toBeInTheDocument()
    expect(screen.queryByText('Aucune page.')).not.toBeInTheDocument()
  })

  it('change de page, cherche et ouvre le menu par le parent', () => {
    const { onSelect, onQuery, onMenuToggle } = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Le système' }))
    expect(onSelect).toHaveBeenCalledWith('systeme')
    fireEvent.change(screen.getByRole('searchbox', { name: 'Chercher dans les titres' }), { target: { value: 'clim' } })
    expect(onQuery).toHaveBeenCalledWith('clim')
    fireEvent.click(screen.getByRole('button', { name: /Sommaire/ }))
    expect(onMenuToggle).toHaveBeenCalledTimes(1)
  })

  it('replie le sommaire sur téléphone, sauf quand le menu est ouvert', () => {
    setup()
    expect(screen.getByRole('navigation', { name: 'Sommaire' })).toHaveClass(NAV_CLOSED_CLASS.split(' ')[0])
    expect(screen.getByRole('button', { name: /Sommaire/ })).toHaveAttribute('aria-expanded', 'false')
  })

  it('déplie le sommaire quand le menu est ouvert', () => {
    setup({ menuOpen: true })
    expect(screen.getByRole('navigation', { name: 'Sommaire' })).toHaveClass(NAV_OPEN_CLASS.split(' ')[1])
    expect(screen.getByRole('button', { name: /Sommaire/ })).toHaveAttribute('aria-expanded', 'true')
  })

  it('dit quand la recherche ne trouve rien', () => {
    setup({ sections: [] })
    expect(screen.getByText('Aucune page.')).toBeInTheDocument()
  })

  it('mène aux pages voisines', () => {
    const { onSelect } = setup({ previous: { id: 'systeme', title: 'Le système' }, next: { id: 'webapp', title: 'La WebApp' } })
    fireEvent.click(screen.getByRole('button', { name: /Précédente/ }))
    expect(onSelect).toHaveBeenCalledWith('systeme')
    fireEvent.click(screen.getByRole('button', { name: /Suivante/ }))
    expect(onSelect).toHaveBeenCalledWith('webapp')
  })

  it('montre une seule page voisine, ou aucune', () => {
    setup({ next: { id: 'webapp', title: 'La WebApp' } })
    expect(screen.queryByRole('button', { name: /Précédente/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Suivante/ })).toBeInTheDocument()
  })

  it('montre la page précédente seule', () => {
    setup({ previous: { id: 'systeme', title: 'Le système' } })
    expect(screen.queryByRole('button', { name: /Suivante/ })).not.toBeInTheDocument()
  })

  it('n’a pas de pages voisines sans elles', () => {
    setup()
    expect(screen.queryByRole('navigation', { name: /pages voisines/ })).not.toBeInTheDocument()
  })
})
