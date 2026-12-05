import { useEffect, useState } from 'react'
import { ANCHOR_PREFIX } from '@/components/Markdown'
import { CATALOG, IMAGES } from '@/docs'
import { allPages, filterSections, resolveImage, resolveLink } from '@/docs/helpers'
import DocumentationUI from './UI'
import { HASH_PREFIX } from './constants'
import { hashOf, parseHash } from './helpers'
import type { DocumentationProps } from './types'

/**
 * L'onglet Documentation : les `README.md` de `docs/`, une page à la fois. Tient la page affichée (gardée dans l'adresse,
 * `#doc/<page>#<ancre>`), la recherche dans les titres et le menu du sommaire sur téléphone. Les liens relatifs des README
 * mènent à une autre page de l'onglet.
 */
const Documentation = ({ theme, catalog = CATALOG }: DocumentationProps) => {
  const pages = allPages(catalog)
  const [location, setLocation] = useState(() => parseHash(window.location.hash))
  const [query, setQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const page = pages.find((candidate) => candidate.id === location.id) ?? catalog.home

  // Après chaque changement de page : jusqu'à l'ancre demandée, sinon en haut.
  useEffect(() => {
    const target = location.anchor === '' ? null : document.getElementById(`${ANCHOR_PREFIX}${location.anchor}`)
    if (target) target.scrollIntoView()
    else window.scrollTo({ top: 0 })
  }, [page.id, location])

  // Un lien relatif devient l'adresse de la page visée ; un lien qui ne mène à aucune page n'est pas un lien.
  const resolve = (href: string): string | null => {
    const target = resolveLink(page.id, href)
    return target && pages.some((candidate) => candidate.id === target.id) ? hashOf(target.id, target.anchor) : null
  }

  const image = (src: string): string | null => resolveImage(page.id, src, IMAGES)

  const open = (hash: string) => {
    setLocation(parseHash(hash))
    setMenuOpen(false)
    window.history.replaceState(null, '', hash)
  }

  return (
    <DocumentationUI
      catalog={catalog}
      sections={filterSections(catalog.sections, query)}
      page={page}
      theme={theme}
      query={query}
      menuOpen={menuOpen}
      onQuery={setQuery}
      onMenuToggle={() => setMenuOpen(!menuOpen)}
      onSelect={(id) => open(`${HASH_PREFIX}${id}`)}
      resolve={resolve}
      onLink={open}
      image={image}
    />
  )
}

export default Documentation
