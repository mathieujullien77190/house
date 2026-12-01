import type { ReactNode } from 'react'

/** Un morceau de texte dans une ligne : texte, gras, italique, code ou lien. */
export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; children: Inline[] }
  | { kind: 'em'; children: Inline[] }
  | { kind: 'code'; text: string }
  | { kind: 'link'; href: string; children: Inline[] }

export interface ListItem {
  content: Inline[]
  /** Une sous-liste (un seul niveau d'imbrication). */
  children?: { ordered: boolean; items: ListItem[] }
}

/** Un bloc du document, dans l'ordre du texte. */
export type Block =
  | { kind: 'heading'; level: 1 | 2 | 3 | 4; content: Inline[] }
  | { kind: 'paragraph'; content: Inline[] }
  | { kind: 'list'; ordered: boolean; items: ListItem[] }
  | { kind: 'code'; text: string }
  | { kind: 'table'; head: Inline[][]; rows: Inline[][][] }
  | { kind: 'quote'; paragraphs: Inline[][] }
  | { kind: 'schema'; id: string }
  | { kind: 'rule' }

export interface MarkdownProps {
  /** Le texte en Markdown simple : titres, paragraphes, listes, gras, italique, code, tableaux, encadrés `>`, liens, `{{schema:id}}`. */
  source: string
  /** Ce qu'on pose à la place d'une ligne `{{schema:id}}` (un schéma SVG, par exemple), par id. */
  schemas?: Record<string, ReactNode>
  /** Un lien interne `[texte](#id)` : le parent change de page. Sans lui, c'est un lien d'ancre ordinaire. */
  onLink?: (id: string) => void
  /** Le texte posé à la place d'un schéma inconnu (« Schéma introuvable »). */
  missingSchema?: string
}
