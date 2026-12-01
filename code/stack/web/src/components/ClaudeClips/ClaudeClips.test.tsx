import { act, fireEvent, render, screen } from '@testing-library/react'
import { flush } from '@/test/fetch'
import type { ClaudeSighting, EventRow } from '@/types'
import ClaudeClips from './ClaudeClips'

vi.mock('@/lib/api', () => ({ fetchClaudeEvents: vi.fn(), setClaudeDecision: vi.fn() }))
// La vignette (une image fixe) est simulée : un bouton qui annonce la durée lue.
vi.mock('@/components/ClipThumb', () => ({
  default: (p: { path: string; className: string; onDuration?: (seconds: number) => void }) => (
    <button data-testid="thumb" className={p.className} onClick={() => p.onDuration?.(12)}>
      vignette {p.path}
    </button>
  ),
}))
const api = await import('@/lib/api')

const seen = (over: Partial<ClaudeSighting> = {}): ClaudeSighting => ({ kind: 'animal', note: 'renard qui traverse', model: 'sonnet', at: 2000, decision: null, ...over })

const event = (id: string, over: Partial<EventRow> = {}): EventRow =>
  ({
    id,
    camera: 'salon-de-jardin',
    label: 'motion',
    started_at: 1000,
    ended_at: 1010,
    clip: `/clips/${id}`,
    clip_h264: `/clips/${id}/h264`,
    clip_audio: null,
    clip_started_at: null,
    saved: false,
    note: '',
    claude: seen(),
    orientation: 'landscape',
    ...over,
  }) as EventRow

const mount = async (list: EventRow[], onOpenCamera?: (camera: string, eventId?: string) => void) => {
  vi.mocked(api.fetchClaudeEvents).mockResolvedValue(list)
  const view = render(<ClaudeClips apiKey="k" onOpenCamera={onOpenCamera} />)
  await act(flush)
  return view
}

describe('ClaudeClips', () => {
  it('rien tant que la liste n’est pas lue, si elle est vide ou illisible', async () => {
    vi.mocked(api.fetchClaudeEvents).mockReturnValue(new Promise(() => undefined))
    const first = render(<ClaudeClips apiKey="k" />)
    expect(first.container).toBeEmptyDOMElement()
    first.unmount()
    const empty = await mount([])
    expect(empty.container).toBeEmptyDOMElement()
    empty.unmount()
    vi.mocked(api.fetchClaudeEvents).mockRejectedValue(new Error('x'))
    const failed = render(<ClaudeClips apiKey="k" />)
    await act(flush)
    expect(failed.container).toBeEmptyDOMElement()
    expect(api.fetchClaudeEvents).toHaveBeenCalledWith('k')
  })

  it('ignore une réponse arrivée après le démontage', async () => {
    let ok: (list: EventRow[]) => void = () => undefined
    vi.mocked(api.fetchClaudeEvents).mockReturnValueOnce(new Promise((resolve) => (ok = resolve)))
    render(<ClaudeClips apiKey="k" />).unmount()
    await act(async () => {
      ok([event('a')])
      await flush()
    })
  })

  it('les clips repérés : vignette, personne ou animal, la note et le modèle ; un portrait est tourné, un clip effacé sans vignette', async () => {
    await mount([
      event('a'),
      event('b', { orientation: 'portrait', claude: seen({ kind: 'person', note: 'facteur', model: 'haiku' }) }),
      event('c', { clip: null, clip_h264: null, claude: null }),
    ])
    expect(screen.getByText('Repérés par Claude')).toBeInTheDocument()
    expect(screen.getByText('🦊 salon-de-jardin')).toBeInTheDocument()
    expect(screen.getByText('👤 salon-de-jardin')).toBeInTheDocument()
    expect(screen.getByText('Autre animal : renard qui traverse')).toBeInTheDocument()
    expect(screen.getByText('Humain : facteur')).toBeInTheDocument()
    expect(screen.getByText('vu par haiku')).toBeInTheDocument()
    const thumbs = screen.getAllByTestId('thumb')
    expect(thumbs).toHaveLength(2)
    expect(thumbs[1].className).toContain('rotate-90')
    // Sans ce que Claude a vu : le nom seul.
    expect(screen.getByText('salon-de-jardin')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Garder' })).toHaveLength(3)
  })

  it('la durée lue s’ajoute à la légende, une seule fois', async () => {
    await mount([event('a'), event('b', { orientation: 'portrait' })])
    const [first, second] = screen.getAllByTestId('thumb')
    fireEvent.click(first)
    fireEvent.click(first)
    fireEvent.click(second)
    expect(screen.getAllByText(/12 s/)).toHaveLength(2)
  })

  it('un clic ouvre la caméra sur le clip ; sans rappel, rien', async () => {
    const open = vi.fn()
    const view = await mount([event('a')], open)
    fireEvent.click(screen.getByLabelText(/salon-de-jardin/))
    expect(open).toHaveBeenCalledWith('salon-de-jardin', 'a')
    view.unmount()
    await mount([event('a')])
    fireEvent.click(screen.getByLabelText(/salon-de-jardin/))
  })

  it('Garder ou Jeter : le clip quitte la liste ; un échec le laisse avec un message, effacé au nouvel essai', async () => {
    await mount([event('a'), event('b')])
    vi.mocked(api.setClaudeDecision).mockResolvedValueOnce(undefined)
    fireEvent.click(screen.getAllByRole('button', { name: 'Garder' })[0])
    await act(flush)
    expect(api.setClaudeDecision).toHaveBeenCalledWith('k', 'a', 'keep')
    expect(screen.getAllByRole('button', { name: 'Garder' })).toHaveLength(1)
    vi.mocked(api.setClaudeDecision).mockRejectedValueOnce(new Error('x'))
    fireEvent.click(screen.getByRole('button', { name: 'Jeter' }))
    await act(flush)
    expect(api.setClaudeDecision).toHaveBeenLastCalledWith('k', 'b', 'drop')
    expect(screen.getByText('La décision n’a pas pu être envoyée.')).toBeInTheDocument()
    vi.mocked(api.setClaudeDecision).mockReturnValueOnce(new Promise(() => undefined))
    fireEvent.click(screen.getByRole('button', { name: 'Jeter' }))
    expect(screen.queryByText('La décision n’a pas pu être envoyée.')).toBeNull()
  })
})
