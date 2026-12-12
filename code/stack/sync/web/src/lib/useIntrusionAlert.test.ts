import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import { useIntrusionAlert } from './useIntrusionAlert'

vi.mock('@/lib/api', () => ({ fetchIntrusionAlert: vi.fn(), resetIntrusionAlert: vi.fn() }))
const m = vi.mocked(api)

const flush = async () => {
  await act(async () => {
    await Promise.resolve()
  })
}
const flagged = () => document.documentElement.hasAttribute('data-intrusion')

beforeEach(() => {
  vi.useFakeTimers()
  vi.resetAllMocks()
})
afterEach(() => {
  vi.useRealTimers()
  document.documentElement.removeAttribute('data-intrusion')
})

describe('useIntrusionAlert', () => {
  it('lit tout de suite puis toutes les 15 s, pose et retire l’attribut', async () => {
    m.fetchIntrusionAlert.mockResolvedValue({ since: 1_700_000_000 })
    const { result } = renderHook(() => useIntrusionAlert(true))
    await flush()
    expect(result.current.since).toBe(1_700_000_000)
    expect(flagged()).toBe(true)
    m.fetchIntrusionAlert.mockResolvedValue({ since: null })
    await act(async () => {
      vi.advanceTimersByTime(15_000)
      await Promise.resolve()
    })
    await flush()
    expect(m.fetchIntrusionAlert).toHaveBeenCalledTimes(2)
    expect(result.current.since).toBeNull()
    expect(flagged()).toBe(false)
  })

  it('une lecture qui échoue ne change rien ; désactivé : aucune lecture', async () => {
    m.fetchIntrusionAlert.mockRejectedValue(new Error('hors ligne'))
    const { result } = renderHook(() => useIntrusionAlert(true))
    await flush()
    expect(result.current.since).toBeNull()
    renderHook(() => useIntrusionAlert(false))
    expect(m.fetchIntrusionAlert).toHaveBeenCalledTimes(1)
  })

  it('la remise à zéro : le fond redevient normal ; un échec ne change rien', async () => {
    m.fetchIntrusionAlert.mockResolvedValue({ since: 5 })
    const { result } = renderHook(() => useIntrusionAlert(true))
    await flush()
    m.resetIntrusionAlert.mockRejectedValueOnce(new Error('refus'))
    act(() => result.current.reset())
    await flush()
    expect(result.current.since).toBe(5)
    m.resetIntrusionAlert.mockResolvedValueOnce({ since: null })
    act(() => result.current.reset())
    await flush()
    expect(result.current.since).toBeNull()
    expect(flagged()).toBe(false)
  })

  it('au démontage : plus de lecture, l’attribut est retiré, une réponse tardive est ignorée', async () => {
    let answer: (value: { since: number | null }) => void = () => undefined
    m.fetchIntrusionAlert.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
    const { result, unmount } = renderHook(() => useIntrusionAlert(true))
    unmount()
    answer({ since: 9 })
    await flush()
    expect(result.current.since).toBeNull()
    expect(flagged()).toBe(false)
    vi.advanceTimersByTime(30_000)
    expect(m.fetchIntrusionAlert).toHaveBeenCalledTimes(1)
  })
})
