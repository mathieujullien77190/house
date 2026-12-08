import { act, fireEvent, render, screen } from '@testing-library/react'
import type { HeatingPanelProps } from '@house/ui'
import { flush } from '@/test/fetch'
import type { HeatingStatus } from '@/types'
import HeatingSection from './HeatingSection'
import { INVALID_TEXT, MODE_HINTS, MODES_LABEL, SAVE_ERROR_TEXT } from './constants'

// Le vrai panneau, dont on garde les props : la case « activer » n’est plus dessinée quand le choix du mode est donné.
const h = vi.hoisted(() => ({ props: null as HeatingPanelProps | null }))
vi.mock('@house/ui', async (importOriginal) => {
  const ui = await importOriginal<typeof import('@house/ui')>()
  return {
    ...ui,
    HeatingPanel: (props: HeatingPanelProps) => {
      h.props = props
      return <ui.HeatingPanel {...props} />
    },
  }
})

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  fetchHeating: vi.fn(),
  saveHeating: vi.fn(),
}))
const api = await import('@/lib/api')

const status = (over: Partial<HeatingStatus> = {}): HeatingStatus => ({
  enabled: true,
  thresholdC: 3,
  minutes: 5,
  cooldownMinutes: 20,
  motionGuard: false,
  lastActivationAt: null,
  nextAllowedAt: null,
  temperature: 1,
  night: true,
  cold: true,
  ...over,
})
/** Le mode choisi : l’onglet sélectionné de « Chauffage automatique ». */
const mode = (): string | null => screen.getByRole('tab', { selected: true }).textContent
const pick = (name: string) => fireEvent.click(screen.getByRole('tab', { name }))
const settle = async () => {
  await act(async () => {
    await flush()
  })
}

beforeEach(() => {
  vi.mocked(api.fetchHeating).mockResolvedValue(status())
})

describe('HeatingSection', () => {
  it('ne montre rien tant que rien n’est lu, ni sans réglages (503)', async () => {
    vi.mocked(api.fetchHeating).mockRejectedValue(new api.ApiError(503, 'x'))
    const { container } = render(<HeatingSection apiKey="k" version={0} />)
    await settle()
    expect(container).toBeEmptyDOMElement()
  })

  it('montre les réglages et leurs valeurs', async () => {
    render(<HeatingSection apiKey="k" version={0} />)
    await settle()
    expect(screen.getByRole('tablist', { name: MODES_LABEL })).toBeInTheDocument()
    expect(mode()).toBe('Règle')
    expect(screen.getByText(MODE_HINTS.rule)).toBeInTheDocument()
    expect(screen.getByLabelText('Température (°C)', { selector: 'input' })).toHaveValue('3')
    expect(screen.getByLabelText('Durée (min)', { selector: 'input' })).toHaveValue(5)
    expect(screen.getByLabelText(/Délai avant réactivation/, { selector: 'input' })).toHaveValue(20)
    expect(screen.queryByLabelText(/Prix du kWh/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/heures creuses/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Puissance/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Journal/)).toBeNull()
  })

  it('relit les réglages quand la version change, sans défaire ce qui est tapé', async () => {
    const { rerender } = render(<HeatingSection apiKey="k" version={0} />)
    await settle()
    fireEvent.change(screen.getByLabelText('Durée (min)', { selector: 'input' }), { target: { value: '9' } })
    rerender(<HeatingSection apiKey="k" version={1} />)
    await settle()
    expect(api.fetchHeating).toHaveBeenCalledTimes(2)
    expect(screen.getByLabelText('Durée (min)', { selector: 'input' })).toHaveValue(9)
  })

  it('ignore une lecture arrivée après le démontage', async () => {
    let done: (value: HeatingStatus) => void = () => undefined
    vi.mocked(api.fetchHeating).mockReturnValue(new Promise((resolve) => (done = resolve)))
    const { unmount } = render(<HeatingSection apiKey="k" version={0} />)
    unmount()
    await act(async () => {
      done(status())
      await flush()
    })
  })

  it('« Enregistrer » envoie les champs et remet ce que l’API a gardé', async () => {
    vi.mocked(api.saveHeating).mockResolvedValue(status({ thresholdC: 2.5, enabled: false }))
    render(<HeatingSection apiKey="k" version={0} />)
    await settle()
    pick('Rien')
    expect(screen.getByText(MODE_HINTS.off)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Température (°C)', { selector: 'input' }), { target: { value: '2,5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await settle()
    expect(api.saveHeating).toHaveBeenCalledWith('k', {
      enabled: false,
      beta: false,
      thresholdC: 2.5,
      minutes: 5,
      cooldownMinutes: 20,
    })
    expect(screen.getByLabelText('Température (°C)', { selector: 'input' })).toHaveValue('2,5')
    expect(mode()).toBe('Rien')
  })

  it('le mode bêta : seule la température se règle ; la durée et le délai gardés partent quand même, avec `beta`', async () => {
    vi.mocked(api.saveHeating).mockResolvedValue(status({ beta: true }))
    render(<HeatingSection apiKey="k" version={0} />)
    await settle()
    pick('Bêta')
    expect(screen.getByText(MODE_HINTS.beta)).toBeInTheDocument()
    expect(screen.getByLabelText('Température (°C)', { selector: 'input' })).toHaveValue('3')
    expect(screen.queryByLabelText('Durée (min)', { selector: 'input' })).toBeNull()
    expect(screen.queryByLabelText(/Délai avant réactivation/, { selector: 'input' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await settle()
    expect(api.saveHeating).toHaveBeenCalledWith('k', { enabled: true, beta: true, thresholdC: 3, minutes: 5, cooldownMinutes: 20 })
    // Ce que l’API a gardé : toujours le mode bêta.
    expect(mode()).toBe('Bêta')
  })

  it('des réglages lus en mode bêta ouvrent sur « Bêta », une règle coupée sur « Rien »', async () => {
    vi.mocked(api.fetchHeating).mockResolvedValue(status({ beta: true }))
    const first = render(<HeatingSection apiKey="k" version={0} />)
    await settle()
    expect(mode()).toBe('Bêta')
    first.unmount()
    vi.mocked(api.fetchHeating).mockResolvedValue(status({ enabled: false, beta: true }))
    render(<HeatingSection apiKey="k" version={0} />)
    await settle()
    expect(mode()).toBe('Rien')
  })

  it('la case « activer » du panneau (sans choix de mode) : coupée, « Rien » ; cochée, « Règle »', async () => {
    render(<HeatingSection apiKey="k" version={0} />)
    await settle()
    expect(h.props?.enabled).toBe(true)
    act(() => h.props?.onEnabledChange(false))
    expect(mode()).toBe('Rien')
    expect(h.props?.enabled).toBe(false)
    act(() => h.props?.onEnabledChange(true))
    expect(mode()).toBe('Règle')
  })

  it('un champ illisible n’envoie rien', async () => {
    render(<HeatingSection apiKey="k" version={0} />)
    await settle()
    fireEvent.change(screen.getByLabelText('Durée (min)', { selector: 'input' }), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await settle()
    expect(api.saveHeating).not.toHaveBeenCalled()
    expect(screen.getByText(INVALID_TEXT)).toBeInTheDocument()
  })

  it('un refus de l’API montre son texte, une autre panne un message par défaut', async () => {
    vi.mocked(api.saveHeating).mockRejectedValueOnce(new api.ApiError(400, 'minutes must be an integer from 1 to 120'))
    render(<HeatingSection apiKey="k" version={0} />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await settle()
    expect(screen.getByText('minutes must be an integer from 1 to 120')).toBeInTheDocument()
    vi.mocked(api.saveHeating).mockRejectedValueOnce(new Error('réseau'))
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await settle()
    expect(screen.getByText(SAVE_ERROR_TEXT)).toBeInTheDocument()
  })
})
