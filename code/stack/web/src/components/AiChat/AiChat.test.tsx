import { act, fireEvent, render, screen } from '@testing-library/react'
import * as api from '@/lib/api'
import { usePageVisible } from '@/lib/usePageVisible'
import type { AiMessage, AiState, Recap } from '@/types'
import AiChat from './AiChat'
import {
  BUSY_ERROR,
  CANCEL_LABEL,
  CLOSE_LABEL,
  EMPTY_TEXT,
  FAST_POLL_MS,
  KEYBOARD_MS,
  LESS_POINTS_LABEL,
  LOADING_TEXT,
  MORE_LABEL,
  MORE_POINTS_LABEL,
  NOT_CONFIGURED_ERROR,
  PAGE_SIZE,
  PENDING_TEXT,
  PLACEHOLDER,
  RATE_ERROR,
  READ_ERROR,
  SEND_ERROR,
  SEND_LABEL,
  SLOW_POLL_MS,
  WORKING_TEXT,
} from './constants'

vi.mock('@/lib/api', async (original) => ({
  ...(await original<typeof import('@/lib/api')>()),
  fetchAi: vi.fn(),
  askAi: vi.fn(),
  resetAi: vi.fn(),
  cancelAi: vi.fn(),
  rateRecapPoint: vi.fn(),
}))
vi.mock('@/lib/usePageVisible', () => ({ usePageVisible: vi.fn(() => true) }))

const DRAFT_KEY = 'house-ai-draft'

const message = (over: Partial<AiMessage> = {}): AiMessage => ({ id: 'm1', role: 'user', text: 'Combien de clips ?', at: 1000, status: 'done', ...over })
const recap = (over: Partial<Recap> = {}): Recap => ({
  id: 'r1',
  kind: 'night',
  from: 100,
  to: 200,
  at: 1500,
  title: 'Nuit calme',
  summary: 'Peu de **passages**.',
  points: [
    { id: 'p1', text: 'Un renard', rating: null },
    { id: 'p2', text: 'Le vent', rating: 'boring', more: true },
  ],
  ...over,
})
const state = (over: Partial<AiState> = {}): AiState => ({ messages: [], recaps: [], progress: null, ...over })

const input = () => screen.getByPlaceholderText(PLACEHOLDER)

beforeEach(() => {
  vi.mocked(usePageVisible).mockReturnValue(true)
  vi.mocked(api.fetchAi).mockResolvedValue(state())
})

/** Les défilements de la zone des messages (scrollTop posé) : elle fait 500 px de haut. */
const scrolls = () => {
  const tops: number[] = []
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => 500 })
  Object.defineProperty(HTMLElement.prototype, 'scrollTop', { configurable: true, get: () => 0, set: (top: number) => void tops.push(top) })
  return tops
}
afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight')
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollTop')
})

describe('AiChat', () => {
  it('chargement, conversation vide, puis les messages de chaque sorte', async () => {
    let resolve: (value: AiState) => void = () => undefined
    vi.mocked(api.fetchAi).mockReturnValueOnce(new Promise((ok) => (resolve = ok)))
    render(<AiChat apiKey="k" />)
    expect(screen.getByText(LOADING_TEXT)).toBeInTheDocument()
    await act(async () => resolve(state()))
    expect(screen.getByText(EMPTY_TEXT)).toBeInTheDocument()
  })

  it('montre questions, réponses en Markdown, erreurs, séparateurs et liens', async () => {
    const onTab = vi.fn()
    const onOpenCamera = vi.fn()
    const answer = [
      '# Résumé',
      '**Gras avec [un lien](house:tab/lights)** et `code`',
      '- [le clip](house:clip/potager/1796114472.615-potager)',
      '- [l’image](house:camera/potager?at=1796114480)',
      '```',
      'SELECT 1',
      '```',
      '[le site](https://example.org) [rien](house:inconnu/x)',
    ].join('\n')
    vi.mocked(api.fetchAi).mockResolvedValue(
      state({
        messages: [
          message(),
          message({ id: 'a1', role: 'assistant', text: answer }),
          message({ id: 'a2', role: 'assistant', text: 'Échec **brut**', status: 'error' }),
          message({ id: 'z', role: 'reset', text: '' }),
        ],
      }),
    )
    render(<AiChat apiKey="k" onTab={onTab} onOpenCamera={onOpenCamera} />)
    expect(await screen.findByText('Combien de clips ?')).toBeInTheDocument()
    expect(screen.getByText('Résumé')).toBeInTheDocument()
    expect(screen.getByText('SELECT 1')).toBeInTheDocument()
    expect(screen.getByText('Échec **brut**')).toBeInTheDocument()
    expect(screen.getByText(/^Nouvelle conversation · /)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'le site' })).toHaveAttribute('href', 'https://example.org')
    expect(screen.getByText('rien').tagName).toBe('SPAN')
    fireEvent.click(screen.getByRole('button', { name: 'un lien' }))
    expect(onTab).toHaveBeenCalledWith('lights')
    fireEvent.click(screen.getByRole('button', { name: 'le clip' }))
    expect(onOpenCamera).toHaveBeenCalledWith('potager', '1796114472.615-potager', 1796114472)
    fireEvent.click(screen.getByRole('button', { name: 'l’image' }))
    expect(onOpenCamera).toHaveBeenLastCalledWith('potager', undefined, 1796114480)
  })

  it('les liens sans gestionnaire ne font rien', async () => {
    vi.mocked(api.fetchAi).mockResolvedValue(state({ messages: [message({ role: 'assistant', text: '[a](house:tab/ac) [b](house:clip/x/1-x) [c](house:camera/x)' })] }))
    render(<AiChat apiKey="k" />)
    for (const name of ['a', 'b', 'c']) fireEvent.click(await screen.findByRole('button', { name }))
  })

  it('poser une question : le brouillon est gardé puis vidé', async () => {
    localStorage.setItem(DRAFT_KEY, 'ancien')
    const asked = state({ messages: [message({ status: 'pending' })], progress: { id: 'm1', startedAt: null, steps: [] } })
    vi.mocked(api.askAi).mockResolvedValue(asked)
    render(<AiChat apiKey="k" />)
    await screen.findByText(EMPTY_TEXT)
    // la lecture suivante (plus rapide, une question est ouverte) voit la question
    vi.mocked(api.fetchAi).mockResolvedValue(asked)
    expect(input()).toHaveValue('ancien')
    fireEvent.change(input(), { target: { value: '  ligne 1\nligne 2  ' } })
    expect(input()).toHaveAttribute('rows', '2')
    expect(localStorage.getItem(DRAFT_KEY)).toBe('  ligne 1\nligne 2  ')
    // Entrée seule ne part pas
    fireEvent.keyDown(input(), { key: 'Enter' })
    fireEvent.keyDown(input(), { key: 'a', ctrlKey: true })
    expect(api.askAi).not.toHaveBeenCalled()
    await act(async () => {
      fireEvent.keyDown(input(), { key: 'Enter', ctrlKey: true })
    })
    expect(api.askAi).toHaveBeenCalledWith('k', 'ligne 1\nligne 2')
    expect(input()).toHaveValue('')
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull()
    expect(screen.getByText(PENDING_TEXT)).toBeInTheDocument()
    // une question est ouverte : pas d'envoi
    fireEvent.change(input(), { target: { value: 'autre' } })
    fireEvent.keyDown(input(), { key: 'Enter', metaKey: true })
    expect(api.askAi).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: SEND_LABEL })).toBeDisabled()
  })

  it('un champ vide ou un envoi en route ne part pas ; les erreurs d’envoi', async () => {
    render(<AiChat apiKey="k" />)
    await screen.findByText(EMPTY_TEXT)
    fireEvent.change(input(), { target: { value: '   ' } })
    fireEvent.submit(input().closest('form') as HTMLFormElement)
    expect(api.askAi).not.toHaveBeenCalled()

    let reject: (reason: unknown) => void = () => undefined
    vi.mocked(api.askAi).mockReturnValueOnce(new Promise((_ok, no) => (reject = no)))
    fireEvent.change(input(), { target: { value: 'q' } })
    fireEvent.submit(input().closest('form') as HTMLFormElement)
    fireEvent.submit(input().closest('form') as HTMLFormElement)
    expect(api.askAi).toHaveBeenCalledTimes(1)
    await act(async () => reject(new api.ApiError(409, 'x')))
    expect(screen.getByText(BUSY_ERROR)).toBeInTheDocument()
    expect(input()).toHaveValue('q')

    vi.mocked(api.askAi).mockRejectedValueOnce(new api.ApiError(503, 'x'))
    await act(async () => fireEvent.submit(input().closest('form') as HTMLFormElement))
    expect(screen.getByText(NOT_CONFIGURED_ERROR)).toBeInTheDocument()
    vi.mocked(api.askAi).mockRejectedValueOnce(new Error('réseau'))
    await act(async () => fireEvent.submit(input().closest('form') as HTMLFormElement))
    expect(screen.getByText(SEND_ERROR)).toBeInTheDocument()
  })

  it('question en cours et annulation', async () => {
    const working = state({ messages: [message({ status: 'working' })], progress: { id: 'm1', startedAt: 990, steps: Array.from({ length: 8 }, (_, index) => `étape ${index}`) } })
    vi.mocked(api.fetchAi).mockResolvedValue(working)
    vi.mocked(api.cancelAi).mockResolvedValue(state({ messages: [message({ status: 'error' })] }))
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    render(<AiChat apiKey="k" />)
    await screen.findByText(`${WORKING_TEXT} · 10 s`)
    expect(screen.queryByText('› étape 1')).toBeNull()
    expect(screen.getByText('› étape 7')).toBeInTheDocument()
    vi.mocked(api.fetchAi).mockResolvedValue(state({ messages: [message({ status: 'error' })] }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: CANCEL_LABEL })))
    expect(api.cancelAi).toHaveBeenCalledWith('k')
    expect(screen.queryByRole('button', { name: CANCEL_LABEL })).toBeNull()
  })

  it('les récaps : noter, retirer la note, voir plus, refus de l’API', async () => {
    vi.mocked(api.fetchAi).mockResolvedValue(state({ messages: [message()], recaps: [recap(), recap({ id: 'r2', kind: 'day', at: 500, summary: '', points: [{ id: 'q1', text: 'Soleil', rating: null }] })] }))
    vi.mocked(api.rateRecapPoint).mockResolvedValue()
    render(<AiChat apiKey="k" />)
    expect(await screen.findByText('Un renard')).toBeInTheDocument()
    expect(screen.queryByText('Le vent')).toBeNull()
    expect(screen.getByText('Soleil')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: `${MORE_POINTS_LABEL} (1)` }))
    expect(screen.getByText('Le vent')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: LESS_POINTS_LABEL }))
    expect(screen.queryByText('Le vent')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: `${MORE_POINTS_LABEL} (1)` }))

    const like = () => screen.getAllByRole('button', { name: '👍 Intéressant' })
    await act(async () => fireEvent.click(like()[1]))
    expect(api.rateRecapPoint).toHaveBeenLastCalledWith('k', 'r1', 'p1', 'interesting')
    expect(like()[1]).toHaveAttribute('aria-pressed', 'true')
    await act(async () => fireEvent.click(like()[1]))
    expect(api.rateRecapPoint).toHaveBeenLastCalledWith('k', 'r1', 'p1', null)
    expect(like()[1]).toHaveAttribute('aria-pressed', 'false')

    // un refus remet la note d'avant
    vi.mocked(api.rateRecapPoint).mockRejectedValueOnce(new Error('x'))
    const dislike = () => screen.getAllByRole('button', { name: '👎 Pas intéressant' })
    expect(dislike()[2]).toHaveAttribute('aria-pressed', 'true')
    await act(async () => fireEvent.click(dislike()[2]))
    expect(api.rateRecapPoint).toHaveBeenLastCalledWith('k', 'r1', 'p2', null)
    expect(dislike()[2]).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(RATE_ERROR)).toBeInTheDocument()
  })

  it('les derniers éléments seulement, puis les plus anciens', async () => {
    const messages = Array.from({ length: PAGE_SIZE + 3 }, (_, index) => message({ id: `m${index}`, text: `question ${index}`, at: 1000 + index }))
    vi.mocked(api.fetchAi).mockResolvedValue(state({ messages }))
    render(<AiChat apiKey="k" />)
    expect(await screen.findByText(`question ${PAGE_SIZE + 2}`)).toBeInTheDocument()
    expect(screen.queryByText('question 0')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: `${MORE_LABEL} (3)` }))
    expect(screen.getByText('question 0')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: new RegExp(MORE_LABEL) })).toBeNull()
  })

  it('relue vite pendant une question, lentement sinon ; une erreur de lecture puis le retour', async () => {
    vi.useFakeTimers()
    try {
      vi.mocked(api.fetchAi).mockRejectedValueOnce(new Error('x')).mockResolvedValue(state())
      render(<AiChat apiKey="k" />)
      await act(async () => vi.advanceTimersByTimeAsync(0))
      expect(screen.getByText(READ_ERROR)).toBeInTheDocument()
      await act(async () => vi.advanceTimersByTimeAsync(SLOW_POLL_MS))
      expect(screen.queryByText(READ_ERROR)).toBeNull()
      expect(api.fetchAi).toHaveBeenCalledTimes(2)

      vi.mocked(api.fetchAi).mockResolvedValue(state({ messages: [message({ status: 'pending' })], progress: { id: 'm1', startedAt: null, steps: [] } }))
      await act(async () => vi.advanceTimersByTimeAsync(SLOW_POLL_MS))
      expect(screen.getByText(PENDING_TEXT)).toBeInTheDocument()
      const calls = vi.mocked(api.fetchAi).mock.calls.length
      await act(async () => vi.advanceTimersByTimeAsync(FAST_POLL_MS))
      expect(vi.mocked(api.fetchAi).mock.calls.length).toBe(calls + 1)

      // une autre erreur que la lecture n'est pas effacée par une lecture réussie
      vi.mocked(api.fetchAi).mockRejectedValueOnce(new api.ApiError(503, 'x'))
      await act(async () => vi.advanceTimersByTimeAsync(FAST_POLL_MS))
      expect(screen.getByText(NOT_CONFIGURED_ERROR)).toBeInTheDocument()
      await act(async () => vi.advanceTimersByTimeAsync(FAST_POLL_MS))
      expect(screen.getByText(NOT_CONFIGURED_ERROR)).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('le compteur avance pendant que Claude travaille', async () => {
    vi.useFakeTimers({ now: 1_000_000 })
    try {
      vi.mocked(api.fetchAi).mockResolvedValue(state({ messages: [message({ status: 'working' })], progress: { id: 'm1', startedAt: 995, steps: [] } }))
      render(<AiChat apiKey="k" />)
      await act(async () => vi.advanceTimersByTimeAsync(0))
      expect(screen.getByText(`${WORKING_TEXT} · 5 s`)).toBeInTheDocument()
      await act(async () => vi.advanceTimersByTimeAsync(1000))
      expect(screen.getByText(`${WORKING_TEXT} · 6 s`)).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('page cachée : pas de lecture ; une réponse après le démontage est ignorée', async () => {
    vi.mocked(usePageVisible).mockReturnValue(false)
    render(<AiChat apiKey="k" />).unmount()
    expect(api.fetchAi).not.toHaveBeenCalled()
    vi.mocked(usePageVisible).mockReturnValue(true)
    let resolve: (value: AiState) => void = () => undefined
    let reject: (reason: unknown) => void = () => undefined
    vi.mocked(api.fetchAi)
      .mockReturnValueOnce(new Promise((ok) => (resolve = ok)))
      .mockReturnValueOnce(new Promise((_ok, no) => (reject = no)))
    render(<AiChat apiKey="a" />).unmount()
    render(<AiChat apiKey="b" />).unmount()
    await act(async () => {
      resolve(state())
      reject(new Error('x'))
    })
  })

  it('à l’ouverture, au focus du champ, et depuis le bouton Claude d’une caméra : la zone des messages descend en bas', async () => {
    const tops = scrolls()
    vi.useFakeTimers()
    try {
      const { rerender, unmount } = render(<AiChat apiKey="k" focusInput={1} />)
      expect(tops).toEqual([])
      await act(async () => vi.advanceTimersByTimeAsync(0))
      // la conversation lue : en bas à l'ouverture, puis pour le champ donné par la caméra
      expect(tops).toEqual([500, 500])
      expect(document.activeElement).toBe(input())
      rerender(<AiChat apiKey="k" focusInput={1} />)
      expect(tops).toHaveLength(2)
      rerender(<AiChat apiKey="k" focusInput={2} />)
      expect(tops).toHaveLength(3)
      // le focus donné par la caméra ouvre aussi le clavier : en bas encore pendant son ouverture
      await act(async () => vi.advanceTimersByTimeAsync(Math.max(...KEYBOARD_MS)))
      const before = tops.length
      fireEvent.blur(input())
      fireEvent.focus(input())
      await act(async () => vi.advanceTimersByTimeAsync(Math.max(...KEYBOARD_MS)))
      expect(tops).toHaveLength(before + 1 + KEYBOARD_MS.length)
      // la fenêtre fermée pendant l'ouverture du clavier : plus rien à faire défiler
      fireEvent.focus(input())
      unmount()
      await act(async () => vi.advanceTimersByTimeAsync(Math.max(...KEYBOARD_MS)))
      expect(tops).toHaveLength(before + 1 + KEYBOARD_MS.length)
    } finally {
      vi.useRealTimers()
    }
  })

  it('la croix ferme la fenêtre ; sans onClose, pas de croix', async () => {
    const onClose = vi.fn()
    const { rerender } = render(<AiChat apiKey="k" onClose={onClose} />)
    await screen.findByText(EMPTY_TEXT)
    fireEvent.click(screen.getByRole('button', { name: CLOSE_LABEL }))
    expect(onClose).toHaveBeenCalledTimes(1)
    rerender(<AiChat apiKey="k" />)
    expect(screen.queryByRole('button', { name: CLOSE_LABEL })).toBeNull()
  })

  it('stockage refusé : le brouillon reste en mémoire', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('privé')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('privé')
    })
    render(<AiChat apiKey="k" />)
    await screen.findByText(EMPTY_TEXT)
    expect(input()).toHaveValue('')
    fireEvent.change(input(), { target: { value: 'q' } })
    expect(input()).toHaveValue('q')
  })
})
