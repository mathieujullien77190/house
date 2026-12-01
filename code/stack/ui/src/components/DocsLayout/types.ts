import type { ReactNode } from 'react'

export interface DocsNavPage {
  id: string
  title: string
}

/** Un groupe de pages dans une rubrique ; sans titre, ses pages sont posées directement sous la rubrique. */
export interface DocsNavGroup {
  id: string
  title?: string
  pages: DocsNavPage[]
}

export interface DocsNavSection {
  id: string
  title: string
  groups: DocsNavGroup[]
}

export interface DocsLayoutProps {
  /** Le sommaire, déjà filtré par le parent selon la recherche. */
  sections: DocsNavSection[]
  /** L'id de la page affichée. */
  current: string
  /** Son titre, montré sur le bouton du sommaire sur téléphone. */
  currentTitle: string
  onSelect: (id: string) => void
  query: string
  onQuery: (query: string) => void
  /** Le nom du champ de recherche (« Chercher dans les titres »). */
  searchLabel: string
  /** Le texte quand la recherche ne trouve rien. */
  emptyText: string
  /** Sur téléphone : le sommaire est déplié (sur grand écran il est toujours là, à gauche). */
  menuOpen: boolean
  onMenuToggle: () => void
  /** Le nom du sommaire (« Sommaire »). */
  menuLabel: string
  /** Les pages voisines, en bas de la page (absentes au début et à la fin). */
  previous?: DocsNavPage
  next?: DocsNavPage
  /** La page affichée. */
  children: ReactNode
}
