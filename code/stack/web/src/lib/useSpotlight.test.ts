import { act, renderHook } from '@testing-library/react'
import { flush } from '@/test/fetch'
import type { Spotlight } from '@/types'
import { useSpotlight } from './useSpotlight'

vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  fetchSpotlights: vi.fn(),
  setSpotlight: vi.fn(),
}))
const api = await import('./api')

const LIST: Spotlight[] = [
  { camera: 'pommier', on: false },
  { camera: 'potager', on: null },
]

const tick = async (ms = 0) => {
  await act(async () => {
    vi.advanceTimersByTime(ms)
    await flush()
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()
  vi.mocked(api.fetchSpotlights).mockResolvedValue(LIST)
  vi.mocked(api.setSpotlight).mockImplementation(async (_key, camera, on) => ({ camera, on }))
})
afterEach(() => vi.useRealTimers())

describe('useSpotlight', () => {
  it('ne lit rien tant qu’inactif', async () => {
    const { result } = renderHook(() => useSpotlight('k', 'pommier', false))
    await tick(20_000)
    expect(result.current.spotlight).toBeNull()
    expect(api.fetchSpotlights).not.toHaveBeenCalled()
  })

  it('le projecteur de la caméra, relu toutes les 10 s ; null pour une caméra qui n’en a pas', async () => {
    const { result } = renderHook(() => useSpotlight('k', 'pommier', true))
    const other = renderHook(() => useSpotlight('k', 'portail', true))
    await tick()
    expect(result.current.spotlight).toEqual({ camera: 'pommier', on: false })
    expect(other.result.current.spotlight).toBeNull()
    await tick(10_000)
    expect(api.fetchSpotlights).toHaveBeenCalledTimes(2)
  })

  it('un clic l’allume puis suit la réponse, sans toucher aux autres', async () => {
    const { result } = renderHook(() => useSpotlight('k', 'pommier', true))
    const other = renderHook(() => useSpotlight('k', 'potager', true))
    await tick()
    act(() => result.current.toggle())
    await tick()
    expect(api.setSpotlight).toHaveBeenCalledWith('k', 'pommier', true)
    expect(result.current.spotlight).toEqual({ camera: 'pommier', on: true })
    expect(other.result.current.spotlight).toEqual({ camera: 'potager', on: null })
  })

  it('injoignable ou inconnu : un clic ne fait rien ; une commande ratée garde l’état', async () => {
    const mute = renderHook(() => useSpotlight('k', 'potager', true))
    const none = renderHook(() => useSpotlight('k', 'portail', true))
    await tick()
    act(() => mute.result.current.toggle())
    act(() => none.result.current.toggle())
    expect(api.setSpotlight).not.toHaveBeenCalled()
    vi.mocked(api.setSpotlight).mockRejectedValue(new Error('502'))
    const { result } = renderHook(() => useSpotlight('k', 'pommier', true))
    act(() => result.current.toggle())
    await tick()
    expect(result.current.spotlight).toEqual({ camera: 'pommier', on: false })
  })
})
