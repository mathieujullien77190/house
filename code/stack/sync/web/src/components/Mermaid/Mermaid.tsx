import { useEffect, useState } from 'react'
import MermaidUI from './UI'
import { nextId } from './helpers'
import type { MermaidProps, MermaidResult } from './types'

/**
 * Un schéma Mermaid : la bibliothèque (lourde) n'est chargée qu'au premier schéma affiché, puis le code est dessiné en SVG
 * dans le thème de la page. Si le dessin échoue, le code du schéma reste lisible.
 */
const Mermaid = ({ code, theme }: MermaidProps) => {
  const [result, setResult] = useState<MermaidResult | null>(null)

  useEffect(() => {
    let stale = false
    const draw = async () => {
      try {
        const { default: mermaid } = await import('mermaid')
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: theme === 'dark' ? 'dark' : 'default' })
        const { svg } = await mermaid.render(nextId(), code)
        if (!stale) setResult({ svg })
      } catch {
        if (!stale) setResult({ svg: null })
      }
    }
    void draw()
    return () => {
      stale = true
    }
  }, [code, theme])

  return <MermaidUI code={code} result={result} />
}

export default Mermaid
