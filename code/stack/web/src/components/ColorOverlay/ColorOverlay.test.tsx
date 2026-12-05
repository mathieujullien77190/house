import { act, render, screen } from '@testing-library/react'
import { flush } from '@/test/fetch'
import ColorOverlay from './ColorOverlay'

vi.mock('@/lib/api', () => ({ fetchSnapshot: vi.fn() }))
const api = await import('@/lib/api')

describe('ColorOverlay', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:jour')
    URL.revokeObjectURL = vi.fn()
  })
  it('pose l’image de jour par-dessus le direct, puis libère son adresse', async () => {
    vi.mocked(api.fetchSnapshot).mockResolvedValue({ blob: new Blob(['x']), takenAt: 1, code: '' })
    const { container, unmount } = render(<ColorOverlay apiKey="k" camera="potager" />)
    expect(container.querySelector('img')).toBeNull()
    await act(flush)
    expect(vi.mocked(api.fetchSnapshot).mock.calls[0].slice(0, 2)).toEqual(['k', 'potager'])
    expect(container.querySelector('img')?.getAttribute('src')).toBe('blob:jour')
    unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:jour')
  })
  it('sans image de jour, rien ne s’affiche ; démonté avant la réponse, rien n’est posé', async () => {
    vi.mocked(api.fetchSnapshot).mockRejectedValue(new Error('x'))
    const { container } = render(<ColorOverlay apiKey="k" camera="potager" />)
    await act(flush)
    expect(container.querySelector('img')).toBeNull()
    let done: (value: { blob: Blob; takenAt: number | null; code: string }) => void = () => undefined
    vi.mocked(api.fetchSnapshot).mockReturnValue(new Promise((resolve) => (done = resolve)))
    const late = render(<ColorOverlay apiKey="k" camera="autre" />)
    late.unmount()
    await act(async () => {
      done({ blob: new Blob(['x']), takenAt: 1, code: '' })
      await flush()
    })
    expect(URL.createObjectURL).not.toHaveBeenCalled()
    expect(screen.queryByRole('img')).toBeNull()
  })
})
