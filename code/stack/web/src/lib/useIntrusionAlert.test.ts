import { act, renderHook } from '@testing-library/react'
import { flush } from '@/test/fetch'
import { useIntrusionAlert } from './useIntrusionAlert'

vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  fetchIntrusionAlert: vi.fn(),
}))
vi.mock('./usePageVisible', () => ({ usePageVisible: vi.fn(() => true) }))
const api = await import('./api')
const { usePageVisible } = await import('./usePageVisible')

const tick = async (ms: number) => {
  await act(async () => {
    vi.advanceTimersByTime(ms)
    await flush()
  })
}

const flagged = () => document.documentElement.hasAttribute('data-intrusion')

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(usePageVisible).mockReturnValue(true)
  vi.mocked(api.fetchIntrusionAlert).mockReset()
})
afterEach(() => {
  vi.useRealTimers()
  document.documentElement.removeAttribute('data-intrusion')
})

describe('useIntrusionAlert', () => {
  it('pose l’attribut quand une intrusion n’est pas remise à zéro, le retire à la remise, relit toutes les 15 s', async () => {
    vi.mocked(api.fetchIntrusionAlert).mockResolvedValue({ since: 1_700_000_000 })
    renderHook(() => useIntrusionAlert('k', true))
    await tick(0)
    expect(api.fetchIntrusionAlert).toHaveBeenCalledWith('k')
    expect(flagged()).toBe(true)
    vi.mocked(api.fetchIntrusionAlert).mockResolvedValue({ since: null })
    await tick(15000)
    expect(api.fetchIntrusionAlert).toHaveBeenCalledTimes(2)
    expect(flagged()).toBe(false)
  })

  it('une erreur de lecture ne change rien', async () => {
    vi.mocked(api.fetchIntrusionAlert).mockRejectedValue(new Error('hors ligne'))
    renderHook(() => useIntrusionAlert('k', true))
    await tick(0)
    expect(flagged()).toBe(false)
  })

  it('page invisible ou désactivé : aucune lecture', async () => {
    vi.mocked(usePageVisible).mockReturnValue(false)
    renderHook(() => useIntrusionAlert('k', true))
    renderHook(() => useIntrusionAlert('k', false))
    await tick(30000)
    expect(api.fetchIntrusionAlert).not.toHaveBeenCalled()
  })

  it('au démontage : plus de lecture, l’attribut est retiré ; une réponse tardive ne le repose pas', async () => {
    let answer: (value: { since: number | null }) => void = () => undefined
    vi.mocked(api.fetchIntrusionAlert).mockImplementation(() => new Promise((resolve) => (answer = resolve)))
    const { unmount } = renderHook(() => useIntrusionAlert('k', true))
    document.documentElement.setAttribute('data-intrusion', '')
    unmount()
    expect(flagged()).toBe(false)
    answer({ since: 5 })
    await tick(0)
    expect(flagged()).toBe(false)
    await tick(30000)
    expect(api.fetchIntrusionAlert).toHaveBeenCalledTimes(1)
  })
})
