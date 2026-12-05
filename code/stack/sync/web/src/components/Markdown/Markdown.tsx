import { useEffect, useState } from 'react'
import { parseMarkdown } from './helpers'
import MarkdownUI from './UI'
import type { MarkdownProps, ZoomedImage } from './types'

/**
 * Un texte Markdown rendu sans bibliothèque : titres (avec leur ancre), paragraphes, listes, code, tableaux, citations, liens, images et schémas Mermaid.
 * Un clic sur une image l'ouvre en grand (un clic ou Échap la ferme).
 */
const Markdown = ({ source, theme, resolve, onLink, image }: MarkdownProps) => {
  const [zoomed, setZoomed] = useState<ZoomedImage | null>(null)
  useEffect(() => {
    if (!zoomed) return
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setZoomed(null)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [zoomed])
  return <MarkdownUI blocks={parseMarkdown(source)} theme={theme} resolve={resolve} onLink={onLink} image={image} zoomed={zoomed} onZoom={setZoomed} />
}

export default Markdown
