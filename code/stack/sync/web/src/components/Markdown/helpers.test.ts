import { describe, expect, it } from 'vitest'
import { isExternal, parseInline, parseMarkdown, tableCells } from './helpers'

describe('parseInline', () => {
  it('texte, code, gras, italique et lien, imbriqués', () => {
    expect(parseInline('a `b` **c** *d* [e **f**](x.md)')).toEqual([
      { kind: 'text', text: 'a ' },
      { kind: 'code', text: 'b' },
      { kind: 'text', text: ' ' },
      { kind: 'strong', children: [{ kind: 'text', text: 'c' }] },
      { kind: 'text', text: ' ' },
      { kind: 'em', children: [{ kind: 'text', text: 'd' }] },
      { kind: 'text', text: ' ' },
      { kind: 'link', href: 'x.md', children: [{ kind: 'text', text: 'e ' }, { kind: 'strong', children: [{ kind: 'text', text: 'f' }] }] },
    ])
  })
})

describe('tableCells', () => {
  it('une barre dans du code ou échappée ne sépare pas', () => {
    expect(tableCells('| a | `b|c` | d\\|e |')).toEqual([
      [{ kind: 'text', text: 'a' }],
      [{ kind: 'code', text: 'b|c' }],
      [{ kind: 'text', text: 'd|e' }],
    ])
  })
})

describe('parseMarkdown', () => {
  it('titres avec ancre, traits, paragraphes sur plusieurs lignes', () => {
    expect(parseMarkdown('# Le bloc « Base »\n\nune ligne\nsuite\n\n---\n')).toEqual([
      { kind: 'heading', level: 1, id: 'le-bloc--base', content: [{ kind: 'text', text: 'Le bloc « Base »' }] },
      { kind: 'paragraph', content: [{ kind: 'text', text: 'une ligne suite' }] },
      { kind: 'rule' },
    ])
  })

  it('blocs de code avec leur langage, même sans fermeture', () => {
    expect(parseMarkdown('```mermaid\nflowchart LR\n```\n\n```\nfin')).toEqual([
      { kind: 'code', lang: 'mermaid', text: 'flowchart LR' },
      { kind: 'code', lang: '', text: 'fin' },
    ])
  })

  it('tableaux sans la ligne de séparation', () => {
    const [table] = parseMarkdown('| A | B |\n|---|:-:|\n| 1 | 2 |')
    expect(table).toMatchObject({ kind: 'table', head: [[{ text: 'A' }], [{ text: 'B' }]], rows: [[[{ text: '1' }], [{ text: '2' }]]] })
  })

  it('citations sur plusieurs paragraphes', () => {
    const [quote] = parseMarkdown('> un\n> deux\n>\n> trois')
    expect(quote).toMatchObject({ kind: 'quote', paragraphs: [[{ text: 'un deux' }], [{ text: 'trois' }]] })
  })

  it('listes à puces, numérotées, imbriquées, avec une ligne qui prolonge', () => {
    const [bullets, numbered] = parseMarkdown('- a\n  suite\n  - b\n  1. c\n- d\n\n1. un\n2. deux\n  - sous')
    expect(bullets).toMatchObject({
      kind: 'list',
      ordered: false,
      items: [{ content: [{ text: 'a suite' }], children: { ordered: false, items: [{ content: [{ text: 'b' }] }, { content: [{ text: 'c' }] }] } }, { content: [{ text: 'd' }] }],
    })
    expect(numbered).toMatchObject({ ordered: true, items: [{ content: [{ text: 'un' }] }, { content: [{ text: 'deux' }], children: { ordered: false } }] })
  })

  it('un retrait sans parent reste un élément de tête', () => {
    expect(parseMarkdown('  - seul')).toMatchObject([{ kind: 'list', items: [{ content: [{ text: 'seul' }] }] }])
  })

  it('un paragraphe s’arrête devant un autre bloc', () => {
    expect(parseMarkdown('texte\n# Titre').map((block) => block.kind)).toEqual(['paragraph', 'heading'])
  })
})

describe('parseInline : image', () => {
  it('une image ![texte](chemin) est un morceau à part, y compris dans une phrase', () => {
    expect(parseInline('voir ![Le montage](img/a.png) ici')).toEqual([
      { kind: 'text', text: 'voir ' },
      { kind: 'image', alt: 'Le montage', src: 'img/a.png' },
      { kind: 'text', text: ' ici' },
    ])
  })
})

describe('isExternal', () => {
  it('https, http et mailto', () => {
    expect(isExternal('https://x.fr')).toBe(true)
    expect(isExternal('mailto:a@b.fr')).toBe(true)
    expect(isExternal('../x/README.md')).toBe(false)
  })
})
