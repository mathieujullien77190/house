import { act, render, renderHook } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { flush } from '@/test/fetch'
import { createSharedPoll, PollActive, resetPolls, usePoll, usePollInterval, usePollState } from './sharedPoll'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(1_000_000)
})
afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'hidden')
})

const tick = async (ms = 0) => {
  await act(async () => {
    vi.advanceTimersByTime(ms)
    await flush()
  })
}

const setHidden = (hidden: boolean) =>
  act(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
    document.dispatchEvent(new Event('visibilitychange'))
  })

describe('createSharedPoll', () => {
  it('avant toute lecture : rien, sans erreur ; aucune demande, aucune lecture', async () => {
    const fetcher = vi.fn(() => Promise.resolve(1))
    const poll = createSharedPoll(fetcher)
    expect(poll.get('k')).toEqual({ data: undefined, error: null })
    await tick(60_000)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('une demande lit tout de suite puis à sa cadence ; plus de demande, plus de lecture', async () => {
    const fetcher = vi.fn((key: string) => Promise.resolve(`${key}-${fetcher.mock.calls.length}`))
    const poll = createSharedPoll(fetcher)
    const listener = vi.fn()
    poll.subscribe('k', listener)
    const stop = poll.want('k', 1000)
    await tick()
    expect(fetcher).toHaveBeenCalledWith('k')
    expect(poll.get('k')).toEqual({ data: 'k-1', error: null })
    expect(listener).toHaveBeenCalledTimes(1)
    await tick(1000)
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(poll.get('k').data).toBe('k-2')
    stop()
    await tick(5000)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('plusieurs demandes : une seule lecture, à la cadence la plus courte ; la plus courte partie, l’autre reprend', async () => {
    const fetcher = vi.fn(() => Promise.resolve(1))
    const poll = createSharedPoll(fetcher)
    const slow = poll.want('k', 10_000)
    const fast = poll.want('k', 1000)
    await tick()
    expect(fetcher).toHaveBeenCalledTimes(1)
    await tick(1000)
    expect(fetcher).toHaveBeenCalledTimes(2)
    fast()
    await tick(1000)
    expect(fetcher).toHaveBeenCalledTimes(2)
    await tick(8000)
    expect(fetcher).toHaveBeenCalledTimes(2)
    await tick(1000)
    expect(fetcher).toHaveBeenCalledTimes(3)
    slow()
  })

  it('une seule lecture à la fois : une demande pendant une lecture attend sa fin', async () => {
    let release: (value: number) => void = () => undefined
    const fetcher = vi.fn(() => new Promise<number>((resolve) => (release = resolve)))
    const poll = createSharedPoll(fetcher)
    poll.want('k', 1000)
    await tick(5000)
    poll.want('k', 500)
    expect(fetcher).toHaveBeenCalledTimes(1)
    // La lecture lente a duré plus d'une cadence : la suivante part dès sa fin.
    await act(async () => {
      release(1)
      await flush()
    })
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('une réponse identique ne prévient personne ; une erreur garde la donnée et prévient ; la réussite suivante efface l’erreur', async () => {
    const fetcher = vi
      .fn<() => Promise<{ a: number }>>()
      .mockResolvedValueOnce({ a: 1 })
      .mockResolvedValueOnce({ a: 1 })
      .mockRejectedValueOnce(new Error('x'))
      .mockRejectedValueOnce(new Error('y'))
      .mockResolvedValueOnce({ a: 1 })
    const poll = createSharedPoll(fetcher)
    const listener = vi.fn()
    poll.subscribe('k', listener)
    poll.want('k', 1000)
    await tick()
    const first = poll.get('k').data
    expect(listener).toHaveBeenCalledTimes(1)
    await tick(1000)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(poll.get('k').data).toBe(first)
    await tick(1000)
    expect(listener).toHaveBeenCalledTimes(2)
    expect(poll.get('k')).toEqual({ data: { a: 1 }, error: new Error('x') })
    expect(poll.get('k').data).toBe(first)
    await tick(1000)
    expect(listener).toHaveBeenCalledTimes(3)
    expect(poll.get('k').error).toEqual(new Error('y'))
    await tick(1000)
    expect(listener).toHaveBeenCalledTimes(4)
    expect(poll.get('k')).toEqual({ data: { a: 1 }, error: null })
    expect(poll.get('k').data).toBe(first)
  })

  it('un désabonné n’est plus prévenu ; chaque clé a sa lecture', async () => {
    const fetcher = vi.fn((key: string) => Promise.resolve(key))
    const poll = createSharedPoll(fetcher)
    const listener = vi.fn()
    const unsubscribe = poll.subscribe('a', listener)
    unsubscribe()
    poll.want('a', 1000)
    poll.want('b', 1000)
    await tick()
    expect(listener).not.toHaveBeenCalled()
    expect(poll.get('a').data).toBe('a')
    expect(poll.get('b').data).toBe('b')
  })

  it('set remplace l’état tout de suite, efface l’erreur, et une lecture partie avant (réussie ou non) est ignorée', async () => {
    let answer: (value: number) => void = () => undefined
    let fail: (error: Error) => void = () => undefined
    const fetcher = vi
      .fn<() => Promise<number>>()
      .mockRejectedValueOnce(new Error('x'))
      .mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
      .mockReturnValueOnce(new Promise((_resolve, reject) => (fail = reject)))
      .mockResolvedValue(9)
    const poll = createSharedPoll(fetcher)
    poll.want('k', 1000)
    await tick()
    expect(poll.get('k').error).toEqual(new Error('x'))
    await tick(1000)
    poll.set('k', (current) => (current ?? 0) + 5)
    expect(poll.get('k')).toEqual({ data: 5, error: null })
    await act(async () => {
      answer(1)
      await flush()
    })
    expect(poll.get('k').data).toBe(5)
    // La lecture suivante attend une cadence après le `set`.
    expect(fetcher).toHaveBeenCalledTimes(2)
    await tick(1000)
    expect(fetcher).toHaveBeenCalledTimes(3)
    poll.set('k', (current) => current)
    await act(async () => {
      fail(new Error('tard'))
      await flush()
    })
    expect(poll.get('k')).toEqual({ data: 5, error: null })
  })

  it('set sans demande ne lit rien', async () => {
    const fetcher = vi.fn(() => Promise.resolve(1))
    const poll = createSharedPoll(fetcher)
    poll.set('k', () => 3)
    await tick(10_000)
    expect(poll.get('k').data).toBe(3)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('resetPolls oublie les états et arrête les lectures prévues', async () => {
    const fetcher = vi.fn(() => Promise.resolve(1))
    const poll = createSharedPoll(fetcher)
    poll.want('k', 1000)
    await tick()
    resetPolls()
    expect(poll.get('k').data).toBeUndefined()
    await tick(5000)
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
})

describe('usePoll', () => {
  it('suit l’état partagé : deux composants, une lecture ; le démontage arrête la lecture', async () => {
    const fetcher = vi.fn(() => Promise.resolve('ok'))
    const poll = createSharedPoll(fetcher)
    const first = renderHook(() => usePoll(poll, 'k', 1000))
    const second = renderHook(() => usePoll(poll, 'k', 1000))
    expect(first.result.current.data).toBeUndefined()
    await tick()
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(first.result.current.data).toBe('ok')
    expect(second.result.current.data).toBe('ok')
    first.unmount()
    second.unmount()
    await tick(5000)
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('usePollState seul ne demande rien', async () => {
    const fetcher = vi.fn(() => Promise.resolve('ok'))
    const poll = createSharedPoll(fetcher)
    const { result } = renderHook(() => usePollState(poll, 'k'))
    await tick(5000)
    expect(fetcher).not.toHaveBeenCalled()
    act(() => poll.set('k', () => 'posé'))
    expect(result.current.data).toBe('posé')
  })

  it('pas de lecture si désactivé, page cachée ou sous un PollActive faux ; reprise au retour', async () => {
    const fetcher = vi.fn(() => Promise.resolve('ok'))
    const poll = createSharedPoll(fetcher)
    const disabled = renderHook(() => usePollInterval(poll, 'k', 1000, false))
    await tick(5000)
    expect(fetcher).not.toHaveBeenCalled()
    disabled.unmount()

    setHidden(true)
    const hidden = renderHook(() => usePollInterval(poll, 'k', 1000))
    await tick(5000)
    expect(fetcher).not.toHaveBeenCalled()
    setHidden(false)
    await tick()
    expect(fetcher).toHaveBeenCalledTimes(1)
    hidden.unmount()

    const Probe = () => {
      usePollInterval(poll, 'k', 1000)
      return null
    }
    const wrap = (active: boolean): ReactNode => createElement(PollActive.Provider, { value: active }, createElement(Probe))
    const view = render(wrap(false))
    await tick(5000)
    expect(fetcher).toHaveBeenCalledTimes(1)
    view.rerender(wrap(true))
    await tick()
    expect(fetcher).toHaveBeenCalledTimes(2)
    view.unmount()
  })
})
