import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EMPTY_HISTORY } from '@/lib/live'
import { INTRO_TEXT as AUTOMATIONS_INTRO } from '@/components/Automations/constants'
import { fetchEnergySeries, fetchSettings, fetchSunsetLights } from '@/lib/api'
import AppUI from './UI'
import type { AppUIProps } from './types'

vi.mock('@/lib/api', () => ({ fetchTable: vi.fn(async () => ({ items: [], total: 0, page: 0, size: 20, options: [] })), fetchClips: vi.fn(), fetchSettings: vi.fn(), fetchSunsetLights: vi.fn(async () => null), fetchTemperatures: vi.fn(async () => []), fetchEnergySeries: vi.fn(async () => ({ points: [], runs: [] })) }))

const props = (patch: Partial<AppUIProps> = {}): AppUIProps => ({
  status: 'ready',
  message: '',
  overview: null,
  cameraEnergy: null,
  lampEnergy: null,
  machineEnergy: null,
  acEnergy: null,
  heatingEnergy: null,
  system: null,
  specs: null,
  network: null,
  bridge: null,
  history: EMPTY_HISTORY,
  specsOpen: true,
  docker: null,
  loadedAt: '',
  media: null,
  refreshTick: 0,
  intrusionSince: null,
  onIntrusionReset: vi.fn(),
  tab: 'system',
  onTab: () => undefined,
  onConnect: () => undefined,
  onLogout: () => undefined,
  theme: 'light',
  onTheme: () => undefined,
  onOpen: () => undefined,
  onClose: () => undefined,
  ...patch,
})

describe('AppUI', () => {
  it('prêt : aucun texte d’état ; une courbe de thread vide affiche un tiret', () => {
    render(<AppUI {...props({ history: { cpu: [], memory: [], threads: [[], [12]] } })} />)
    expect(screen.queryByText('Vérification…')).toBeNull()
    expect(screen.queryByText('Entrez votre clé.')).toBeNull()
    expect(screen.getByText('Thread 0')).toBeTruthy()
    expect(screen.getAllByText('12 %').length).toBeGreaterThan(0)
  })

  it('le bouton du thème montre celui où il mène et le bascule', () => {
    const onTheme = vi.fn()
    const { rerender } = render(<AppUI {...props({ theme: 'light', onTheme })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Passer en thème sombre' }))
    expect(onTheme).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Passer en thème sombre' }).textContent).toBe('🌙')
    rerender(<AppUI {...props({ theme: 'dark', onTheme })} />)
    expect(screen.getByRole('button', { name: 'Passer en thème clair' }).textContent).toBe('☀️')
  })

  it('onglet Automatisations : le catalogue, relu à chaque rafraîchissement', async () => {
    vi.mocked(fetchSettings).mockResolvedValue([])
    render(<AppUI {...props({ tab: 'automations' })} />)
    expect(screen.getByText(AUTOMATIONS_INTRO)).toBeTruthy()
    await waitFor(() => expect(fetchSunsetLights).toHaveBeenCalled())
  })

  it('en vérification : le texte d’attente', () => {
    render(<AppUI {...props({ status: 'checking' })} />)
    expect(screen.getByText('Vérification…')).toBeTruthy()
  })
  it('onglet Consommation sans rien de lu : des tirets en direct, le graphique, et le tableau dit indisponible', async () => {
    render(<AppUI {...props({ tab: 'energy' })} />)
    expect(screen.getByText('Total en direct (en VA : ÷ 0,81, comparable au Linky)').parentElement?.firstElementChild?.textContent).toBe('26 W')
    expect(screen.getByText('Consommation dans le temps')).toBeTruthy()
    expect(screen.getByText('Consommation électrique indisponible.')).toBeTruthy()
    await waitFor(() => expect(fetchEnergySeries).toHaveBeenCalled())
  })
})
