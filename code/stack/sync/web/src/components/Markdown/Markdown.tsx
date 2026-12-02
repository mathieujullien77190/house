import { parseMarkdown } from './helpers'
import MarkdownUI from './UI'
import type { MarkdownProps } from './types'

/** Un texte Markdown rendu sans bibliothèque : titres (avec leur ancre), paragraphes, listes, code, tableaux, citations, liens et schémas Mermaid. */
const Markdown = ({ source, theme, resolve, onLink }: MarkdownProps) => <MarkdownUI blocks={parseMarkdown(source)} theme={theme} resolve={resolve} onLink={onLink} />

export default Markdown
