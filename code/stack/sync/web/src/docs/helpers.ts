import type { DocCatalog, DocGroup, DocPage, DocSection, DocTarget } from './types'

/** L'ancre GitHub d'un intertitre (la même règle que le contrôle des liens de `docs/`). */
export const slug = (heading: string): string =>
  heading
    .toLowerCase()
    .replace(/[`*_]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s/g, '-')

/** L'id d'une page d'après le chemin de son fichier (`…/docs/2-cameras/README.md` → `2-cameras`, `…/docs/README.md` → ``). */
export const pageId = (path: string): string => path.replace(/^(?:.*\/)?docs\//, '').replace(/\/?README\.md$/, '')

/** Le titre de la page : sa première ligne `# Titre`, sinon son id. */
export const pageTitle = (source: string, fallback: string): string => {
  const match = /^#\s+(.+)$/m.exec(source)
  return match ? match[1].trim() : fallback
}

/** Les titres `##` de la page, sans le marquage du gras ni du code. */
export const pageHeadings = (source: string): string[] =>
  [...source.matchAll(/^##\s+(.+)$/gm)].map((match) => match[1].replace(/[*`]/g, '').trim())

/**
 * Où mène un lien relatif d'un README, depuis le dossier `fromId` : `../x/README.md#ancre`, `#ancre` (la même page) ou un dossier.
 * Null si le lien sort de `docs/` (le dépôt, le code) ou vise autre chose qu'un README.
 */
export const resolveLink = (fromId: string, href: string): DocTarget | null => {
  const [path, anchor = ''] = href.split('#')
  const parts = fromId === '' ? [] : fromId.split('/')
  const segments = path.split('/').filter((segment) => segment !== '' && segment !== '.')
  for (const [index, segment] of segments.entries()) {
    if (segment === '..') {
      if (parts.length === 0) return null
      parts.pop()
    } else if (segment === 'README.md' && index === segments.length - 1) {
      continue
    } else if (segment.endsWith('.md')) {
      return null
    } else {
      parts.push(segment)
    }
  }
  return { id: parts.join('/'), anchor }
}

const LIST_LINK = /^(\s*)- \[[^\]]+\]\(([^)\s]+)\)/
const LIST_GROUP = /^- \*\*(.+)\*\*\s*$/

/**
 * Le sommaire d'après les fichiers `README.md` (clé : leur chemin) : `docs/README.md` liste les rubriques, le `README.md` de chaque
 * rubrique liste ses pages (un `- **Groupe**` ouvre un groupe dont les liens sont indentés). L'ordre et les groupes sont ceux des README.
 */
export const buildCatalog = (files: Record<string, string>): DocCatalog => {
  const pages = new Map<string, DocPage>()
  for (const [path, source] of Object.entries(files)) {
    const id = pageId(path)
    pages.set(id, { id, title: pageTitle(source, id), headings: pageHeadings(source), source })
  }
  // Les pages liées par les lignes `- [texte](chemin)` d'un README, avec le groupe `- **Titre**` qui les précède.
  const listed = (fromId: string): { group?: string; page: DocPage }[] => {
    const out: { group?: string; page: DocPage }[] = []
    let group: string | undefined
    for (const line of (pages.get(fromId)?.source ?? '').split(/\r?\n/)) {
      const heading = LIST_GROUP.exec(line)
      if (heading) group = heading[1]
      const link = LIST_LINK.exec(line)
      const target = link ? resolveLink(fromId, link[2]) : null
      const page = target ? pages.get(target.id) : undefined
      if (link && page) out.push({ group: link[1] === '' ? undefined : group, page })
    }
    return out
  }
  const home = pages.get('') ?? { id: '', title: '', headings: [], source: '' }
  const sections = listed('').map(({ page }): DocSection => {
    const groups: DocGroup[] = []
    for (const entry of listed(page.id)) {
      const last = groups[groups.length - 1]
      if (last && last.title === entry.group) last.pages.push(entry.page)
      else groups.push({ title: entry.group, pages: [entry.page] })
    }
    return { page, groups }
  })
  return { home, sections }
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
        .map((group): DocGroup => ({ ...group, pages: group.pages.filter((page) => matches(page, words, `${section.page.title} ${group.title ?? ''}`)) }))
        .filter((group) => group.pages.length > 0),
    }))
    .filter((section) => section.groups.length > 0)
}

/** Toutes les pages dans l'ordre du sommaire : l'accueil, puis chaque rubrique et ses pages. */
export const allPages = (catalog: DocCatalog): DocPage[] => [catalog.home, ...catalog.sections.flatMap((section) => [section.page, ...section.groups.flatMap((group) => group.pages)])]

/**
 * L'adresse d'une image d'un README, depuis le dossier `fromId` : `img/montage.png` ou `../x/img/a.png`. `images` : les adresses des fichiers, par chemin dans `docs/`.
 * Null si le chemin sort de `docs/` ou si le fichier n'existe pas.
 */
export const resolveImage = (fromId: string, src: string, images: Record<string, string>): string | null => {
  const parts = fromId === '' ? [] : fromId.split('/')
  for (const segment of src.split('/')) {
    if (segment === '' || segment === '.') continue
    if (segment === '..') {
      if (parts.length === 0) return null
      parts.pop()
    } else parts.push(segment)
  }
  return images[parts.join('/')] ?? null
}
