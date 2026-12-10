import { act, fireEvent, render, screen } from '@testing-library/react'
import { flush } from '@/test/fetch'
import { usePageVisible } from '@/lib/usePageVisible'
import type { AlarmsState } from '@/types'
import Alarms from './Alarms'
import { LOADING_TEXT, NOT_CONFIGURED_TEXT, POLL_MS, RING_ERROR, SAVE_ERROR, STOP_TEXT, TEST_SOUND, TEST_TEXT } from './constants'

vi.mock('@/lib/usePageVisible', () => ({ usePageVisible: vi.fn(() => true) }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  fetchAlarms: vi.fn(),
  saveAlarms: vi.fn(),
  ringAlarm: vi.fn(),
  stopAlarm: vi.fn(),
}))
const api = await import('@/lib/api')

const state: AlarmsState = { configured: true, slots: { '08:00': 2 }, sounds: [{ id: 1, name: 'Bip' }], ringing: null }

const settle = async (ms = 0) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
    await flush()
  })
}
const toggleOf = (name: string): HTMLElement => screen.getByRole('tablist', { name })
const flipOn = (name: string) => fireEvent.click(toggleOf(name).querySelectorAll('[role=tab]')[1])
const flipOff = (name: string) => fireEvent.click(toggleOf(name).querySelectorAll('[role=tab]')[0])

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(usePageVisible).mockReturnValue(true)
  vi.mocked(api.fetchAlarms).mockResolvedValue(state)
  vi.mocked(api.saveAlarms).mockResolvedValue({ ...state, slots: { '08:00': 2, '08:30': 2 } })
  vi.mocked(api.ringAlarm).mockResolvedValue({ ...state, ringing: 1 })
  vi.mocked(api.stopAlarm).mockResolvedValue(state)
})
afterEach(() => vi.useRealTimers())

describe('Alarms : lecture', () => {
  it('« lecture » puis le planning, sans texte d’explication ni choix de son ; relu toutes les 30 s', async () => {
    render(<Alarms apiKey="k" />)
    expect(screen.getByText(LOADING_TEXT)).toBeInTheDocument()
    await settle()
    expect(screen.queryByText(LOADING_TEXT)).toBeNull()
    expect(screen.getByText('1 créneau activé.')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(48)
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.queryByText(NOT_CONFIGURED_TEXT)).toBeNull()
    await settle(POLL_MS)
    expect(api.fetchAlarms).toHaveBeenCalledTimes(2)
  })

  it('enceinte pas réglée : un avertissement et l’essai grisé', async () => {
    vi.mocked(api.fetchAlarms).mockResolvedValue({ ...state, configured: false })
    render(<Alarms apiKey="k" />)
    await settle()
    expect(screen.getByText(NOT_CONFIGURED_TEXT)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: TEST_TEXT })).toBeDisabled()
  })

  it('une lecture qui échoue laisse « lecture »', async () => {
    vi.mocked(api.fetchAlarms).mockRejectedValue(new Error('x'))
    render(<Alarms apiKey="k" />)
    await settle()
    expect(screen.getByText(LOADING_TEXT)).toBeInTheDocument()
  })

  it('page cachée : rien n’est lu', async () => {
    vi.mocked(usePageVisible).mockReturnValue(false)
    render(<Alarms apiKey="k" />)
    await settle(POLL_MS)
    expect(api.fetchAlarms).not.toHaveBeenCalled()
  })

  it('une réponse après démontage est ignorée', async () => {
    const { unmount } = render(<Alarms apiKey="k" />)
    unmount()
    await settle()
    expect(screen.queryByText(LOADING_TEXT)).toBeNull()
  })
})

describe('Alarms : créneaux', () => {
  it('activer un créneau envoie le son choisi tout seul (selon sa place) et le montre tout de suite', async () => {
    render(<Alarms apiKey="k" />)
    await settle()
    flipOn('Alarme de 08:30')
    expect(api.saveAlarms).toHaveBeenCalledWith('k', { '08:30': 2 })
    expect(screen.getByText('2 créneaux activés.')).toBeInTheDocument()
    await settle()
  })

  it('couper un créneau envoie null', async () => {
    render(<Alarms apiKey="k" />)
    await settle()
    flipOff('Alarme de 08:00')
    expect(api.saveAlarms).toHaveBeenCalledWith('k', { '08:00': null })
  })

  it('un refus de l’API : un message et le planning relu', async () => {
    vi.mocked(api.saveAlarms).mockRejectedValue(new Error('x'))
    render(<Alarms apiKey="k" />)
    await settle()
    vi.mocked(api.fetchAlarms).mockClear()
    flipOn('Alarme de 08:30')
    await settle()
    expect(screen.getByText(SAVE_ERROR)).toBeInTheDocument()
    expect(api.fetchAlarms).toHaveBeenCalledTimes(1)
    expect(screen.getByText('1 créneau activé.')).toBeInTheDocument()
  })

  it('un refus de l’API puis une relecture qui échoue : le message reste', async () => {
    vi.mocked(api.saveAlarms).mockRejectedValue(new Error('x'))
    render(<Alarms apiKey="k" />)
    await settle()
    vi.mocked(api.fetchAlarms).mockRejectedValue(new Error('y'))
    flipOn('Alarme de 08:30')
    await settle()
    expect(screen.getByText(SAVE_ERROR)).toBeInTheDocument()
  })
})

describe('Alarms : essai', () => {
  it('Essai fait sonner l’enceinte ; Arrêter, grisé tant que rien ne joue, l’arrête', async () => {
    render(<Alarms apiKey="k" />)
    await settle()
    expect(screen.getByRole('button', { name: STOP_TEXT })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: TEST_TEXT }))
    expect(api.ringAlarm).toHaveBeenCalledWith('k', TEST_SOUND)
    await settle()
    expect(screen.getByRole('button', { name: STOP_TEXT })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: STOP_TEXT }))
    expect(api.stopAlarm).toHaveBeenCalledWith('k')
    await settle()
    expect(screen.getByRole('button', { name: STOP_TEXT })).toBeDisabled()
  })

  it('une enceinte muette : un message, et la page reste utilisable', async () => {
    vi.mocked(api.ringAlarm).mockRejectedValue(new Error('x'))
    render(<Alarms apiKey="k" />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: TEST_TEXT }))
    await settle()
    expect(screen.getByText(RING_ERROR)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: TEST_TEXT })).toBeEnabled()
  })
})
