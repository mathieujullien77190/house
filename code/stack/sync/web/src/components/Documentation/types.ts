import type { DocCatalog, DocPage, DocSection } from '@/docs'

export interface DocumentationProps {
  theme: 'light' | 'dark'
  /** Le sommaire et ses pages ; celui du dépôt par défaut (les essais en passent un plus petit). */
  catalog?: DocCatalog
}

export interface DocumentationUIProps {
  catalog: DocCatalog
  /** Le sommaire déjà réduit par la recherche. */
  sections: DocSection[]
  page: DocPage
  theme: 'light' | 'dark'
  query: string
  /** Sur téléphone : le sommaire est déplié (sur grand écran il est toujours là, à gauche). */
  menuOpen: boolean
  onQuery: (query: string) => void
  onMenuToggle: () => void
  onSelect: (id: string) => void
  resolve: (href: string) => string | null
  onLink: (hash: string) => void
  /** L'adresse d'une image d'un README d'après son chemin dans la page. */
  image?: (src: string) => string | null
}
