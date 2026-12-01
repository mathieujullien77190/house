import { fireEvent, render, screen } from '@testing-library/react'
import Markdown from './Markdown'
import { parseInline, parseMarkdown, tableCells } from './helpers'

const SOURCE = [
  '# Titre de la page',
  '',
  'Un paragraphe sur',
  'deux lignes avec **gras**, *italique*, `code` et [un lien](https://example.com).',
  '',
  '## Section',
  '### Sous-section',
  '#### Détail',
  '',
  '- premier',
  '  suite du premier',
  '  - sous-point',
  '- second',
  '',
  '1. un',
  '2. deux',
  '  1. deux point un',
  '',
  '| Nom | Rôle |',
  '|---|---|',
  '| go2rtc | **direct** |',
  '',
  '> Attention :',
  '>',
  '> deuxième paragraphe.',
  '',
  '```',
  'docker compose ps',
  '```',
  '',
  '{{schema:essai}}',
  '{{schema:absent}}',
  '',
  '---',
  'Voir [la page des caméras](#cameras-direct).',
].join('\n')

describe('Markdown', () => {
  it('rend titres, paragraphes, listes, tableaux, encadrés, code, schémas et traits', () => {
    const { container } = render(<Markdown source={SOURCE} schemas={{ essai: <svg aria-label="schéma d’essai" /> }} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Titre de la page' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Section' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Sous-section' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 4, name: 'Détail' })).toBeInTheDocument()
    expect(screen.getByText(/Un paragraphe sur deux lignes avec/)).toBeInTheDocument()
    expect(screen.getByText('gras').tagName).toBe('STRONG')
    expect(screen.getByText('italique').tagName).toBe('EM')
    expect(screen.getByText('code').tagName).toBe('CODE')
    expect(screen.getByRole('link', { name: 'un lien' })).toHaveAttribute('target', '_blank')
    expect(screen.getByText('premier suite du premier')).toBeInTheDocument()
    expect(container.querySelector('ul ul li')).toHaveTextContent('sous-point')
    expect(container.querySelector('ol ol li')).toHaveTextContent('deux point un')
    expect(screen.getByRole('columnheader', { name: 'Rôle' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: 'direct' })).toBeInTheDocument()
    expect(container.querySelectorAll('blockquote p')).toHaveLength(2)
    expect(container.querySelector('pre')).toHaveTextContent('docker compose ps')
    expect(screen.getByLabelText('schéma d’essai').closest('figure')).not.toBeNull()
    expect(screen.getByText('Schéma introuvable : absent')).toBeInTheDocument()
    expect(container.querySelector('hr')).not.toBeNull()
  })

  it('suit un lien interne par le parent, ou comme une ancre sans lui', () => {
    const onLink = vi.fn()
    const { rerender } = render(<Markdown source="Voir [caméras](#cameras-direct)." onLink={onLink} missingSchema="Absent" />)
    const link = screen.getByRole('link', { name: 'caméras' })
    expect(link).toHaveAttribute('href', '#cameras-direct')
    expect(fireEvent.click(link)).toBe(false)
    expect(onLink).toHaveBeenCalledWith('cameras-direct')
    rerender(<Markdown source="Voir [caméras](#cameras-direct). {{schema:x}}" />)
    expect(fireEvent.click(screen.getByRole('link', { name: 'caméras' }))).toBe(true)
  })

  it('montre le texte choisi pour un schéma inconnu', () => {
    render(<Markdown source="{{schema:x}}" missingSchema="Absent" />)
    expect(screen.getByText('Absent : x')).toBeInTheDocument()
  })
})

describe('parseMarkdown', () => {
  it('ferme un bloc de code jamais fermé à la fin du texte', () => {
    expect(parseMarkdown('```\nligne')).toEqual([{ kind: 'code', text: 'ligne' }])
  })

  it('arrête un paragraphe au début d’un autre bloc', () => {
    expect(parseMarkdown('texte\n- point').map((b) => b.kind)).toEqual(['paragraph', 'list'])
    expect(parseMarkdown('texte\n## titre').map((b) => b.kind)).toEqual(['paragraph', 'heading'])
  })

  it('garde un sous-point sans parent comme un point', () => {
    expect(parseMarkdown('  - seul')).toEqual([{ kind: 'list', ordered: false, items: [{ content: [{ kind: 'text', text: 'seul' }] }] }])
  })

  it('ignore une ligne de séparation de tableau, où qu’elle soit', () => {
    expect(tableCells('| a | b |')).toHaveLength(2)
    const [table] = parseMarkdown('| a |\n| :-- |\n| b |')
    expect(table).toEqual({ kind: 'table', head: [[{ kind: 'text', text: 'a' }]], rows: [[[{ kind: 'text', text: 'b' }]]] })
  })
})

describe('parseInline', () => {
  it('lit le gras, l’italique, le code et les liens, imbriqués compris', () => {
    expect(parseInline('a **b *c* d** e')).toEqual([
      { kind: 'text', text: 'a ' },
      { kind: 'strong', children: [{ kind: 'text', text: 'b ' }, { kind: 'em', children: [{ kind: 'text', text: 'c' }] }, { kind: 'text', text: ' d' }] },
      { kind: 'text', text: ' e' },
    ])
    expect(parseInline('[**x**](#y)')).toEqual([{ kind: 'link', href: '#y', children: [{ kind: 'strong', children: [{ kind: 'text', text: 'x' }] }] }])
    expect(parseInline('`a*b*`')).toEqual([{ kind: 'code', text: 'a*b*' }])
    expect(parseInline('')).toEqual([])
  })
})
