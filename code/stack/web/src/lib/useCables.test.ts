import { act, renderHook } from '@testing-library/react'
import type { Cable } from './api'
import { useCables } from './useCables'

const h = vi.hoisted(() => ({
  fetch: (() => Promise.resolve([])) as (key: string) => Promise<Cable[]>,
  put: (() => Promise.resolve()) as (key: string, cables: Cable[]) => Promise<void>,
}))
vi.mock('./api', () => ({ fetchCables: (key: string) => h.fetch(key), putCables: (key: string, cables: Cable[]) => h.put(key, cables) }))

const CABLE: Cable = { id: 'c1', points: [[0, 0, 0], [0, 0.5, 0]] }

describe('useCables', () => {
  it('lit les câbles à l’ouverture', async () => {
    h.fetch = vi.fn(() => Promise.resolve([CABLE]))
    const { result } = renderHook(() => useCables('k'))
    expect(result.current.cables).toEqual([])
    await act(async () => {
      await Promise.resolve()
    })
    expect(h.fetch).toHaveBeenCalledWith('k')
    expect(result.current.cables).toEqual([CABLE])
  })
  it('une lecture ratée laisse la liste vide ; démonté avant la réponse, rien n’est écrit', async () => {
    h.fetch = vi.fn(() => Promise.reject(new Error('non')))
    const failed = renderHook(() => useCables('k'))
    await act(async () => {
      await Promise.resolve()
    })
    expect(failed.result.current.cables).toEqual([])
    let answer: (list: Cable[]) => void = () => undefined
    h.fetch = vi.fn(() => new Promise<Cable[]>((resolve) => (answer = resolve)))
    const pending = renderHook(() => useCables('k'))
    pending.unmount()
    await act(async () => {
      answer([CABLE])
    })
    expect(pending.result.current.cables).toEqual([])
  })
  it('enregistrer montre les câbles tout de suite et les envoie à l’API ; un refus ne change rien à l’écran', async () => {
    h.fetch = vi.fn(() => Promise.resolve([]))
    h.put = vi.fn(() => Promise.reject(new Error('refusé')))
    const { result } = renderHook(() => useCables('k'))
    await act(async () => {
      await Promise.resolve()
    })
    await act(async () => {
      result.current.save([CABLE])
      await Promise.resolve()
    })
    expect(h.put).toHaveBeenCalledWith('k', [CABLE])
    expect(result.current.cables).toEqual([CABLE])
  })
})
