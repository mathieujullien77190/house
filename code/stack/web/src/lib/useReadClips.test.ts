import { act, renderHook } from '@testing-library/react'
import type { EventRow } from '@/types'
import { useReadClips } from './useReadClips'

const setClipRead = vi.fn()
vi.mock('@/lib/api', () => ({ setClipRead: (...args: unknown[]) => setClipRead(...args) }))

const row = (id: string, read: boolean): EventRow => ({ id, read }) as EventRow

beforeEach(() => {
  setClipRead.mockReset()
  setClipRead.mockResolvedValue(undefined)
})

describe('useReadClips', () => {
  it('un clip lu ailleurs (read de l’API) est lu ici, sans rien renvoyer', () => {
    const { result } = renderHook(() => useReadClips('k', [row('a', true), row('b', false)]))
    expect(result.current.isRead('a')).toBe(true)
    expect(result.current.isRead('b')).toBe(false)
    act(() => result.current.markRead('a'))
    expect(setClipRead).not.toHaveBeenCalled()
  })
  it('ouvrir un clip le marque lu tout de suite et le dit à l’API une seule fois', () => {
    const { result } = renderHook(() => useReadClips('k', [row('b', false)]))
    act(() => result.current.markRead('b'))
    act(() => result.current.markRead('b'))
    expect(result.current.isRead('b')).toBe(true)
    expect(setClipRead).toHaveBeenCalledTimes(1)
    expect(setClipRead).toHaveBeenCalledWith('k', 'b', true)
  })
  it('un envoi raté ne casse rien', async () => {
    setClipRead.mockRejectedValue(new Error('hors ligne'))
    const { result } = renderHook(() => useReadClips('k', []))
    await act(async () => result.current.markRead('c'))
    expect(result.current.isRead('c')).toBe(true)
  })
})
