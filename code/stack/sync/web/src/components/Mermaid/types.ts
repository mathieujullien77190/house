export interface MermaidProps {
  /** Le code du schéma (`flowchart LR …`). */
  code: string
  theme: 'light' | 'dark'
}

/** Le dessin fini : le SVG, ou null si Mermaid n'a pas su le dessiner. */
export interface MermaidResult {
  svg: string | null
}
