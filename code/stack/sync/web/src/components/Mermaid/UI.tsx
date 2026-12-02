import { ERROR_TEXT, FIGURE_CLASS, LOADING_CLASS, LOADING_TEXT, PRE_CLASS } from './constants'
import type { MermaidResult } from './types'

const MermaidUI = ({ code, result }: { code: string; result: MermaidResult | null }) => {
  if (result === null) return <p className={LOADING_CLASS}>{LOADING_TEXT}</p>
  if (result.svg === null) {
    return (
      <figure className={FIGURE_CLASS}>
        <figcaption className={LOADING_CLASS}>{ERROR_TEXT}</figcaption>
        <pre className={PRE_CLASS} tabIndex={0}>
          <code>{code}</code>
        </pre>
      </figure>
    )
  }
  return <figure className={FIGURE_CLASS} role="img" aria-label="Schéma" dangerouslySetInnerHTML={{ __html: result.svg }} />
}

export default MermaidUI
