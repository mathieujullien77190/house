import { act, renderHook } from '@testing-library/react'
import { flush } from '@/test/fetch'
import { usePlug, usePlugControl } from './usePlug'

vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  fetchPlug: vi.fn(),
  setPlug: vi.fn(),
}))
const api = await import('./api')

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

const tick = async (ms: number) => {
  await act(async () => {
    vi.advanceTimersByTime(ms)
    await flush()
  })
}

describe('usePlug', () => {
  const state = { alias: 'p', on: true } as never
  it('ne lit rien tant qu’inactif', async () => {
    renderHook(() => usePlug('k', false))
    await tick(10_000)
    expect(api.fetchPlug).not.toHaveBeenCalled()
  })
  it('lit, relit, repasse à null en cas d’échec, et s’arrête au démontage', async () => {
    vi.mocked(api.fetchPlug).mockResolvedValue(state)
    const { result, unmount } = renderHook(() => usePlug('k', true))
    await tick(0)
    expect(result.current).toBe(state)
    vi.mocked(api.fetchPlug).mockRejectedValue(new Error('x'))
    await tick(5000)
    expect(result.current).toBeNull()
    unmount()
    const calls = vi.mocked(api.fetchPlug).mock.calls.length
    await tick(10_000)
    expect(vi.mocked(api.fetchPlug).mock.calls.length).toBe(calls)
  })
  it('après le démontage, plus de lecture ; la réponse en route reste pour le suivant', async () => {
    let ok: (s: never) => void = () => undefined
    vi.mocked(api.fetchPlug).mockReturnValueOnce(new Promise((resolve) => (ok = resolve)))
    const { result, unmount } = renderHook(() => usePlug('k', true))
    unmount()
    await act(async () => {
      ok(state)
      await flush()
    })
    expect(result.current).toBeNull()
    expect(api.fetchPlug).toHaveBeenCalledTimes(1)
    expect(renderHook(() => usePlug('k', true)).result.current).toBe(state)
  })
})

describe('usePlugControl', () => {
  const off = { alias: 'p', on: false } as never
  const on = { alias: 'p', on: true } as never

  it('allume pour la durée réglée, éteint sans durée ; la réponse remplace l’état partagé', async () => {
    localStorage.setItem('house-plug-minutes', '12')
    vi.mocked(api.fetchPlug).mockResolvedValue(off)
    vi.mocked(api.setPlug).mockResolvedValueOnce(on).mockResolvedValueOnce(off)
    const { result } = renderHook(() => usePlugControl('k', true))
    const other = renderHook(() => usePlug('k', true))
    await tick(0)
    act(() => result.current.toggle())
    await tick(0)
    expect(api.setPlug).toHaveBeenCalledWith('k', true, 12)
    expect(result.current.plug).toBe(on)
    expect(other.result.current).toBe(on)
    act(() => result.current.toggle())
    await tick(0)
    expect(api.setPlug).toHaveBeenLastCalledWith('k', false, undefined)
    expect(result.current.plug).toBe(off)
  })

  it('sans prise lue, le clic ne fait rien ; un ordre refusé ne change rien', async () => {
    vi.mocked(api.fetchPlug).mockReturnValueOnce(new Promise(() => undefined))
    const { result } = renderHook(() => usePlugControl('k', true))
    act(() => result.current.toggle())
    expect(api.setPlug).not.toHaveBeenCalled()

    vi.mocked(api.fetchPlug).mockResolvedValue(off)
    vi.mocked(api.setPlug).mockRejectedValueOnce(new Error('x'))
    const second = renderHook(() => usePlugControl('k2', true))
    await tick(0)
    act(() => second.result.current.toggle())
    await tick(0)
    expect(api.setPlug).toHaveBeenCalledTimes(1)
    expect(second.result.current.plug).toBe(off)
  })
})
