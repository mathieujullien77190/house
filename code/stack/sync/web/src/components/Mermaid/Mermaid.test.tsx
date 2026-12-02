import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import mermaid from 'mermaid'
import Mermaid from './Mermaid'

vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), render: vi.fn() } }))

const m = vi.mocked(mermaid)

beforeEach(() => {
  m.initialize.mockReset()
  m.render.mockReset()
})

describe('Mermaid', () => {
  it('dessine le schéma en SVG, thème clair puis sombre', async () => {
    m.render.mockResolvedValue({ svg: '<svg data-testid="svg"></svg>', diagramType: 'flowchart', bindFunctions: undefined })
    const { rerender } = render(<Mermaid code="flowchart LR" theme="light" />)
    expect(screen.getByText('Schéma en cours de dessin…')).toBeTruthy()
    expect(await screen.findByTestId('svg')).toBeTruthy()
    expect(m.initialize).toHaveBeenLastCalledWith({ startOnLoad: false, securityLevel: 'strict', theme: 'default' })
    expect(m.render).toHaveBeenLastCalledWith(expect.stringMatching(/^mermaid-\d+$/), 'flowchart LR')
    rerender(<Mermaid code="flowchart LR" theme="dark" />)
    await waitFor(() => expect(m.initialize).toHaveBeenLastCalledWith({ startOnLoad: false, securityLevel: 'strict', theme: 'dark' }))
  })

  it('si le dessin échoue, le code reste lisible', async () => {
    m.render.mockRejectedValue(new Error('syntaxe'))
    render(<Mermaid code="flowchart LR\n  oups" theme="light" />)
    expect(await screen.findByText(/n’a pas pu être dessiné/)).toBeTruthy()
    expect(screen.getByText(/oups/)).toBeTruthy()
  })

  it('un dessin périmé (le composant a été retiré) est jeté', async () => {
    let finish: (value: { svg: string; diagramType: string; bindFunctions: undefined }) => void = () => {}
    m.render.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const { unmount } = render(<Mermaid code="flowchart LR" theme="light" />)
    await waitFor(() => expect(m.render).toHaveBeenCalled())
    unmount()
    finish({ svg: '<svg></svg>', diagramType: 'flowchart', bindFunctions: undefined })
  })

  it('une erreur d’un dessin périmé est jetée aussi', async () => {
    let fail: (reason: Error) => void = () => {}
    m.render.mockReturnValue(new Promise((_, reject) => (fail = reject)))
    const { unmount } = render(<Mermaid code="flowchart LR" theme="light" />)
    await waitFor(() => expect(m.render).toHaveBeenCalled())
    unmount()
    fail(new Error('trop tard'))
  })
})
