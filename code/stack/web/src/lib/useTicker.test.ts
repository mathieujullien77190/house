import { act, renderHook } from '@testing-library/react'
import { useTicker } from './useTicker'

describe('useTicker', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())
  it('monte à chaque période tant qu’il est actif', () => {
    const { result } = renderHook(() => useTicker(2000, true))
    expect(result.current).toBe(0)
    act(() => vi.advanceTimersByTime(4000))
    expect(result.current).toBe(2)
  })
  it('éteint : 0, rien ne tourne', () => {
    const { result } = renderHook(() => useTicker(2000, false))
    act(() => vi.advanceTimersByTime(6000))
    expect(result.current).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })
  it('rend 0 dès qu’il s’éteint et arrête sa minuterie', () => {
    const { result, rerender, unmount } = renderHook(({ on }) => useTicker(1000, on), { initialProps: { on: true } })
    act(() => vi.advanceTimersByTime(3000))
    expect(result.current).toBe(3)
    rerender({ on: false })
    expect(result.current).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
    unmount()
  })
})
