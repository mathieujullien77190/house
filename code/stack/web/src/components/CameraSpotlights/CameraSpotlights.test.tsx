import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { flush } from '@/test/fetch'
import type { Spotlight } from '@/types'
import CameraSpotlights from '@/components/CameraSpotlights'
import { POLL_MS, TITLE } from './constants'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  fetchSpotlights: vi.fn(),
  setSpotlight: vi.fn(),
}))
const api = await import('@/lib/api')

const settle = async (ms = 0) => {
  await act(async () => {
    vi.advanceTimersByTime(ms)
    await flush()
  })
}

const LIST: Spotlight[] = [
  { camera: 'pommier', on: false },
  { camera: 'potager', on: null },
]
const choice = (row: string, name: 'Oui' | 'Non') => within(screen.getByRole('tablist', { name: row })).getByRole('tab', { name })

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()
  vi.mocked(api.fetchSpotlights).mockResolvedValue(LIST)
})
afterEach(() => vi.useRealTimers())

describe('CameraSpotlights', () => {
  it('rien sans caméra à projecteur', async () => {
    vi.mocked(api.fetchSpotlights).mockResolvedValue([])
    const { container } = render(<CameraSpotlights apiKey="k" />)
    await settle()
    expect(container).toBeEmptyDOMElement()
  })

  it('un interrupteur par caméra ; une caméra muette est dite injoignable et grisée ; relus toutes les 10 s', async () => {
    render(<CameraSpotlights apiKey="k" />)
    await settle()
    expect(screen.getByText(TITLE)).toBeInTheDocument()
    expect(choice('Caméra pommier', 'Non')).toHaveAttribute('aria-selected', 'true')
    expect(choice('Caméra potager (injoignable)', 'Oui')).toBeDisabled()
    await settle(POLL_MS)
    expect(api.fetchSpotlights).toHaveBeenCalledTimes(2)
  })

  it('l’interrupteur bouge tout de suite, grisé le temps de la commande, puis suit la réponse', async () => {
    let answer: (state: Spotlight) => void = () => undefined
    vi.mocked(api.setSpotlight).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    render(<CameraSpotlights apiKey="k" />)
    await settle()
    fireEvent.click(choice('Caméra pommier', 'Oui'))
    expect(api.setSpotlight).toHaveBeenCalledWith('k', 'pommier', true)
    expect(choice('Caméra pommier', 'Oui')).toHaveAttribute('aria-selected', 'true')
    expect(choice('Caméra pommier', 'Oui')).toBeDisabled()
    await act(async () => {
      answer({ camera: 'pommier', on: true })
      await flush()
    })
    expect(choice('Caméra pommier', 'Oui')).toBeEnabled()
    expect(choice('Caméra pommier', 'Oui')).toHaveAttribute('aria-selected', 'true')
  })

  it('une commande qui échoue : la caméra est dite injoignable jusqu’à la prochaine lecture', async () => {
    vi.mocked(api.setSpotlight).mockRejectedValue(new Error('502'))
    render(<CameraSpotlights apiKey="k" />)
    await settle()
    fireEvent.click(choice('Caméra pommier', 'Oui'))
    await settle()
    expect(choice('Caméra pommier (injoignable)', 'Oui')).toBeDisabled()
    await settle(POLL_MS)
    expect(choice('Caméra pommier', 'Non')).toHaveAttribute('aria-selected', 'true')
  })
})
