import { act, renderHook } from '@testing-library/react'
import { flush } from '@/test/fetch'
import type { AiState, Recap } from '@/types'
import { unreadOf, useAiUnread } from './useAiUnread'

vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  fetchAi: vi.fn(),
  markAiSeen: vi.fn(),
}))
vi.mock('./usePageVisible', () => ({ usePageVisible: vi.fn(() => true) }))
const api = await import('./api')
const { usePageVisible } = await import('./usePageVisible')

const NOW = 1_800_000_000

const state = (messages: [AiState['messages'][number]['role'], number][], seenAt?: number, recaps: number[] = []): AiState => ({
  messages: messages.map(([role, at], index) => ({ id: `m${index}`, role, text: '', at })),
  recaps: recaps.map((at, index) => ({ id: `r${index}`, at }) as Recap),
  progress: null,
  seenAt,
})

const tick = async (ms: number) => {
  await act(async () => {
    vi.advanceTimersByTime(ms)
    await flush()
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW * 1000)
  vi.mocked(usePageVisible).mockReturnValue(true)
  vi.mocked(api.markAiSeen).mockImplementation(async () => Math.floor(Date.now() / 1000))
})
afterEach(() => vi.useRealTimers())

describe('unreadOf', () => {
  it('les réponses, alertes et récaps arrivés après « vu » ; ni les questions ni les séparateurs', () => {
    expect(unreadOf(null, 0)).toBe(0)
    const read = state(
      [
        ['user', 20],
        ['assistant', 5],
        ['assistant', 20],
        ['reset', 30],
      ],
      undefined,
      [5, 25],
    )
    expect(unreadOf(read, 10)).toBe(2)
    // une ancienne API, sans récaps
    expect(unreadOf({ ...read, recaps: undefined } as unknown as AiState, 10)).toBe(1)
  })
})

describe('useAiUnread', () => {
  it('lit la conversation tout de suite puis toutes les 30 s ; compte depuis le « vu » de l’API, commun à tous les appareils', async () => {
    vi.mocked(api.fetchAi).mockResolvedValue(state([['assistant', NOW - 50]], NOW - 100))
    const { result, unmount } = renderHook(() => useAiUnread('k', true, false))
    await tick(0)
    expect(api.fetchAi).toHaveBeenCalledWith('k')
    expect(result.current).toBe(1)
    vi.mocked(api.fetchAi).mockResolvedValue(
      state(
        [
          ['assistant', NOW - 50],
          ['assistant', NOW - 10],
        ],
        NOW - 100,
      ),
    )
    await tick(30_000)
    expect(result.current).toBe(2)
    // vu sur un autre appareil : la relecture suivante remet le compte à zéro
    vi.mocked(api.fetchAi).mockResolvedValue(state([['assistant', NOW - 50]], NOW))
    await tick(30_000)
    expect(result.current).toBe(0)
    // une lecture ratée garde le compte
    vi.mocked(api.fetchAi).mockRejectedValue(new Error('x'))
    await tick(30_000)
    expect(result.current).toBe(0)
    unmount()
  })

  it('une API sans « vu » : tout compte', async () => {
    vi.mocked(api.fetchAi).mockResolvedValue(state([['assistant', 5]]))
    const { result } = renderHook(() => useAiUnread('k', true, false))
    await tick(0)
    expect(result.current).toBe(1)
  })

  it('inactive ou page cachée : rien n’est lu', async () => {
    const off = renderHook(() => useAiUnread('k', false, false))
    await tick(60_000)
    expect(off.result.current).toBe(0)
    off.unmount()
    vi.mocked(usePageVisible).mockReturnValue(false)
    renderHook(() => useAiUnread('k', true, false))
    await tick(60_000)
    expect(api.fetchAi).not.toHaveBeenCalled()
  })

  it('fenêtre ouverte : tout est vu, l’API est prévenue à l’ouverture, toutes les 5 s et à la fermeture', async () => {
    vi.mocked(api.fetchAi).mockResolvedValue(state([['assistant', NOW - 50]], 0))
    const { result, rerender } = renderHook(({ active }) => useAiUnread('k', true, active), { initialProps: { active: true } })
    await tick(0)
    expect(result.current).toBe(0)
    expect(api.markAiSeen).toHaveBeenCalledTimes(1)
    await tick(5000)
    expect(api.markAiSeen).toHaveBeenCalledTimes(2)
    await tick(2000)
    rerender({ active: false })
    expect(api.markAiSeen).toHaveBeenCalledTimes(3)
    await tick(0)
    // la réponse de l'API met le compteur à jour sans attendre la relecture
    expect(result.current).toBe(0)
  })

  it('« vu » refusé par l’API : rien ne casse, et une réponse avant toute lecture est ignorée', async () => {
    vi.mocked(api.markAiSeen).mockRejectedValue(new Error('x'))
    vi.mocked(api.fetchAi).mockResolvedValue(state([['assistant', NOW]], 0))
    const { result, rerender } = renderHook(({ active }) => useAiUnread('k', false, active), { initialProps: { active: true } })
    await tick(0)
    rerender({ active: false })
    await tick(0)
    expect(result.current).toBe(0)
  })

  it('une réponse arrivée après le démontage est ignorée', async () => {
    let answer: (next: AiState) => void = () => undefined
    vi.mocked(api.fetchAi).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { unmount } = renderHook(() => useAiUnread('k', true, false))
    unmount()
    await act(async () => {
      answer(state([['assistant', NOW]]))
      await flush()
    })
  })
})
