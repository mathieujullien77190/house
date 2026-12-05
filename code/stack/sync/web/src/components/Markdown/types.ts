/** Un morceau de texte dans une ligne : texte, gras, italique, code ou lien. */
export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; children: Inline[] }
  | { kind: 'em'; children: Inline[] }
  | { kind: 'code'; text: string }
  | { kind: 'link'; href: string; children: Inline[] }
  | { kind: 'image'; alt: string; src: string }

/** Une image ouverte en grand : son adresse et son texte. */
export interface ZoomedImage {
  url: string
  alt: string
}

export interface ListItem {
  content: Inline[]
  /** Une sous-liste (un seul niveau d'imbrication). */
  children?: { ordered: boolean; items: ListItem[] }
}

/** Un bloc du document, dans l'ordre du texte. */
export type Block =
  | { kind: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; id: string; content: Inline[] }
  | { kind: 'paragraph'; content: Inline[] }
  | { kind: 'list'; ordered: boolean; items: ListItem[] }
  | { kind: 'code'; lang: string; text: string }
  | { kind: 'table'; head: Inline[][]; rows: Inline[][][] }
  | { kind: 'quote'; paragraphs: Inline[][] }
  | { kind: 'rule' }

export interface MarkdownProps {
  /** Le texte en Markdown : titres, paragraphes, listes, gras, italique, code, tableaux, citations `>`, liens, blocs de code (dont ```mermaid). */
  source: string
  /** Le thème de la page, pour les schémas. */
  theme: 'light' | 'dark'
  /**
   * Où mène un lien qui n'est pas une adresse web : l'adresse à poser dessus (la page visée), ou null si le lien ne mène nulle part
   * (il est alors écrit en texte simple). Les adresses `https:` s'ouvrent dans un autre onglet sans passer par là.
   */
  resolve: (href: string) => string | null
  /** Un clic sur un lien résolu : le parent change de page. */
  onLink: (target: string) => void
  /** L'adresse d'une image `![texte](chemin)` d'après son chemin dans le README, ou null si elle n'existe pas (le texte seul est alors écrit). Sans cette fonction, aucune image. */
  image?: (src: string) => string | null
}
