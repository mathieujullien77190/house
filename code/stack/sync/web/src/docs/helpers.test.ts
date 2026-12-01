import { describe, expect, it } from 'vitest'
import { CATALOG } from '@/docs'
import { BLOCK_DIAGRAMS, WIRING } from '@/docs/diagrams'
import { buildCatalog, filterSections, normalize, pageHeadings, pageTitle, stripOrder } from './helpers'

const FILES = {
  './pages/2-maison/01-volets.md': '# Volets\n\n## Somfy\n\n## Servos **Nice**\n',
  './pages/1-vue/02-reseau.md': '# Réseau et adresses\n',
  './pages/1-vue/01-systeme.md': 'pas de titre',
  './pages/3-apps/1-webapp/01-webapp.md': '# La WebApp\n',
  './pages/3-apps/9-autre/01-autre.md': '# Autre\n',
}
const TITLES = { '1-vue': 'Vue d’ensemble', '2-maison': 'Maison', '3-apps': 'Applications', '1-webapp': 'WebApp' }

describe('buildCatalog', () => {
  it('range les pages par rubrique et groupe, dans l’ordre des numéros, avec titres et intertitres', () => {
    const catalog = buildCatalog(FILES, TITLES)
    expect(catalog.pages.map((page) => page.id)).toEqual(['systeme', 'reseau', 'volets', 'webapp', 'autre'])
    expect(catalog.sections.map((section) => section.title)).toEqual(['Vue d’ensemble', 'Maison', 'Applications'])
    expect(catalog.sections[0].groups).toHaveLength(1)
    expect(catalog.sections[0].groups[0].title).toBeUndefined()
    expect(catalog.sections[2].groups.map((group) => group.title)).toEqual(['WebApp', 'autre'])
    expect(catalog.pages[0].title).toBe('systeme')
    expect(catalog.pages[2].headings).toEqual(['Somfy', 'Servos Nice'])
  })

  it('donne leur nom sans numéro aux dossiers sans titre', () => {
    expect(buildCatalog({ './pages/7-divers/01-a.md': '# A' }, {}).sections[0].title).toBe('divers')
  })
})

describe('outils', () => {
  it('lit le titre, les intertitres et le nom sans numéro', () => {
    expect(pageTitle('texte\n#  Titre  \n', 'x')).toBe('Titre')
    expect(pageTitle('## seulement un intertitre', 'x')).toBe('x')
    expect(pageHeadings('# T\n## A `b`\n### C')).toEqual(['A b'])
    expect(stripOrder('01-reseau.md')).toBe('reseau')
    expect(stripOrder('reseau')).toBe('reseau')
    expect(normalize('Caméras Été')).toBe('cameras ete')
  })
})

describe('filterSections', () => {
  const { sections } = buildCatalog(FILES, TITLES)

  it('garde tout le sommaire sans recherche', () => {
    expect(filterSections(sections, '  ')).toBe(sections)
  })

  it('cherche sans accents dans les titres, intertitres, groupes et rubriques ; chaque mot doit répondre', () => {
    const ids = (query: string) => filterSections(sections, query).flatMap((s) => s.groups.flatMap((g) => g.pages.map((p) => p.id)))
    expect(ids('reseau')).toEqual(['reseau'])
    expect(ids('nice')).toEqual(['volets'])
    expect(ids('webapp')).toEqual(['webapp'])
    expect(ids('maison volets')).toEqual(['volets'])
    expect(ids('maison webapp')).toEqual([])
    expect(filterSections(sections, 'introuvable')).toEqual([])
  })
})

describe('la documentation du dépôt', () => {
  it('a des pages aux ids uniques, toutes titrées', () => {
    const ids = CATALOG.pages.map((page) => page.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(CATALOG.pages.every((page) => page.source.startsWith(`# ${page.title}`))).toBe(true)
  })

  it('ne fait de liens que vers des pages qui existent, et ne pose que des schémas connus', () => {
    const ids = new Set(CATALOG.pages.map((page) => page.id))
    const schemas = new Set([...Object.keys(BLOCK_DIAGRAMS), ...Object.keys(WIRING)])
    for (const page of CATALOG.pages) {
      for (const [, target] of page.source.matchAll(/\]\(#([\w-]+)\)/g)) expect(ids, `${page.id} → ${target}`).toContain(target)
      for (const [, schema] of page.source.matchAll(/^\{\{schema:([\w-]+)\}\}$/gm)) expect(schemas, `${page.id} → ${schema}`).toContain(schema)
    }
  })

  it('donne à chaque schéma l’id de sa clé', () => {
    for (const [id, view] of Object.entries(WIRING)) expect(view.id).toBe(id)
  })
})
