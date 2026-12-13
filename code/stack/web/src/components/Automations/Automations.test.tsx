import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { flush } from '@/test/fetch'
import { flip, isDisabled, isOn } from '@/test/toggle'
import { usePageVisible } from '@/lib/usePageVisible'
import type { AcOutdoorRule, AcSchedule, ClaudeAutomations, HeatingStatus, HueAutomation, ShuttersState } from '@/types'
import Automations from './Automations'
import { EMPTY_CLIPS_NAME, EMPTY_TEXT, HEATING_NAME, LOADING_TEXT, OUTDOOR_NAME, POLL_MS, TOGGLE_ERROR } from './constants'

vi.mock('@/lib/usePageVisible', () => ({ usePageVisible: vi.fn(() => true) }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  fetchAutomations: vi.fn(),
  fetchAcSchedule: vi.fn(),
  fetchAcOutdoorRule: vi.fn(),
  setAcOutdoorRule: vi.fn(),
  fetchHeating: vi.fn(),
  fetchShutters: vi.fn(),
  fetchClaudeAutomations: vi.fn(),
  setHueAutomation: vi.fn(),
  setAcSchedule: vi.fn(),
  saveHeating: vi.fn(),
  setShutterAuto: vi.fn(),
  setClaudeAutomations: vi.fn(),
  fetchAbsence: vi.fn(),
  setAbsence: vi.fn(),
  fetchCarAbsence: vi.fn(),
  setCarAbsence: vi.fn(),
  fetchAntiTheft: vi.fn(),
  fetchWifiGuard: vi.fn().mockRejectedValue(new Error('muet')),
  setWifiGuard: vi.fn(),
  fetchNightClub: vi.fn().mockRejectedValue(new Error('muet')),
  setNightClub: vi.fn(),
  setAntiTheft: vi.fn(),
  fetchMotionIntrusion: vi.fn(),
  setMotionIntrusion: vi.fn(),
  fetchFridge: vi.fn(),
  setFridge: vi.fn(),
  fetchVacation: vi.fn(),
  setVacation: vi.fn(),
}))
const api = await import('@/lib/api')

const hue: HueAutomation[] = [{ id: 'r1', name: 'Soir', enabled: true, kind: 'horaire', lines: ['18:00'] }]
const ac: AcSchedule = { enabled: true, units: ['chambre-invite'], on: '08:00', off: '10:00' }
const acOutdoor: AcOutdoorRule = { enabled: true, step: 'cold', outsideTemp: 3 }
const heating = { enabled: false, thresholdC: 3, minutes: 5, cooldownMinutes: 20 } as HeatingStatus
const shutters: ShuttersState = { mock: false, shutters: [{ id: '1', name: 'Cuisine', lastCommand: null, lastAt: null, auto: { open: true, close: false } }] }
const claude: ClaudeAutomations = { recaps: true, alerts: true, emptyClips: false, scan: true }

const toggle = (name: string, index = 0): HTMLElement => screen.getAllByRole('tablist', { name })[index]

const settle = async (ms = 0) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
    await flush()
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(usePageVisible).mockReturnValue(true)
  vi.mocked(api.fetchAutomations).mockResolvedValue(hue)
  vi.mocked(api.fetchAcSchedule).mockResolvedValue(ac)
  vi.mocked(api.fetchAcOutdoorRule).mockResolvedValue(acOutdoor)
  vi.mocked(api.fetchHeating).mockResolvedValue(heating)
  vi.mocked(api.fetchShutters).mockResolvedValue(shutters)
  vi.mocked(api.fetchClaudeAutomations).mockResolvedValue(claude)
  for (const read of [api.fetchAbsence, api.fetchCarAbsence, api.fetchAntiTheft, api.fetchMotionIntrusion, api.fetchFridge, api.fetchVacation]) vi.mocked(read).mockRejectedValue(new Error('muet'))
  for (const send of [api.setAbsence, api.setCarAbsence, api.setAntiTheft, api.setMotionIntrusion, api.setFridge, api.setVacation]) vi.mocked(send).mockResolvedValue(undefined as never)
  for (const send of [api.setHueAutomation, api.setAcSchedule, api.setAcOutdoorRule, api.saveHeating, api.setShutterAuto, api.setClaudeAutomations])
    vi.mocked(send).mockResolvedValue(undefined as never)
})
afterEach(() => vi.useRealTimers())

describe('Automations : lecture', () => {
  it('« lecture » puis chaque groupe avec ses interrupteurs ; relue toutes les 30 s', async () => {
    render(<Automations apiKey="k" />)
    expect(screen.getByText(LOADING_TEXT)).toBeInTheDocument()
    await settle()
    expect(screen.queryByText(LOADING_TEXT)).toBeNull()
    for (const title of ['Lumières', 'Clim', 'Chauffage', 'Volets', 'Claude']) expect(screen.getByText(title)).toBeInTheDocument()
    expect(isOn(toggle('Soir'))).toBe(true)
    expect(isOn(toggle(HEATING_NAME))).toBe(false)
    expect(isOn(toggle(OUTDOOR_NAME))).toBe(true)
    expect(screen.getByText('Dehors : 3 °C · palier actif : entre 0 et 5 °C.')).toBeInTheDocument()
    expect(screen.getByText(/^Entre 0 et 5 °C : chaud/)).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText(/^Plus de 15 °C/)).not.toHaveAttribute('aria-current')
    expect(isOn(toggle(EMPTY_CLIPS_NAME))).toBe(false)
    expect(api.fetchAutomations).toHaveBeenCalledTimes(1)
    await settle(POLL_MS)
    expect(api.fetchAutomations).toHaveBeenCalledTimes(2)
  })

  it('une source muette cache son groupe', async () => {
    vi.mocked(api.fetchAutomations).mockRejectedValue(new Error('pas de pont'))
    render(<Automations apiKey="k" />)
    await settle()
    expect(screen.queryByText('Lumières')).toBeNull()
    expect(screen.getByText('Clim')).toBeInTheDocument()
  })

  it('une règle sans détail : son nom seul', async () => {
    vi.mocked(api.fetchAutomations).mockResolvedValue([{ ...hue[0], lines: [] }])
    render(<Automations apiKey="k" />)
    await settle()
    expect(screen.getByText('Soir').nextElementSibling).toBeNull()
  })

  it('aucune source : « aucune automatisation »', async () => {
    for (const read of [api.fetchAutomations, api.fetchAcSchedule, api.fetchAcOutdoorRule, api.fetchHeating, api.fetchShutters, api.fetchClaudeAutomations])
      vi.mocked(read).mockRejectedValue(new Error('x'))
    render(<Automations apiKey="k" />)
    await settle()
    expect(screen.getByText(EMPTY_TEXT)).toBeInTheDocument()
  })

  it('page cachée : rien n’est lu ; une réponse après démontage est ignorée', async () => {
    vi.mocked(usePageVisible).mockReturnValue(false)
    const hidden = render(<Automations apiKey="k" />)
    await settle(POLL_MS)
    expect(api.fetchAutomations).not.toHaveBeenCalled()
    hidden.unmount()
    vi.mocked(usePageVisible).mockReturnValue(true)
    const { unmount } = render(<Automations apiKey="k" />)
    unmount()
    await settle()
    expect(screen.queryByText('Lumières')).toBeNull()
  })
})

describe('Automations : interrupteurs', () => {
  it('chaque sorte envoie son ordre ; l’interrupteur change tout de suite et reste grisé pendant l’envoi', async () => {
    let done: (value: never) => void = () => undefined
    vi.mocked(api.setHueAutomation).mockReturnValueOnce(new Promise((resolve) => (done = resolve)))
    render(<Automations apiKey="k" />)
    await settle()
    flip(toggle('Soir'))
    expect(isOn(toggle('Soir'))).toBe(false)
    expect(isDisabled(toggle('Soir'))).toBe(true)
    expect(api.setHueAutomation).toHaveBeenCalledWith('k', 'r1', false)
    await act(async () => {
      done(undefined as never)
      await flush()
    })
    expect(isDisabled(toggle('Soir'))).toBe(false)
    flip(toggle('Chambre invite'))
    expect(api.setAcSchedule).toHaveBeenCalledWith('k', false)
    flip(toggle(OUTDOOR_NAME))
    expect(api.setAcOutdoorRule).toHaveBeenCalledWith('k', false)
    flip(toggle(HEATING_NAME))
    expect(api.saveHeating).toHaveBeenCalledWith('k', { enabled: true })
    flip(toggle('Cuisine', 1))
    expect(api.setShutterAuto).toHaveBeenCalledWith('k', '1', { close: true })
    flip(toggle(EMPTY_CLIPS_NAME))
    expect(api.setClaudeAutomations).toHaveBeenCalledWith('k', { emptyClips: true })
    await settle()
    expect(screen.queryByText(TOGGLE_ERROR)).toBeNull()
  })

  it('un refus de l’API remet l’interrupteur comme avant, avec un message', async () => {
    vi.mocked(api.setAcSchedule).mockRejectedValue(new Error('refus'))
    render(<Automations apiKey="k" />)
    await settle()
    flip(toggle('Chambre invite'))
    await settle()
    expect(isOn(toggle('Chambre invite'))).toBe(true)
    expect(screen.getByText(TOGGLE_ERROR)).toBeInTheDocument()
  })
})

describe('Automations : absence et vacances', () => {
  const readAll = (vacationOn = false) => {
    vi.mocked(api.fetchAbsence).mockResolvedValue({ away: false, since: null })
    vi.mocked(api.fetchCarAbsence).mockResolvedValue({ enabled: false, parked: true })
    vi.mocked(api.fetchAntiTheft).mockResolvedValue({ enabled: false })
    vi.mocked(api.fetchMotionIntrusion).mockResolvedValue({ enabled: false, siren: true })
    vi.mocked(api.fetchFridge).mockResolvedValue({ watts: 40, on: true, rssi: -50 })
    vi.mocked(api.fetchVacation).mockResolvedValue({ enabled: vacationOn, since: null })
  }

  it('les groupes Absence et Vacances, le bouton « Je pars » puis « Je reviens »', async () => {
    readAll()
    vi.mocked(api.setAbsence).mockResolvedValue({ away: true, since: 1 } as never)
    render(<Automations apiKey="k" />)
    await settle()
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(expect.arrayContaining(['Absence', 'Vacances']))
    expect(screen.queryByRole('tablist', { name: 'Absence' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Je pars' }))
    expect(api.setAbsence).toHaveBeenCalledWith('k', true)
    await settle()
    expect(screen.getByRole('button', { name: 'Je reviens' })).toBeInTheDocument()
  })

  it('chaque interrupteur envoie son ordre ; le mode vacances relit tout', async () => {
    readAll()
    render(<Automations apiKey="k" />)
    await settle()
    flip(toggle('Départ et retour en voiture'))
    expect(api.setCarAbsence).toHaveBeenCalledWith('k', true)
    flip(toggle('Anti-voleur'))
    expect(api.setAntiTheft).toHaveBeenCalledWith('k', true)
    fireEvent.click(screen.getByRole('tab', { name: 'Muet' }))
    expect(api.setMotionIntrusion).toHaveBeenCalledWith('k', true, false)
    flip(toggle('Frigo (prise)'))
    expect(api.setFridge).toHaveBeenCalledWith('k', false)
    const reads = vi.mocked(api.fetchVacation).mock.calls.length
    flip(toggle('Mode vacances'))
    expect(api.setVacation).toHaveBeenCalledWith('k', true)
    await settle()
    expect(vi.mocked(api.fetchVacation).mock.calls.length).toBeGreaterThan(reads)
  })
})

describe('Automations : WiFi et détection à trois positions', () => {
  const selected = (name: string) => screen.getByRole('tab', { name }).getAttribute('aria-selected')

  it('« Bloquer les nouveaux appareils » : son groupe, son interrupteur et son ordre', async () => {
    vi.mocked(api.fetchWifiGuard).mockResolvedValueOnce({ enabled: false })
    vi.mocked(api.setWifiGuard).mockResolvedValue({ enabled: true })
    render(<Automations apiKey="k" />)
    await settle()
    expect(screen.getByRole('heading', { name: 'WiFi' })).toBeInTheDocument()
    flip(toggle('Bloquer les nouveaux appareils'))
    expect(api.setWifiGuard).toHaveBeenCalledWith('k', true)
    expect(isOn(toggle('Bloquer les nouveaux appareils'))).toBe(true)
  })

  it('« Night club » : dans les lumières, son interrupteur envoie son ordre', async () => {
    vi.mocked(api.fetchNightClub).mockResolvedValueOnce({ enabled: false })
    vi.mocked(api.setNightClub).mockResolvedValue({ enabled: true })
    render(<Automations apiKey="k" />)
    await settle()
    flip(toggle('Night club'))
    expect(api.setNightClub).toHaveBeenCalledWith('k', true)
    expect(isOn(toggle('Night club'))).toBe(true)
  })

  it('Sirène, Muet, OFF : le choix actuel ne renvoie rien, un refus remet l’état d’avant, sirène comprise', async () => {
    vi.mocked(api.fetchMotionIntrusion).mockResolvedValue({ enabled: true, siren: false })
    vi.mocked(api.setMotionIntrusion).mockRejectedValueOnce(new Error('refus'))
    render(<Automations apiKey="k" />)
    await settle()
    fireEvent.click(screen.getByRole('tab', { name: 'Muet' }))
    expect(api.setMotionIntrusion).not.toHaveBeenCalled()
    fireEvent.click(within(toggle('Détection d\'intrusion')).getByRole('tab', { name: 'OFF' }))
    expect(api.setMotionIntrusion).toHaveBeenCalledWith('k', false, undefined)
    await settle()
    expect(screen.getByText(TOGGLE_ERROR)).toBeInTheDocument()
    expect(selected('Muet')).toBe('true')
    fireEvent.click(screen.getByRole('tab', { name: 'Sirène' }))
    expect(api.setMotionIntrusion).toHaveBeenLastCalledWith('k', true, true)
    expect(selected('Sirène')).toBe('true')
  })
})
