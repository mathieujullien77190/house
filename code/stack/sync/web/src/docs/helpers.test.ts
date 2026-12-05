import { describe, expect, it } from 'vitest'
import { CATALOG } from '@/docs'
import { allPages, buildCatalog, filterSections, normalize, pageHeadings, pageId, pageTitle, resolveImage, resolveLink, slug } from './helpers'

const FILES = {
  '../x/docs/README.md': '# Accueil\n\n- [Caméras](1-cam/README.md) : les caméras.\n- [Dehors](../../code/x.md) : hors docs.\n- [Fantôme](9-absente/README.md)\n',
  '../x/docs/1-cam/README.md': '# Caméras\n\n- [Direct](direct/README.md) : le direct.\n- **Groupe**\n  - [Zoom](zoom/README.md) : le zoom.\n  - [Aussi](aussi/README.md)\n- [Fin](fin/README.md)\n',
  '../x/docs/1-cam/direct/README.md': '# Le direct\n\n## Une `section` **grasse**\n',
  '../x/docs/1-cam/zoom/README.md': '# Le zoom\n',
  '../x/docs/1-cam/aussi/README.md': '# Aussi\n',
  '../x/docs/1-cam/fin/README.md': 'sans titre\n',
}

describe('petits outils', () => {
  it('slug suit la règle des ancres de GitHub', () => {
    expect(slug('Le bloc « Base SQLite » `x`')).toBe('le-bloc--base-sqlite--x')
  })

  it('pageId : le dossier de la page dans docs/', () => {
    expect(pageId('../../../../../../docs/README.md')).toBe('')
    expect(pageId('../x/docs/4-a/b/c/README.md')).toBe('4-a/b/c')
  })

  it('pageTitle et pageHeadings', () => {
    expect(pageTitle('# Un titre \n\ntexte', 'id')).toBe('Un titre')
    expect(pageTitle('sans titre', 'id')).toBe('id')
    expect(pageHeadings('# T\n## A **b** `c`\n### non\n## D')).toEqual(['A b c', 'D'])
  })

  it('normalize retire accents et majuscules', () => {
    expect(normalize('Caméras')).toBe('cameras')
  })
})

describe('resolveLink', () => {
  it('résout un lien relatif depuis le dossier de la page', () => {
    expect(resolveLink('4-a/house-sync/base', '../disque/README.md')).toEqual({ id: '4-a/house-sync/disque', anchor: '' })
    expect(resolveLink('4-a/b', '../../README.md')).toEqual({ id: '', anchor: '' })
    expect(resolveLink('', '1-cam/README.md#zoom')).toEqual({ id: '1-cam', anchor: 'zoom' })
    expect(resolveLink('1-cam', './direct')).toEqual({ id: '1-cam/direct', anchor: '' })
  })

  it('une ancre seule reste sur la même page', () => {
    expect(resolveLink('1-cam', '#zoom')).toEqual({ id: '1-cam', anchor: 'zoom' })
  })

  it('sort de docs/ ou vise un autre fichier : null', () => {
    expect(resolveLink('1-cam', '../../README.md')).toBeNull()
    expect(resolveLink('', '../README.md')).toBeNull()
    expect(resolveLink('1-cam', 'notes.md')).toBeNull()
  })
})

describe('buildCatalog', () => {
  const catalog = buildCatalog(FILES)

  it('suit les sommaires des README : rubriques, groupes et ordre', () => {
    expect(catalog.home.title).toBe('Accueil')
    expect(catalog.sections.map((section) => section.page.id)).toEqual(['1-cam'])
    const groups = catalog.sections[0].groups
    expect(groups.map((group) => group.title)).toEqual([undefined, 'Groupe', undefined])
    expect(groups.map((group) => group.pages.map((page) => page.id))).toEqual([['1-cam/direct'], ['1-cam/zoom', '1-cam/aussi'], ['1-cam/fin']])
    expect(groups[2].pages[0].title).toBe('1-cam/fin')
    expect(allPages(catalog).map((page) => page.id)).toEqual(['', '1-cam', '1-cam/direct', '1-cam/zoom', '1-cam/aussi', '1-cam/fin'])
  })

  it('sans accueil, un accueil vide', () => {
    expect(buildCatalog({}).home.id).toBe('')
    expect(buildCatalog({}).sections).toEqual([])
  })

  it('un README sans lien donne une rubrique vide', () => {
    expect(buildCatalog({ 'docs/README.md': '- [A](a/README.md)', 'docs/a/README.md': '# A' }).sections[0].groups).toEqual([])
  })
})

describe('filterSections', () => {
  const { sections } = buildCatalog(FILES)

  it('sans recherche, tout le sommaire', () => {
    expect(filterSections(sections, '  ')).toBe(sections)
  })

  it('cherche dans les titres, les intertitres et les titres de groupe, sans accents', () => {
    const ids = (query: string) => filterSections(sections, query).flatMap((section) => section.groups.flatMap((group) => group.pages.map((page) => page.id)))
    expect(ids('zoom')).toEqual(['1-cam/zoom'])
    expect(ids('section grasse')).toEqual(['1-cam/direct'])
    expect(ids('groupe')).toEqual(['1-cam/zoom', '1-cam/aussi'])
    expect(ids('CAMERAS')).toHaveLength(4)
    expect(ids('introuvable')).toEqual([])
    expect(filterSections(sections, 'introuvable')).toEqual([])
  })
})

describe('resolveImage', () => {
  const images = { '1-cam/img/a.png': '/a.png', 'racine.png': '/r.png' }
  it('relatif à la page, avec . et .., depuis la racine ou une page', () => {
    expect(resolveImage('1-cam', 'img/a.png', images)).toBe('/a.png')
    expect(resolveImage('1-cam', './img//a.png', images)).toBe('/a.png')
    expect(resolveImage('1-cam/direct', '../img/a.png', images)).toBe('/a.png')
    expect(resolveImage('', 'racine.png', images)).toBe('/r.png')
  })
  it('null si le fichier n’existe pas ou si le chemin sort de docs/', () => {
    expect(resolveImage('1-cam', 'img/b.png', images)).toBeNull()
    expect(resolveImage('', '../racine.png', images)).toBeNull()
  })
})

describe('le vrai sommaire du dépôt', () => {
  it('liste toutes les pages de docs/ : accueil, six rubriques, des dizaines de pages', () => {
    expect(CATALOG.home.title).toBe('Documentation de la maison')
    expect(CATALOG.sections).toHaveLength(6)
    expect(allPages(CATALOG).length).toBeGreaterThan(50)
  })
})
