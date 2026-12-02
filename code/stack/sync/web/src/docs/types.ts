/** Une page de la documentation : un `README.md` du dossier `docs/` du dépôt. */
export interface DocPage {
  /** Son dossier dans `docs/` (`4-applications/house-sync/sync-base`), vide pour `docs/README.md`. */
  id: string
  /** La première ligne `# Titre` du fichier. */
  title: string
  /** Les titres `##` de la page : la recherche les lit aussi. */
  headings: string[]
  source: string
}

export interface DocGroup {
  /** Absent : les pages sont posées directement sous la rubrique. */
  title?: string
  pages: DocPage[]
}

export interface DocSection {
  /** La page d'accueil de la rubrique (son `README.md`). */
  page: DocPage
  groups: DocGroup[]
}

export interface DocCatalog {
  /** `docs/README.md`. */
  home: DocPage
  /** Les rubriques et leurs pages, dans l'ordre des sommaires des README. */
  sections: DocSection[]
}

/** Un lien relatif d'un README, résolu : la page visée (son id) et l'ancre éventuelle. */
export interface DocTarget {
  id: string
  anchor: string
}
