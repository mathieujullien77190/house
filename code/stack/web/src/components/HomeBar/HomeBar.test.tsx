import { act, fireEvent, render, screen } from '@testing-library/react'
import { flush } from '@/test/fetch'
import { usePageVisible } from '@/lib/usePageVisible'
import HomeBar from './HomeBar'
import { ERROR_TEXT, NO_LIGHT_TEXT, POLL_MS } from './constants'

vi.mock('@/lib/usePageVisible', () => ({ usePageVisible: vi.fn(() => true) }))
vi.mock('@/lib/api', () => ({
  fetchAbsence: vi.fn(),
  fetchVacation: vi.fn(),
  setAbsence: vi.fn(),
  lightsOffAll: vi.fn(),
}))
const api = await import('@/lib/api')

const settle = async (ms = 0) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
    await flush()
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(usePageVisible).mockReturnValue(true)
  vi.mocked(api.fetchAbsence).mockResolvedValue({ away: false, since: null })
  vi.mocked(api.fetchVacation).mockResolvedValue({ enabled: false, since: null })
})
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('HomeBar : lecture', () => {
  it('« présent » puis « absent » puis « vacances » ; relue toutes les 30 s', async () => {
    render(<HomeBar apiKey="k" />)
    await settle()
    expect(screen.getByRole('status')).toHaveTextContent('État : présent')
    expect(screen.getByRole('button', { name: 'Je pars' })).toBeInTheDocument()
    vi.mocked(api.fetchAbsence).mockResolvedValue({ away: true, since: 1 })
    await settle(POLL_MS)
    expect(screen.getByRole('status')).toHaveTextContent('État : absent')
    expect(screen.getByRole('button', { name: 'Je reviens' })).toBeInTheDocument()
    vi.mocked(api.fetchVacation).mockResolvedValue({ enabled: true, since: 1 })
    await settle(POLL_MS)
    expect(screen.getByRole('status')).toHaveTextContent('État : vacances')
  })

  it('sans lecture : seul le bouton des lumières, pas d’état ; vacances seules : l’état sans bouton d’absence', async () => {
    vi.mocked(api.fetchAbsence).mockRejectedValue(new Error('muet'))
    vi.mocked(api.fetchVacation).mockRejectedValue(new Error('muet'))
    const view = render(<HomeBar apiKey="k" />)
    await settle()
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByRole('button', { name: /Je / })).toBeNull()
    expect(screen.getByRole('button', { name: 'Éteindre toutes les lumières' })).toBeInTheDocument()
    view.unmount()
    vi.mocked(api.fetchVacation).mockResolvedValue({ enabled: false, since: null })
    render(<HomeBar apiKey="k" />)
    await settle()
    expect(screen.getByRole('status')).toHaveTextContent('État : présent')
    expect(screen.queryByRole('button', { name: /Je / })).toBeNull()
  })

  it('page cachée ou Home cachée : rien n’est lu ; une réponse après démontage est ignorée', async () => {
    vi.mocked(usePageVisible).mockReturnValue(false)
    const hidden = render(<HomeBar apiKey="k" />)
    await settle(POLL_MS)
    expect(api.fetchAbsence).not.toHaveBeenCalled()
    hidden.unmount()
    vi.mocked(usePageVisible).mockReturnValue(true)
    render(<HomeBar apiKey="k" active={false} />).unmount()
    expect(api.fetchAbsence).not.toHaveBeenCalled()
    render(<HomeBar apiKey="k" />).unmount()
    await settle()
    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('HomeBar : ordres', () => {
  it('éteindre toutes les lumières : le résultat, grisé pendant l’envoi, « aucune » quand rien n’était allumé', async () => {
    let done: (value: { off: number; failed: number }) => void = () => undefined
    vi.mocked(api.lightsOffAll).mockReturnValueOnce(new Promise((resolve) => (done = resolve)))
    render(<HomeBar apiKey="k" />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Éteindre toutes les lumières' }))
    expect(screen.getByRole('button', { name: 'Éteindre toutes les lumières' })).toBeDisabled()
    await act(async () => {
      done({ off: 3, failed: 1 })
      await flush()
    })
    expect(screen.getByText('3 lumières éteintes, 1 sans réponse.')).toBeInTheDocument()
    vi.mocked(api.lightsOffAll).mockResolvedValueOnce({ off: 1, failed: 0 })
    fireEvent.click(screen.getByRole('button', { name: 'Éteindre toutes les lumières' }))
    await settle()
    expect(screen.getByText('1 lumière éteinte.')).toBeInTheDocument()
    vi.mocked(api.lightsOffAll).mockResolvedValueOnce({ off: 0, failed: 0 })
    fireEvent.click(screen.getByRole('button', { name: 'Éteindre toutes les lumières' }))
    await settle()
    expect(screen.getByText(NO_LIGHT_TEXT)).toBeInTheDocument()
  })

  it('un refus de l’API : un message', async () => {
    vi.mocked(api.lightsOffAll).mockRejectedValue(new Error('refus'))
    render(<HomeBar apiKey="k" />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Éteindre toutes les lumières' }))
    await settle()
    expect(screen.getByText(ERROR_TEXT)).toBeInTheDocument()
  })

  it('Je pars puis Je reviens : l’ordre inverse de l’état lu, l’état change', async () => {
    vi.mocked(api.setAbsence).mockResolvedValueOnce({ away: true, since: 5 }).mockResolvedValueOnce({ away: false, since: null })
    render(<HomeBar apiKey="k" />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Je pars' }))
    await settle()
    expect(api.setAbsence).toHaveBeenLastCalledWith('k', true)
    expect(screen.getByRole('status')).toHaveTextContent('État : absent')
    fireEvent.click(screen.getByRole('button', { name: 'Je reviens' }))
    await settle()
    expect(api.setAbsence).toHaveBeenLastCalledWith('k', false)
    expect(screen.getByRole('status')).toHaveTextContent('État : présent')
  })
})
