/** Une page de la documentation : un fichier Markdown de `pages/`. */
export interface DocPage {
  /** Le nom du fichier sans son numéro d'ordre (`01-reseau.md` → `reseau`), unique dans toute la doc. */
  id: string
  /** La première ligne `# Titre` du fichier. */
  title: string
  /** Les titres `##` de la page : la recherche les lit aussi. */
  headings: string[]
  source: string
  sectionId: string
  groupId: string
}

export interface DocGroup {
  id: string
  /** Absent : les pages sont posées directement sous la rubrique. */
  title?: string
  pages: DocPage[]
}

export interface DocSection {
  id: string
  title: string
  groups: DocGroup[]
}

export interface DocCatalog {
  sections: DocSection[]
  /** Toutes les pages, dans l'ordre du sommaire. */
  pages: DocPage[]
}
