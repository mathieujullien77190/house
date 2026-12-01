import type { DocCatalog, DocGroup, DocPage, DocSection } from './types'

/** Le nom d'un dossier ou d'un fichier sans son numéro d'ordre ni son extension (`01-reseau.md` → `reseau`). */
export const stripOrder = (name: string): string => name.replace(/\.md$/, '').replace(/^\d+-/, '')

/** Le titre de la page : sa première ligne `# Titre`, sinon son id. */
export const pageTitle = (source: string, fallback: string): string => {
  const match = /^#\s+(.+)$/m.exec(source)
  return match ? match[1].trim() : fallback
}

/** Les titres `##` de la page, sans le marquage du gras ni du code. */
export const pageHeadings = (source: string): string[] =>
  [...source.matchAll(/^##\s+(.+)$/gm)].map((match) => match[1].replace(/[*`]/g, '').trim())

/**
 * Le sommaire à partir des fichiers : `./pages/<rubrique>/<page>.md` ou `./pages/<rubrique>/<groupe>/<page>.md`, rangés par leur chemin
 * (les numéros d'ordre en tête des noms). Les titres des dossiers viennent de `titles`.
 */
export const buildCatalog = (files: Record<string, string>, titles: Record<string, string>): DocCatalog => {
  const sections: DocSection[] = []
  const pages: DocPage[] = []
  for (const path of Object.keys(files).sort()) {
    const parts = path.replace(/^\.\/pages\//, '').split('/')
    const sectionId = parts[0]
    const groupId = parts.length > 2 ? parts[1] : sectionId
    const id = stripOrder(parts[parts.length - 1])
    const source = files[path]
    const page: DocPage = { id, title: pageTitle(source, id), headings: pageHeadings(source), source, sectionId, groupId }
    let section = sections.find((s) => s.id === sectionId)
    if (!section) {
      section = { id: sectionId, title: titles[sectionId] ?? stripOrder(sectionId), groups: [] }
      sections.push(section)
    }
    let group = section.groups.find((g) => g.id === groupId)
    if (!group) {
      group = { id: groupId, title: groupId === sectionId ? undefined : (titles[groupId] ?? stripOrder(groupId)), pages: [] }
      section.groups.push(group)
    }
    group.pages.push(page)
    pages.push(page)
  }
  return { sections, pages }
}

/** Sans accents ni majuscules, pour chercher « clim » dans « Clims » ou « camera » dans « Caméras ». */
export const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/** Une page répond à la recherche si son titre, un de ses titres `##` ou le titre de son groupe ou de sa rubrique contient chaque mot cherché. */
const matches = (page: DocPage, words: string[], context: string): boolean => {
  const haystack = normalize([page.title, ...page.headings, context].join(' '))
  return words.every((word) => haystack.includes(word))
}

/** Le sommaire réduit aux pages qui répondent à la recherche (tout le sommaire si elle est vide) ; les groupes et rubriques vides disparaissent. */
export const filterSections = (sections: DocSection[], query: string): DocSection[] => {
  const words = normalize(query).split(/\s+/).filter((word) => word.length > 0)
  if (words.length === 0) return sections
  return sections
    .map((section) => ({
      ...section,
      groups: section.groups
        .map((group): DocGroup => ({ ...group, pages: group.pages.filter((page) => matches(page, words, `${section.title} ${group.title ?? ''}`)) }))
        .filter((group) => group.pages.length > 0),
    }))
    .filter((section) => section.groups.length > 0)
}
