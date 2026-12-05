import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import Markdown from './Markdown'

vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), render: vi.fn().mockResolvedValue({ svg: '<svg id="dessin"></svg>' }) } }))

const SOURCE = [
  '# Titre',
  '',
  'Un [lien interne](../autre/README.md), un [sorti](../../../code/x.md) et un [externe](https://exemple.fr), avec **gras**, *italique* et `code`.',
  '',
  '## Sous-titre',
  '',
  '- a',
  '  - b',
  '1. un',
  '',
  '> citation',
  '',
  '| A | B |',
  '|---|---|',
  '| 1 | 2 |',
  '',
  '---',
  '',
  '```',
  'du code',
  '```',
  '',
  '```mermaid',
  'flowchart LR',
  '```',
].join('\n')

const setup = () => {
  const onLink = vi.fn()
  const resolve = vi.fn((href: string) => (href.includes('autre') ? '#doc/autre' : null))
  render(<Markdown source={SOURCE} theme="light" resolve={resolve} onLink={onLink} />)
  return { onLink, resolve }
}

describe('Markdown', () => {
  it('rend titres (avec ancre), listes, citation, tableau, trait et code', async () => {
    setup()
    expect(screen.getByRole('heading', { level: 1, name: 'Titre' }).id).toBe('doc-titre')
    expect(screen.getByRole('heading', { level: 2, name: 'Sous-titre' })).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getByRole('table')).toBeTruthy()
    expect(screen.getByText('citation')).toBeTruthy()
    expect(screen.getByText('du code')).toBeTruthy()
    expect(screen.getByRole('separator')).toBeTruthy()
    expect(await screen.findByRole('img', { name: 'Schéma' })).toBeTruthy()
  })

  it('un lien interne change de page, un lien sorti de la doc n’est que du texte, un lien web s’ouvre ailleurs', () => {
    const { onLink } = setup()
    const internal = screen.getByRole('link', { name: 'lien interne' })
    expect(internal.getAttribute('href')).toBe('#doc/autre')
    expect(fireEvent.click(internal)).toBe(false)
    expect(onLink).toHaveBeenCalledWith('#doc/autre')
    expect(screen.queryByRole('link', { name: 'sorti' })).toBeNull()
    expect(screen.getByText('sorti')).toBeTruthy()
    const external = screen.getByRole('link', { name: 'externe' })
    expect(external.getAttribute('target')).toBe('_blank')
    expect(external.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('une image connue s’ouvre en grand au clic, se ferme au clic ou avec Échap ; une image inconnue ou sans résolveur n’est que son texte', () => {
    const image = vi.fn((src: string) => (src === 'img/a.png' ? '/a.png' : null))
    const { unmount } = render(<Markdown source={'![Schéma A](img/a.png) et ![Absente](img/b.png)'} theme="light" resolve={() => null} onLink={vi.fn()} image={image} />)
    expect(screen.getByText('Absente')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Schéma A' }))
    expect(screen.getAllByRole('img', { name: 'Schéma A' })).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    expect(screen.getAllByRole('img', { name: 'Schéma A' })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Schéma A' }))
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(screen.getAllByRole('img', { name: 'Schéma A' })).toHaveLength(2)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.getAllByRole('img', { name: 'Schéma A' })).toHaveLength(1)
    unmount()
    render(<Markdown source="![Seul](img/a.png)" theme="light" resolve={() => null} onLink={vi.fn()} />)
    expect(screen.getByText('Seul')).toBeTruthy()
  })

  it('le schéma Mermaid reçoit le thème', async () => {
    const { default: mermaid } = await import('mermaid')
    setup()
    await waitFor(() => expect(mermaid.initialize).toHaveBeenCalledWith(expect.objectContaining({ theme: 'default', securityLevel: 'strict' })))
  })
})
