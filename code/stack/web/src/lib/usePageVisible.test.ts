import { act, renderHook } from '@testing-library/react'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { usePageVisible } from './usePageVisible'

afterEach(() => void Reflect.deleteProperty(document, 'hidden'))

const setHidden = (hidden: boolean) =>
  act(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
    document.dispatchEvent(new Event('visibilitychange'))
  })

describe('usePageVisible', () => {
  it('suit document.hidden à chaque visibilitychange', () => {
    const { result, unmount } = renderHook(() => usePageVisible())
    expect(result.current).toBe(true)
    setHidden(true)
    expect(result.current).toBe(false)
    setHidden(false)
    expect(result.current).toBe(true)
    unmount()
  })

  it('rendu côté serveur : visible', () => {
    const Probe = () => (usePageVisible() ? 'visible' : 'cachée')
    expect(renderToString(createElement(Probe))).toBe('visible')
  })
})
