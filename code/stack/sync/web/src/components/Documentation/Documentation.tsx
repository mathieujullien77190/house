import { useState } from 'react'
import { ArchDiagram, DocsLayout, Markdown, WiringDiagram } from '@house/ui'
import { CATALOG, filterSections } from '@/docs'
import { BLOCK_DIAGRAMS, WIRING } from '@/docs/diagrams'
import { EMPTY_TEXT, HASH_PREFIX, MENU_LABEL, MISSING_SCHEMA, SEARCH_LABEL } from './constants'
import { neighbours, pageFromHash } from './helpers'
import type { DocumentationProps } from './types'

/** Les schémas posés à la place des lignes `{{schema:id}}` des pages. */
const SCHEMAS = {
  ...Object.fromEntries(Object.entries(BLOCK_DIAGRAMS).map(([id, view]) => [id, <ArchDiagram view={view} />])),
  ...Object.fromEntries(Object.entries(WIRING).map(([id, view]) => [id, <WiringDiagram view={view} />])),
}

/**
 * L'onglet Documentation : toute la doc du système pour l'utilisateur, une page par sujet. Tient la page affichée (gardée dans l'adresse,
 * `#doc/<id>`), la recherche dans les titres et le menu du sommaire sur téléphone.
 */
const Documentation = ({ catalog = CATALOG }: DocumentationProps) => {
  const [pageId, setPageId] = useState(() => pageFromHash(window.location.hash, catalog.pages).id)
  const [query, setQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const page = pageFromHash(`${HASH_PREFIX}${pageId}`, catalog.pages)
  const { previous, next } = neighbours(catalog.pages, page.id)

  // Un lien vers une page inconnue ne mène nulle part : on reste où l'on est.
  const open = (id: string) => {
    if (!catalog.pages.some((candidate) => candidate.id === id)) return
    setPageId(id)
    setMenuOpen(false)
    window.history.replaceState(null, '', `${HASH_PREFIX}${id}`)
    window.scrollTo({ top: 0 })
  }

  return (
    <DocsLayout
      sections={filterSections(catalog.sections, query)}
      current={page.id}
      currentTitle={page.title}
      onSelect={open}
      query={query}
      onQuery={setQuery}
      searchLabel={SEARCH_LABEL}
      emptyText={EMPTY_TEXT}
      menuOpen={menuOpen}
      onMenuToggle={() => setMenuOpen(!menuOpen)}
      menuLabel={MENU_LABEL}
      previous={previous}
      next={next}
    >
      <Markdown source={page.source} schemas={SCHEMAS} onLink={open} missingSchema={MISSING_SCHEMA} />
    </DocsLayout>
  )
}

export default Documentation
