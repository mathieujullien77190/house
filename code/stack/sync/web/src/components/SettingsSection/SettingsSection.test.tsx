import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import SettingsSection from '@/components/SettingsSection'
import type { CameraSetting } from '@/components/SettingsSection'

vi.mock('@/lib/api', () => ({
  fetchSunsetLights: vi.fn(),
  fetchSettings: vi.fn(),
  saveSunsetLights: vi.fn(),
  saveSetting: vi.fn(),
  fetchLanAccess: vi.fn(),
  saveLanAccess: vi.fn(),
  fetchServos: vi.fn(),
  saveServos: vi.fn(),
  testServo: vi.fn(),
}))
const m = vi.mocked(api)

const camera = (patch: Partial<CameraSetting> = {}): CameraSetting => ({
  camera: 'voliere-exterieur',
  clips_mode: 'always',
  orientation: 'landscape',
  live_fps: 25,
  light_fps: 10,
  live_fps_mobile: 25,
  light_fps_mobile: 5,
  motion_sensitivity: 3,
  motion_min_seconds: 1,
  clip_retention_days: 15,
  guest_fps: 2,
  foliage_zones: 0,
  streak_zones: 0,
  streak_height: 10,
  ...patch,
})
const RAIN_GROUP = 'Mode pluie'
const WIND_GROUP = 'Mode vent'
const FOG_GROUP = 'Mode brouillard'
const EYES_GROUP = 'Recherche des yeux (la nuit)'
const SAVE_ERROR = /n’a pas pu être enregistré/

beforeEach(() => {
  vi.resetAllMocks()
  m.fetchSunsetLights.mockReturnValue(new Promise(() => undefined))
  m.fetchSettings.mockResolvedValue([camera()])
  m.fetchLanAccess.mockReturnValue(new Promise(() => undefined))
  m.fetchServos.mockReturnValue(new Promise(() => undefined))
})

const loaded = async () => {
  render(<SettingsSection intrusionSince={null} onIntrusionReset={vi.fn()} />)
  await screen.findByText('normale')
}
const tab = (group: string, name: string) => within(screen.getByRole('tablist', { name: group })).getByRole('tab', { name })
const slider = (label: string) => screen.getByLabelText(label) as HTMLInputElement
const release = (input: HTMLInputElement, value: string) => {
  fireEvent.change(input, { target: { value } })
  fireEvent.pointerUp(input)
}

describe('chargement', () => {
  it('montre les réglages lus : durée de garde, caméras, cadence de la page invité', async () => {
    await loaded()
    expect(screen.getAllByText('voliere-exterieur')[0]).toBeTruthy()
    expect(tab('Durée de garde (clips, images, événements de la caméra)', '15 jours').getAttribute('aria-selected')).toBe('true')
    expect(tab('Clips vidéo', 'Toujours').getAttribute('aria-selected')).toBe('true')
    expect(tab('Orientation', 'Paysage').getAttribute('aria-selected')).toBe('true')
    // La page invité publique est supprimée : plus d’interrupteur, seulement la cadence de « Chez Matou ».
    expect(screen.queryByRole('tablist', { name: 'Invité' })).toBeNull()
    expect(screen.getAllByText('toutes')).toHaveLength(2)
    expect(screen.getByText('10 images/s')).toBeTruthy()
    expect(screen.getByText('2 images/s')).toBeTruthy()
  })

  it('des réglages illisibles : un message', async () => {
    m.fetchSettings.mockRejectedValue(new Error('x'))
    render(<SettingsSection intrusionSince={null} onIntrusionReset={vi.fn()} />)
    expect(await screen.findByText('Les réglages n’ont pas pu être lus.')).toBeTruthy()
  })

  it('une réponse qui arrive après le démontage est ignorée', async () => {
    const later = <T,>() => {
      let resolve: (value: T) => void = () => undefined
      let reject: (error: Error) => void = () => undefined
      const promise = new Promise<T>((done, fail) => ((resolve = done), (reject = fail)))
      return { promise, resolve, reject }
    }
    const settings = later<CameraSetting[]>()
    m.fetchSettings.mockReturnValue(settings.promise)
    const { unmount } = render(<SettingsSection intrusionSince={null} onIntrusionReset={vi.fn()} />)
    unmount()
    await act(async () => {
      settings.resolve([])
    })
    const failing = later<CameraSetting[]>()
    m.fetchSettings.mockReturnValue(failing.promise)
    const second = render(<SettingsSection intrusionSince={null} onIntrusionReset={vi.fn()} />)
    second.unmount()
    await act(async () => failing.reject(new Error('tard')))
  })
})

describe('alerte d’intrusion', () => {
  it('le bloc dit depuis quand le fond est rouge ; le bouton remet à zéro', async () => {
    const onReset = vi.fn()
    m.fetchSettings.mockResolvedValue([camera()])
    render(<SettingsSection intrusionSince={1_700_000_000} onIntrusionReset={onReset} />)
    await screen.findAllByText('voliere-exterieur')
    fireEvent.click(screen.getByText('Alerte d’intrusion'))
    fireEvent.click(await screen.findByRole('button', { name: 'Remettre le fond à zéro' }))
    expect(onReset).toHaveBeenCalledTimes(1)
  })
})

describe('durée de garde', () => {
  it('un clic l’enregistre', async () => {
    m.saveSetting.mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    await loaded()
    fireEvent.click(tab('Durée de garde (clips, images, événements de la caméra)', '30 jours'))
    await waitFor(() => expect(tab('Durée de garde (clips, images, événements de la caméra)', '30 jours').getAttribute('aria-selected')).toBe('true'))
    expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { clip_retention_days: 30 })
  })

  it('un échec le dit', async () => {
    m.saveSetting.mockRejectedValue(new Error('x'))
    await loaded()
    fireEvent.click(tab('Durée de garde (clips, images, événements de la caméra)', '30 jours'))
    expect(await screen.findByText(SAVE_ERROR)).toBeTruthy()
  })
})

describe('réglages par caméra', () => {
  it('clips et orientation s’enregistrent au clic ; plus de choix du rythme des images (une toutes les 10 s)', async () => {
    m.saveSetting.mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    await loaded()
    fireEvent.click(tab('Clips vidéo', 'La nuit'))
    await waitFor(() => expect(tab('Clips vidéo', 'La nuit').getAttribute('aria-selected')).toBe('true'))
    fireEvent.click(tab('Orientation', 'Portrait'))
    await waitFor(() => expect(tab('Orientation', 'Portrait').getAttribute('aria-selected')).toBe('true'))
    expect(screen.queryByRole('tablist', { name: 'Une image toutes les' })).toBeNull()
    expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { clips_mode: 'night' })
    expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { orientation: 'portrait' })
  })

  it('le mode pluie s’allume et s’éteint au clic, éteint tant que la caméra ne dit rien', async () => {
    m.saveSetting.mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    await loaded()
    expect(tab(RAIN_GROUP, 'OFF').getAttribute('aria-selected')).toBe('true')
    fireEvent.click(tab(RAIN_GROUP, 'ON'))
    await waitFor(() => expect(tab(RAIN_GROUP, 'ON').getAttribute('aria-selected')).toBe('true'))
    expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { rain_mode: 'on' })
  })

  it('le mode pluie dit ce qui est actif en ce moment : pluie, pluie forte, ou rien', async () => {
    m.fetchSettings.mockResolvedValue([camera({ rain_mode: 'on', rain_now: 'rain' }), camera({ camera: 'b', rain_mode: 'on', rain_now: 'heavy' }), camera({ camera: 'c', rain_mode: 'on', rain_now: 'off' })])
    render(<SettingsSection intrusionSince={null} onIntrusionReset={vi.fn()} />)
    expect(await screen.findByText(/Pluie en ce moment/)).toBeTruthy()
    expect(screen.getByText(/Pluie forte en ce moment/)).toBeTruthy()
    expect(screen.getAllByText(/en ce moment/)).toHaveLength(2)
  })

  it('le mode vent et la recherche des yeux s’allument et s’éteignent au clic, éteints tant que la caméra ne dit rien', async () => {
    m.saveSetting.mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    await loaded()
    expect(tab(WIND_GROUP, 'OFF').getAttribute('aria-selected')).toBe('true')
    expect(tab(EYES_GROUP, 'OFF').getAttribute('aria-selected')).toBe('true')
    fireEvent.click(tab(WIND_GROUP, 'ON'))
    await waitFor(() => expect(tab(WIND_GROUP, 'ON').getAttribute('aria-selected')).toBe('true'))
    fireEvent.click(tab(EYES_GROUP, 'ON'))
    await waitFor(() => expect(tab(EYES_GROUP, 'ON').getAttribute('aria-selected')).toBe('true'))
    expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { wind_mode: 'on' })
    expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { eyes_mode: 'on' })
  })

  it('le mode brouillard s’allume au clic, éteint tant que la caméra ne dit rien', async () => {
    m.saveSetting.mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    await loaded()
    expect(tab(FOG_GROUP, 'OFF').getAttribute('aria-selected')).toBe('true')
    fireEvent.click(tab(FOG_GROUP, 'ON'))
    await waitFor(() => expect(tab(FOG_GROUP, 'ON').getAttribute('aria-selected')).toBe('true'))
    expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { fog_mode: 'on' })
  })

  it('le mode vent et le brouillard disent aussi ce qui est actif', async () => {
    m.fetchSettings.mockResolvedValue([camera({ wind_mode: 'on', rain_now: 'wind' }), camera({ camera: 'b', fog_mode: 'on', rain_now: 'fog' })])
    render(<SettingsSection intrusionSince={null} onIntrusionReset={vi.fn()} />)
    expect(await screen.findByText(/Vent fort en ce moment/)).toBeTruthy()
    expect(screen.getByText(/Brouillard cette nuit : mode brouillard actif/)).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Mode brouillard actif : brouillard la nuit' }).textContent).toBe('🌫️')
    expect(screen.getByRole('img', { name: 'Mode vent actif : vent fort' }).textContent).toBe('💨')
  })

  it('le feuillage : « coupé » à 0, envoyé au relâchement', async () => {
    m.saveSetting.mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    await loaded()
    const input = slider('Feuillage : nombre de zones à partir duquel le mouvement est du feuillage · voliere-exterieur')
    expect(screen.getAllByText('coupé').length).toBeGreaterThan(0)
    fireEvent.change(input, { target: { value: '12' } })
    expect(screen.getByText('12 zones ou plus')).toBeTruthy()
    fireEvent.pointerUp(input)
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { foliage_zones: 12 }))
    fireEvent.change(input, { target: { value: '20' } })
    fireEvent.keyUp(input)
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { foliage_zones: 20 }))
  })

  it('la pluie : zones par minute et hauteur minimale, envoyées au relâchement', async () => {
    m.saveSetting.mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    await loaded()
    const zones = slider('Pluie : nombre moyen de zones hautes par minute à partir duquel c’est de la pluie · voliere-exterieur')
    const height = slider('Pluie : hauteur minimale d’une zone (en % de la hauteur de l’image) · voliere-exterieur')
    expect(screen.getByText('10 % de la hauteur')).toBeTruthy()
    fireEvent.change(zones, { target: { value: '6' } })
    expect(screen.getByText('6 zones par minute en moyenne ou plus')).toBeTruthy()
    fireEvent.pointerUp(zones)
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { streak_zones: 6 }))
    fireEvent.change(zones, { target: { value: '8' } })
    fireEvent.keyUp(zones)
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { streak_zones: 8 }))
    fireEvent.change(height, { target: { value: '25' } })
    expect(screen.getByText('25 % de la hauteur')).toBeTruthy()
    fireEvent.pointerUp(height)
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { streak_height: 25 }))
    fireEvent.change(height, { target: { value: '30' } })
    fireEvent.keyUp(height)
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { streak_height: 30 }))
  })

  it('l’enregistrement d’un autre appareil laisse les autres caméras intactes', async () => {
    m.fetchSettings.mockResolvedValue([camera(), camera({ camera: 'voliere-interieur' })])
    m.saveSetting.mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    render(<SettingsSection intrusionSince={null} onIntrusionReset={vi.fn()} />)
    await screen.findAllByText('voliere-interieur')
    fireEvent.click(within(screen.getAllByRole('tablist', { name: 'Clips vidéo' })[1] as HTMLElement).getByRole('tab', { name: 'Jamais' }))
    await waitFor(() => expect(within(screen.getAllByRole('tablist', { name: 'Clips vidéo' })[1] as HTMLElement).getByRole('tab', { name: 'Jamais' }).getAttribute('aria-selected')).toBe('true'))
    expect(within(screen.getAllByRole('tablist', { name: 'Clips vidéo' })[0] as HTMLElement).getByRole('tab', { name: 'Toujours' }).getAttribute('aria-selected')).toBe('true')
  })

  it('un échec le dit, et un enregistrement réussi efface le message', async () => {
    m.saveSetting.mockRejectedValueOnce(new Error('x')).mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    await loaded()
    fireEvent.click(tab('Clips vidéo', 'Jamais'))
    expect(await screen.findByText(SAVE_ERROR)).toBeTruthy()
    fireEvent.click(tab('Clips vidéo', 'La nuit'))
    await waitFor(() => expect(screen.queryByText(SAVE_ERROR)).toBeNull())
  })
})

describe('le petit icône du mode pluie', () => {
  it('rien si le mode est éteint, ni s’il est allumé sans pluie ; 🌧️ quand il pleut ; ☔ pluie forte', async () => {
    m.fetchSettings.mockResolvedValue([camera({ rain_mode: 'off' })])
    const { unmount } = render(<SettingsSection intrusionSince={null} onIntrusionReset={vi.fn()} />)
    await waitFor(() => expect(screen.getByText('voliere-exterieur')).toBeTruthy())
    expect(screen.queryByRole('img')).toBeNull()
    unmount()
    // Mode allumé mais pas de pluie : aucun icône.
    m.fetchSettings.mockResolvedValue([camera({ rain_mode: 'on', rain_now: 'off' })])
    const armed = render(<SettingsSection intrusionSince={null} onIntrusionReset={vi.fn()} />)
    await waitFor(() => expect(screen.getByText('voliere-exterieur')).toBeTruthy())
    expect(screen.queryByRole('img')).toBeNull()
    armed.unmount()
    for (const [patch, cloud, hint] of [
      [{ rain_mode: 'on', rain_now: 'rain' }, '🌧️', 'Mode pluie actif : il pleut'],
      [{ rain_mode: 'on', rain_now: 'heavy' }, '☔', 'Mode pluie actif : pluie forte'],
    ] as const) {
      m.fetchSettings.mockResolvedValue([camera(patch)])
      const view = render(<SettingsSection intrusionSince={null} onIntrusionReset={vi.fn()} />)
      const icon = await screen.findByRole('img', { name: hint })
      expect(icon.textContent).toBe(cloud)
      expect(icon.getAttribute('title')).toBe(hint)
      view.unmount()
    }
  })
})

describe('curseurs', () => {
  it('la sensibilité est envoyée au relâchement, seulement si elle a changé', async () => {
    m.saveSetting.mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    await loaded()
    const input = slider('Sensibilité du mouvement · voliere-exterieur')
    fireEvent.change(input, { target: { value: '5' } })
    expect(screen.getByText('très élevée')).toBeTruthy()
    expect(m.saveSetting).not.toHaveBeenCalled()
    fireEvent.pointerUp(input)
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { motion_sensitivity: 5 }))
    await waitFor(() => expect(screen.getByText('très élevée')).toBeTruthy())
    // Relâcher sans avoir bougé n’envoie rien.
    release(input, '5')
    fireEvent.change(input, { target: { value: '4' } })
    fireEvent.change(input, { target: { value: '5' } })
    fireEvent.keyUp(input)
    expect(m.saveSetting).toHaveBeenCalledTimes(1)
  })

  it('la durée minimale d’un mouvement est envoyée au relâchement, 0 s s’écrit « aucune »', async () => {
    m.saveSetting.mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    await loaded()
    const input = slider('Durée minimale d’un mouvement · voliere-exterieur')
    expect(screen.getByText('1 s')).toBeTruthy()
    fireEvent.change(input, { target: { value: '0' } })
    expect(screen.getByText('aucune')).toBeTruthy()
    fireEvent.change(input, { target: { value: '8' } })
    expect(screen.getByText('8 s')).toBeTruthy()
    fireEvent.pointerUp(input)
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { motion_min_seconds: 8 }))
    // Relâcher sans avoir bougé n’envoie rien de plus.
    fireEvent.keyUp(input)
    expect(m.saveSetting).toHaveBeenCalledTimes(1)
  })

  it('la cadence du direct : « toutes » à 25, envoyée au relâchement, clavier compris', async () => {
    m.saveSetting.mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    await loaded()
    const input = slider('Direct 4K · PC · voliere-exterieur')
    fireEvent.change(input, { target: { value: '12' } })
    expect(screen.getByText('12 images/s')).toBeTruthy()
    fireEvent.keyUp(input)
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { live_fps: 12 }))
    await waitFor(() => expect(screen.getAllByText('12 images/s').length).toBeGreaterThan(0))
  })

  it('un curseur dont l’enregistrement échoue revient à la valeur gardée', async () => {
    m.saveSetting.mockRejectedValue(new Error('x'))
    await loaded()
    const input = slider('Direct léger · PC · voliere-exterieur')
    release(input, '3')
    expect(await screen.findByText(SAVE_ERROR)).toBeTruthy()
    await waitFor(() => expect(slider('Direct léger · PC · voliere-exterieur').value).toBe('10'))
  })
})

describe('page invité', () => {
  const GUEST_FPS = 'Images par seconde (Chez Matou) · voliere-exterieur'

  it('le curseur est envoyé au relâchement s’il a changé', async () => {
    m.saveSetting.mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    await loaded()
    const input = slider(GUEST_FPS)
    fireEvent.change(input, { target: { value: '8' } })
    expect(screen.getByText('8 images/s')).toBeTruthy()
    fireEvent.pointerUp(input)
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { guest_fps: 8 }))
    await waitFor(() => expect(slider(GUEST_FPS).value).toBe('8'))
  })

  it('le curseur se relâche aussi au clavier', async () => {
    m.saveSetting.mockImplementation(async (name, patch) => camera({ camera: name, ...patch }))
    await loaded()
    fireEvent.change(slider(GUEST_FPS), { target: { value: '6' } })
    fireEvent.keyUp(slider(GUEST_FPS))
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('voliere-exterieur', { guest_fps: 6 }))
  })

  it('relâché sans changement : rien n’est envoyé ; en cas d’échec il revient à la valeur gardée', async () => {
    await loaded()
    release(slider(GUEST_FPS), '2')
    expect(m.saveSetting).not.toHaveBeenCalled()
    m.saveSetting.mockRejectedValue(new Error('x'))
    release(slider(GUEST_FPS), '9')
    expect(await screen.findByText(SAVE_ERROR)).toBeTruthy()
    await waitFor(() => expect(slider(GUEST_FPS).value).toBe('2'))
  })
})

describe('la caméra du salon', () => {
  const salon = (patch: Partial<CameraSetting> = {}) => camera({ camera: 'salon', ...patch })

  it('seulement la sensibilité, la durée minimale et l’orientation : ni clips, ni pluie, ni cadence', async () => {
    m.fetchSettings.mockResolvedValue([salon()])
    await loaded()
    expect(slider('Sensibilité du mouvement · salon')).toBeTruthy()
    expect(slider('Durée minimale d’un mouvement · salon')).toBeTruthy()
    expect(tab('Orientation', 'Portrait')).toBeTruthy()
    expect(screen.queryByRole('tablist', { name: RAIN_GROUP })).toBeNull()
    expect(screen.queryByLabelText('Direct 4K · PC · salon')).toBeNull()
  })

  it('la sensibilité et la durée minimale sont envoyées au relâchement, seulement si elles ont changé', async () => {
    m.fetchSettings.mockResolvedValue([salon()])
    m.saveSetting.mockImplementation(async (name, patch) => salon({ camera: name, ...patch }))
    await loaded()
    const level = slider('Sensibilité du mouvement · salon')
    fireEvent.change(level, { target: { value: '5' } })
    expect(screen.getByText('très élevée')).toBeTruthy()
    fireEvent.pointerUp(level)
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('salon', { motion_sensitivity: 5 }))
    fireEvent.keyUp(level)
    const seconds = slider('Durée minimale d’un mouvement · salon')
    fireEvent.change(seconds, { target: { value: '0' } })
    expect(screen.getByText('aucune')).toBeTruthy()
    fireEvent.change(seconds, { target: { value: '8' } })
    fireEvent.pointerUp(seconds)
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('salon', { motion_min_seconds: 8 }))
    fireEvent.keyUp(seconds)
    expect(m.saveSetting).toHaveBeenCalledTimes(2)
  })

  it('l’orientation s’enregistre au clic', async () => {
    m.fetchSettings.mockResolvedValue([salon()])
    m.saveSetting.mockImplementation(async (name, patch) => salon({ camera: name, ...patch }))
    await loaded()
    fireEvent.click(tab('Orientation', 'Portrait'))
    await waitFor(() => expect(m.saveSetting).toHaveBeenCalledWith('salon', { orientation: 'portrait' }))
  })
})
