import { act, renderHook } from '@testing-library/react'
import type { AcUnit } from '@/types'
import * as api from '@/lib/api'
import { useAcUnits } from './useAcUnits'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  fetchAc: vi.fn(),
  setAc: vi.fn(),
}))

const unit = (patch: Partial<AcUnit> = {}): AcUnit =>
  ({
    id: 'salon',
    name: 'Salon',
    reachable: true,
    power: true,
    mode: 'heat',
    targetTemp: 21,
    roomTemp: 20,
    fan: 'auto',
    vane: 'auto',
    wideVane: null,
    ...patch,
  }) as AcUnit
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => vi.clearAllMocks())
afterEach(() => vi.useRealTimers())

describe('useAcUnits', () => {
  it('met le salon en premier, les autres gardent leur ordre', async () => {
    vi.mocked(api.fetchAc).mockResolvedValue([unit({ id: 'matou' }), unit({ id: 'invite' }), unit({ id: 'salon' })])
    const { result } = renderHook(() => useAcUnits('k'))
    await act(flush)
    expect(result.current.units?.map((u) => u.id)).toEqual(['salon', 'matou', 'invite'])
  })

  it('lit les unités ; avant la réponse : loading, ensuite rien à signaler', async () => {
    vi.mocked(api.fetchAc).mockResolvedValue([unit()])
    const { result } = renderHook(() => useAcUnits('k'))
    expect(result.current.units).toBeNull()
    expect(result.current.problem).toBe('loading')
    await act(flush)
    expect(result.current.units).toHaveLength(1)
    expect(result.current.problem).toBeNull()
  })

  it('un 503 dit « aucune unité configurée », une autre erreur « l’API ne répond pas » ; la dernière liste lue est gardée', async () => {
    vi.useFakeTimers()
    vi.mocked(api.fetchAc)
      .mockRejectedValueOnce(new api.ApiError(503, 'x'))
      .mockResolvedValueOnce([unit()])
      .mockRejectedValueOnce(new Error('x'))
    const { result } = renderHook(() => useAcUnits('k'))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(result.current.problem).toBe('none')
    expect(result.current.units).toBeNull()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })
    expect(result.current.units).toHaveLength(1)
    expect(result.current.problem).toBeNull()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })
    expect(result.current.problem).toBe('off')
    expect(result.current.units).toHaveLength(1)
  })

  it('après le démontage, plus de lecture ; la réponse en route reste dans la lecture partagée pour le suivant', async () => {
    let answer: (list: AcUnit[]) => void = () => undefined
    vi.mocked(api.fetchAc).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { unmount } = renderHook(() => useAcUnits('k'))
    unmount()
    answer([unit()])
    await act(flush)
    expect(api.fetchAc).toHaveBeenCalledTimes(1)
    const other = renderHook(() => useAcUnits('k'))
    expect(other.result.current.units).toHaveLength(1)
    expect(other.result.current.problem).toBeNull()
  })

  it('un ordre : l’unité est occupée, la réponse de l’API la remplace ; un échec le dit ; sans liste lue, la réponse est ignorée', async () => {
    vi.mocked(api.fetchAc).mockResolvedValue([unit(), unit({ id: 'autre', name: 'Autre' })])
    vi.mocked(api.setAc)
      .mockResolvedValueOnce(unit({ power: false }))
      .mockRejectedValueOnce(new Error('x'))
    const { result } = renderHook(() => useAcUnits('k'))
    await act(flush)
    act(() => result.current.change('salon', { on: false }))
    expect(result.current.busy).toBe('salon')
    await act(flush)
    expect(result.current.busy).toBeNull()
    expect(result.current.units?.[0].power).toBe(false)
    expect(result.current.units?.[1].power).toBe(true)
    act(() => result.current.change('salon', { on: true }))
    await act(flush)
    expect(result.current.failed).toBe('salon')

    // un ordre donné avant la première lecture : la réponse n'a pas de liste où se poser
    vi.mocked(api.fetchAc).mockReturnValue(new Promise(() => undefined))
    vi.mocked(api.setAc).mockResolvedValueOnce(unit())
    const early = renderHook(() => useAcUnits('autre-cle'))
    act(() => early.result.current.change('salon', { on: true }))
    await act(flush)
    expect(early.result.current.units).toBeNull()
    expect(early.result.current.failed).toBeNull()
  })
})
