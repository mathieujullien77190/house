import { act, renderHook } from '@testing-library/react'
import { flush } from '@/test/fetch'
import * as api from '@/lib/api'
import { useTv } from './useTv'

// Le reste de la télécommande (touches, association) passe par l'onglet : `components/TvPanel/TvPanel.test.tsx`.
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  fetchTv: vi.fn(),
}))

const setHidden = (hidden: boolean) =>
  act(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
    document.dispatchEvent(new Event('visibilitychange'))
  })

afterEach(() => void Reflect.deleteProperty(document, 'hidden'))

describe('useTv', () => {
  it('page cachée : pas de lecture ; elle reprend au retour', async () => {
    vi.mocked(api.fetchTv).mockReturnValue(new Promise(() => undefined))
    setHidden(true)
    const { unmount } = renderHook(() => useTv('k'))
    await act(flush)
    expect(api.fetchTv).not.toHaveBeenCalled()
    setHidden(false)
    expect(api.fetchTv).toHaveBeenCalledWith('k')
    unmount()
  })
})
