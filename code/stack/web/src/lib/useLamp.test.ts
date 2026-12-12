import { act, renderHook } from '@testing-library/react'
import { flush } from '@/test/fetch'
import { useLamp, useLampControl } from './useLamp'

vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  fetchLights: vi.fn(),
  setHue: vi.fn(),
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

describe('useLamp', () => {
  const rooms = [{ id: 'r', name: 'R', on: true, bri: 1, lights: [{ id: '26', name: 'P', on: true, bri: 10, reachable: true }] }]
  it('inactif ou sans identifiant : null', async () => {
    const { result } = renderHook(() => useLamp('k', undefined, true))
    renderHook(() => useLamp('k', '26', false))
    await tick(5000)
    expect(result.current).toBeNull()
    expect(api.fetchLights).not.toHaveBeenCalled()
  })
  it('trouve la lampe, null si absente, garde l’état si échec', async () => {
    vi.mocked(api.fetchLights).mockResolvedValue(rooms as never)
    const { result, rerender, unmount } = renderHook(({ id }) => useLamp('k', id, true), { initialProps: { id: '26' } })
    await tick(0)
    expect(result.current?.name).toBe('P')
    rerender({ id: '99' })
    await tick(0)
    expect(result.current).toBeNull()
    vi.mocked(api.fetchLights).mockRejectedValue(new Error('x'))
    await tick(5000)
    expect(result.current).toBeNull()
    unmount()
  })
  it('après le démontage, plus de lecture ; la réponse en route reste pour le suivant', async () => {
    let ok: (r: never) => void = () => undefined
    vi.mocked(api.fetchLights).mockReturnValueOnce(new Promise((resolve) => (ok = resolve)))
    const { result, unmount } = renderHook(() => useLamp('k', '26', true))
    unmount()
    await act(async () => {
      ok(rooms as never)
      await flush()
    })
    expect(result.current).toBeNull()
    await tick(10_000)
    expect(api.fetchLights).toHaveBeenCalledTimes(1)
    expect(renderHook(() => useLamp('k', '26', true)).result.current?.name).toBe('P')
  })
})

describe('useLampControl', () => {
  const rooms = [
    {
      id: 'r',
      name: 'R',
      on: true,
      bri: 1,
      lights: [
        { id: '26', name: 'P', on: true, bri: 10, reachable: true },
        { id: '27', name: 'Q', on: false, bri: 10, reachable: false },
        { id: '28', name: 'R', on: false, bri: 10, reachable: true },
      ],
    },
  ]
  const switched = [{ ...rooms[0], lights: [{ ...rooms[0].lights[0], on: false }, rooms[0].lights[1]] }]

  it('allume ou éteint la lampe ; l’état rendu par le pont remplace la lecture partagée', async () => {
    vi.mocked(api.fetchLights).mockResolvedValue(rooms as never)
    vi.mocked(api.setHue).mockResolvedValueOnce(switched as never)
    const { result } = renderHook(() => useLampControl('k', '26', true))
    await tick(0)
    act(() => result.current.toggle())
    await tick(0)
    expect(api.setHue).toHaveBeenCalledWith('k', 'lights', '26', { on: false })
    expect(result.current.lamp?.on).toBe(false)
  })

  it('une lampe éteinte s’allume à fond, en blanc « Lumineux »', async () => {
    vi.mocked(api.fetchLights).mockResolvedValue(rooms as never)
    vi.mocked(api.setHue).mockResolvedValueOnce(rooms as never)
    const { result } = renderHook(() => useLampControl('k', '28', true))
    await tick(0)
    act(() => result.current.toggle())
    await tick(0)
    expect(api.setHue).toHaveBeenCalledWith('k', 'lights', '28', { on: true, bri: 254, ct: 367 })
  })

  it('sans lampe lue ou injoignable, rien ne part ; un refus du pont ne change rien', async () => {
    vi.mocked(api.fetchLights).mockResolvedValue(rooms as never)
    vi.mocked(api.setHue).mockRejectedValueOnce(new Error('x'))
    const none = renderHook(() => useLampControl('k', undefined, true))
    const unreachable = renderHook(() => useLampControl('k', '27', true))
    const lamp = renderHook(() => useLampControl('k', '26', true))
    await tick(0)
    act(() => none.result.current.toggle())
    act(() => unreachable.result.current.toggle())
    expect(api.setHue).not.toHaveBeenCalled()
    act(() => lamp.result.current.toggle())
    await tick(0)
    expect(api.setHue).toHaveBeenCalledTimes(1)
    expect(lamp.result.current.lamp?.on).toBe(true)
  })
})

describe('useLampControl : l’intensité', () => {
  const rooms = [
    {
      id: 'r',
      name: 'R',
      on: false,
      bri: 1,
      lights: [
        { id: '26', name: 'P', on: false, bri: 10, reachable: true },
        { id: '27', name: 'Q', on: false, bri: 10, reachable: false },
      ],
    },
  ]
  const lit = [{ ...rooms[0], lights: [{ ...rooms[0].lights[0], on: true, bri: 200 }, rooms[0].lights[1]] }]

  it('allume la lampe à l’intensité voulue ; rien sans lampe joignable ; un refus ne change rien', async () => {
    vi.mocked(api.fetchLights).mockResolvedValue(rooms as never)
    vi.mocked(api.setHue).mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(lit as never)
    const none = renderHook(() => useLampControl('k2', undefined, true))
    const unreachable = renderHook(() => useLampControl('k2', '27', true))
    const lamp = renderHook(() => useLampControl('k2', '26', true))
    await tick(0)
    await act(() => none.result.current.setBrightness(200))
    await act(() => unreachable.result.current.setBrightness(200))
    expect(api.setHue).not.toHaveBeenCalled()
    await act(() => lamp.result.current.setBrightness(200))
    expect(lamp.result.current.lamp?.on).toBe(false)
    await act(() => lamp.result.current.setBrightness(200))
    expect(api.setHue).toHaveBeenLastCalledWith('k2', 'lights', '26', { on: true, bri: 200 })
    expect(lamp.result.current.lamp?.bri).toBe(200)
  })
})
