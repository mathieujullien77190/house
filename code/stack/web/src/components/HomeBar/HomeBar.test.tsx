import { act, fireEvent, render, screen } from '@testing-library/react'
import { flush } from '@/test/fetch'
import { usePageVisible } from '@/lib/usePageVisible'
import HomeBar from './HomeBar'
import { eventsPoll } from '@/lib/polls'
import type { EventRow } from '@/types'
import { ERROR_TEXT, INTRUSION_RESULT_TEXT, NO_LIGHT_TEXT, POLL_MS } from './constants'

vi.mock('@/lib/usePageVisible', () => ({ usePageVisible: vi.fn(() => true) }))
vi.mock('@/lib/api', () => ({
  fetchAbsence: vi.fn(),
  fetchVacation: vi.fn(),
  fetchIntrusion: vi.fn(),
  setIntrusion: vi.fn(),
  setAbsence: vi.fn(),
  lightsOffAll: vi.fn(),
  fetchEvents: vi.fn(),
  fetchLive: vi.fn(),
  setClipRead: vi.fn(),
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
  vi.mocked(api.fetchIntrusion).mockResolvedValue({ active: false, since: null })
  vi.mocked(api.fetchEvents).mockResolvedValue([])
  vi.mocked(api.fetchLive).mockResolvedValue([])
  vi.mocked(api.setClipRead).mockResolvedValue(undefined)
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
    vi.mocked(api.fetchIntrusion).mockRejectedValue(new Error('muet'))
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

const clip = (id: string, camera: string): EventRow =>
  ({ id, camera, label: 'motion', started_at: 1, ended_at: 2, saved: false, clip: `/clips/${id}.mp4`, checked: true }) as EventRow

describe('HomeBar : warnings lus', () => {
  const READ = /^Warnings lus/

  it('pas de bouton sans warning', async () => {
    render(<HomeBar apiKey="k" />)
    await settle()
    expect(screen.queryByRole('button', { name: READ })).toBeNull()
  })

  it('le bouton compte les warnings ; un clic les marque lus tout de suite puis dans l’API', async () => {
    vi.mocked(api.fetchEvents).mockResolvedValue([clip('a', 'salon'), clip('b', 'cuisine')])
    render(<HomeBar apiKey="k" />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Warnings lus (2)' }))
    await settle()
    expect(api.setClipRead).toHaveBeenCalledWith('k', 'a', true)
    expect(api.setClipRead).toHaveBeenCalledWith('k', 'b', true)
    expect(eventsPoll.get('k').data?.every((event) => event.read === true)).toBe(true)
    expect(screen.queryByRole('button', { name: READ })).toBeNull()
  })

  it('un refus de l’API : un message', async () => {
    vi.mocked(api.fetchEvents).mockResolvedValue([clip('a', 'salon')])
    vi.mocked(api.setClipRead).mockRejectedValue(new Error('refus'))
    render(<HomeBar apiKey="k" />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Warnings lus (1)' }))
    await settle()
    expect(screen.getByText(ERROR_TEXT)).toBeInTheDocument()
  })

  it('les événements qui ne sont pas des warnings restent tels quels', async () => {
    vi.mocked(api.fetchEvents).mockResolvedValue([clip('a', 'salon'), { ...clip('old', 'salon'), read: false }, clip('z', 'jardin')])
    render(<HomeBar apiKey="k" />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Warnings lus (2)' }))
    await settle()
    expect(eventsPoll.get('k').data?.find((event) => event.id === 'old')?.read).toBe(false)
  })
})

describe('HomeBar : intrusion', () => {
  it('le résultat du lancement, selon l’alarme : en route, muette, en cours de lancement ; une ou plusieurs lampes', () => {
    expect(INTRUSION_RESULT_TEXT(1, true)).toBe('Alarme en route, 1 lampe allumée.')
    expect(INTRUSION_RESULT_TEXT(4, false)).toBe('Alarme muette (enceinte injoignable), 4 lampes allumées.')
    expect(INTRUSION_RESULT_TEXT(0, null)).toBe('Alarme en cours de lancement, 0 lampe allumée.')
  })

  it('un clic demande confirmation (annulable), le second lance, un clic en cours arrête', async () => {
    vi.mocked(api.setIntrusion).mockResolvedValueOnce({ active: true, since: 5, lights: 3, alarm: true } as never).mockResolvedValueOnce({ active: false, since: null } as never)
    render(<HomeBar apiKey="k" />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Intrusion' }))
    expect(api.setIntrusion).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(screen.getByRole('button', { name: 'Intrusion' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Intrusion' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer : alarme et lumières ?' }))
    await settle()
    expect(api.setIntrusion).toHaveBeenLastCalledWith('k', true)
    expect(screen.getByText('Alarme en route, 3 lampes allumées.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Annuler' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Arrêter l’intrusion' }))
    await settle()
    expect(api.setIntrusion).toHaveBeenLastCalledWith('k', false)
    expect(screen.getByRole('button', { name: 'Intrusion' })).toBeInTheDocument()
  })

  it('une réponse sans détail : alarme en cours de lancement, 0 lampe ; l’état lu en route montre « Arrêter »', async () => {
    vi.mocked(api.setIntrusion).mockResolvedValueOnce({ active: true, since: 5 } as never)
    render(<HomeBar apiKey="k" />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Intrusion' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer : alarme et lumières ?' }))
    await settle()
    expect(screen.getByText('Alarme en cours de lancement, 0 lampe allumée.')).toBeInTheDocument()
    vi.mocked(api.fetchIntrusion).mockResolvedValue({ active: true, since: 5 })
    render(<HomeBar apiKey="k" />)
    await settle()
    expect(screen.getAllByRole('button', { name: 'Arrêter l’intrusion' }).length).toBeGreaterThan(0)
  })

  it('un refus de l’API : un message', async () => {
    vi.mocked(api.setIntrusion).mockRejectedValue(new Error('refus'))
    render(<HomeBar apiKey="k" />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Intrusion' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer : alarme et lumières ?' }))
    await settle()
    expect(screen.getByText(ERROR_TEXT)).toBeInTheDocument()
  })
})
