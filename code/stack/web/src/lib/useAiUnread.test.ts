import { act, renderHook } from '@testing-library/react'
import { flush } from '@/test/fetch'
import type { AiState, Recap } from '@/types'
import { AI_SEEN_KEY, unreadOf, useAiUnread } from './useAiUnread'

vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  fetchAi: vi.fn(),
}))
vi.mock('./usePageVisible', () => ({ usePageVisible: vi.fn(() => true) }))
const api = await import('./api')
const { usePageVisible } = await import('./usePageVisible')

const NOW = 1_800_000_000

const state = (messages: [AiState['messages'][number]['role'], number][], recaps: number[] = []): AiState => ({
  messages: messages.map(([role, at], index) => ({ id: `m${index}`, role, text: '', at })),
  recaps: recaps.map((at, index) => ({ id: `r${index}`, at }) as Recap),
  progress: null,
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
      [5, 25],
    )
    expect(unreadOf(read, 10)).toBe(2)
    // une ancienne API, sans récaps
    expect(unreadOf({ ...read, recaps: undefined } as unknown as AiState, 10)).toBe(1)
  })
})

describe('useAiUnread', () => {
  it('lit la conversation tout de suite puis toutes les 30 s ; compte depuis le « vu » de l’appareil', async () => {
    localStorage.setItem(AI_SEEN_KEY, String(NOW - 100))
    vi.mocked(api.fetchAi).mockResolvedValue(state([['assistant', NOW - 50]]))
    const { result, unmount } = renderHook(() => useAiUnread('k', true, false))
    await tick(0)
    expect(api.fetchAi).toHaveBeenCalledWith('k')
    expect(result.current).toBe(1)
    vi.mocked(api.fetchAi).mockResolvedValue(state([['assistant', NOW - 50], ['assistant', NOW - 10]]))
    await tick(30_000)
    expect(result.current).toBe(2)
    // une lecture ratée garde le compte
    vi.mocked(api.fetchAi).mockRejectedValue(new Error('x'))
    await tick(30_000)
    expect(result.current).toBe(2)
    unmount()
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

  it('fenêtre ouverte : tout est vu, toutes les 5 s et à la fermeture', async () => {
    vi.mocked(api.fetchAi).mockResolvedValue(state([['assistant', NOW - 50]]))
    const { result, rerender } = renderHook(({ active }) => useAiUnread('k', true, active), { initialProps: { active: true } })
    await tick(0)
    expect(result.current).toBe(0)
    expect(localStorage.getItem(AI_SEEN_KEY)).toBe(String(NOW))
    await tick(5000)
    expect(localStorage.getItem(AI_SEEN_KEY)).toBe(String(NOW + 5))
    await tick(2000)
    rerender({ active: false })
    expect(localStorage.getItem(AI_SEEN_KEY)).toBe(String(NOW + 7))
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

  it('« vu » illisible ou stockage refusé : tout compte depuis 1970, en mémoire', async () => {
    localStorage.setItem(AI_SEEN_KEY, 'pas un nombre')
    vi.mocked(api.fetchAi).mockResolvedValue(state([['assistant', 5]]))
    const first = renderHook(() => useAiUnread('k', true, false))
    await tick(0)
    expect(first.result.current).toBe(1)
    first.unmount()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('privé')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('privé')
    })
    const { result, rerender } = renderHook(({ active }) => useAiUnread('k', true, active), { initialProps: { active: false } })
    await tick(0)
    expect(result.current).toBe(1)
    rerender({ active: true })
    rerender({ active: false })
    expect(result.current).toBe(0)
  })
})
