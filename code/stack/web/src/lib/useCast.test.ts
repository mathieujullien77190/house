import { act, renderHook } from '@testing-library/react'
import { flush } from '@/test/fetch'
import { useCast } from './useCast'

const demo = vi.hoisted(() => ({ on: false }))
vi.mock('@/demo/env', () => ({ isDemo: () => demo.on }))
vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  fetchCast: vi.fn(),
  startCast: vi.fn(),
  stopCast: vi.fn(),
}))
const api = await import('./api')

const tick = async (ms = 0) => {
  await act(async () => {
    vi.advanceTimersByTime(ms)
    await flush()
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()
  demo.on = false
  vi.mocked(api.fetchCast).mockResolvedValue({ camera: null })
  vi.mocked(api.startCast).mockImplementation(async (_key, camera) => ({ camera }))
  vi.mocked(api.stopCast).mockResolvedValue({ camera: null })
})
afterEach(() => vi.useRealTimers())

describe('useCast', () => {
  it('lance puis arrête, et suit la réponse ; un clic pendant la demande est ignoré', async () => {
    const { result } = renderHook(() => useCast('k', 'a'))
    expect(result.current.available).toBe(false)
    await tick()
    expect(result.current).toMatchObject({ available: true, casting: false, busy: false, failed: false })
    act(() => result.current.toggle())
    expect(result.current.busy).toBe(true)
    act(() => result.current.toggle())
    await tick()
    expect(api.startCast).toHaveBeenCalledExactlyOnceWith('k', 'a')
    expect(result.current).toMatchObject({ casting: true, busy: false })
    act(() => result.current.toggle())
    await tick()
    expect(api.stopCast).toHaveBeenCalledWith('k')
    expect(result.current.casting).toBe(false)
  })

  it('télé muette : l’échec est dit, effacé à l’essai suivant', async () => {
    vi.mocked(api.startCast).mockRejectedValueOnce(new Error('502'))
    const { result } = renderHook(() => useCast('k', 'a'))
    await tick()
    act(() => result.current.toggle())
    await tick()
    expect(result.current).toMatchObject({ failed: true, casting: false, busy: false })
    act(() => result.current.toggle())
    await tick()
    expect(result.current).toMatchObject({ failed: false, casting: true })
  })

  it('non configurée (503) : indisponible', async () => {
    vi.mocked(api.fetchCast).mockRejectedValue(new Error('503'))
    const { result } = renderHook(() => useCast('autre', 'a'))
    await tick()
    expect(result.current.available).toBe(false)
  })

  it('dans la démo : indisponible, aucune lecture', async () => {
    demo.on = true
    const { result } = renderHook(() => useCast('demo', 'a'))
    await tick(20_000)
    expect(result.current.available).toBe(false)
    expect(api.fetchCast).not.toHaveBeenCalled()
  })
})
