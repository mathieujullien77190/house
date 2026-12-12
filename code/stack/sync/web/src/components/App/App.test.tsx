import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import { bridge, docker, dockerGlobal, link, overview, specs } from '@/lib/fixtures'
import type { FilteredPage, Row, System } from '@/types'
import App from '@/components/App'

// Mermaid (chargé par l'onglet Documentation) ne dessine rien sous jsdom.
vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), render: vi.fn().mockResolvedValue({ svg: '<svg></svg>' }) } }))

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  fetchOverview: vi.fn(),
  fetchDocker: vi.fn(),
  fetchHue: vi.fn(),
  fetchNetwork: vi.fn(),
  fetchCameraEnergy: vi.fn(),
  fetchLampEnergy: vi.fn(),
  fetchMachineEnergy: vi.fn(),
  fetchAcEnergy: vi.fn(),
  fetchHeatingEnergy: vi.fn(),
  fetchRackEnergy: vi.fn(),
  fetchFridgeEnergy: vi.fn(),
  fetchDeskEnergy: vi.fn(),
  fetchWasherEnergy: vi.fn(),
  fetchTvEnergy: vi.fn(),
  fetchEnergySeries: vi.fn(),
  fetchSpecs: vi.fn(),
  fetchSystem: vi.fn(),
  fetchTable: vi.fn(),
  fetchClips: vi.fn(),
  fetchSettings: vi.fn(),
  fetchIntrusionAlert: vi.fn(),
  resetIntrusionAlert: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
}))
// Les rythmes de la page sont raccourcis pour que les essais n'attendent pas 15 s : le rafraîchissement toutes les 80 ms, les courbes toutes les 30 ms.
vi.mock('@/components/App/constants', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/components/App/constants')>()),
  REFRESH_MS: 80,
  LIVE_MS: 30,
}))
const m = vi.mocked(api)

const system = (patch: Partial<System> = {}): System => ({
  memory: { total: 1000, available: 400 },
  cpu: { percent: 42, threads: 2, load1: 0.5, perThread: [10, 20] },
  ...patch,
})
const tablePage = (items: Row[]): FilteredPage<Row> => ({ items, total: items.length, page: 0, size: 20, options: [] })

const matchMedia = (matches: boolean) => vi.stubGlobal('matchMedia', (query: string) => ({ matches, media: query }))
const wait = (ms: number) => act(async () => void (await new Promise((resolve) => setTimeout(resolve, ms))))
const deferred = <T,>() => {
  let resolve: (value: T) => void = () => undefined
  let reject: (error: unknown) => void = () => undefined
  const promise = new Promise<T>((done, fail) => ((resolve = done), (reject = fail)))
  return { promise, resolve, reject }
}

beforeEach(() => {
  vi.resetAllMocks()
  matchMedia(true)
  m.fetchOverview.mockResolvedValue(overview())
  m.fetchDocker.mockResolvedValue(docker())
  m.fetchHue.mockResolvedValue(bridge())
  m.fetchNetwork.mockResolvedValue([link()])
  m.fetchCameraEnergy.mockResolvedValue({ since: '2026-11-08T12:00:00.000Z', cameras: [{ camera: 'cam', kwh: 0.5, cost: 0.08, watts: 5, on: true, onSeconds: 11_100, onSince: '2026-11-30T12:00:00.000Z' }], total: { kwh: 0.5, cost: 0.08 } })
  m.fetchLampEnergy.mockResolvedValue({ since: '2026-11-08T12:00:00.000Z', lamps: [{ lamp: 'Spot', kwh: 0.25, cost: 0.04, watts: 2.5, on: false, onSeconds: null, onSince: null }], total: { kwh: 0.25, cost: 0.04 } })
  m.fetchAcEnergy.mockResolvedValue({ since: '2026-12-07T12:00:00.000Z', units: [{ unit: 'chambre-matou', name: 'Chambre Matou', kwh: 2, cost: 0.4, watts: 800, on: false, onSeconds: 0, onSince: '2026-12-07T12:00:00.000Z' }], total: { kwh: 2, cost: 0.4 } })
  m.fetchMachineEnergy.mockResolvedValue({ since: '2026-11-08T12:00:00.000Z', kwh: 0.75, cost: 0.12, watts: 12.5, on: true, onSeconds: 90, onSince: '2026-11-30T12:00:00.000Z' })
  m.fetchHeatingEnergy.mockResolvedValue({ since: '2026-11-20T12:00:00.000Z', kwh: 4, cost: 0.7, watts: 1800, on: true, onSeconds: 7200, onSince: '2026-11-20T12:00:00.000Z' })
  m.fetchRackEnergy.mockResolvedValue({ since: '2026-12-07T12:00:00.000Z', kwh: 1.5, cost: 0.3, watts: 60, on: true, onSeconds: 900, onSince: '2026-12-07T12:00:00.000Z', inside: { kwh: 0.5, cost: 0.1 } })
  m.fetchFridgeEnergy.mockResolvedValue({ since: null, kwh: 0, cost: 0, watts: null, on: null, onSeconds: null, onSince: null })
  m.fetchDeskEnergy.mockResolvedValue({ since: null, kwh: 0, cost: 0, watts: null, on: null, onSeconds: null, onSince: null })
  m.fetchWasherEnergy.mockResolvedValue({ since: null, kwh: 0, cost: 0, watts: null, on: null, onSeconds: null, onSince: null })
  m.fetchTvEnergy.mockResolvedValue({ since: null, kwh: 0, cost: 0, watts: null, on: null, onSeconds: null, onSince: null })
  m.fetchEnergySeries.mockResolvedValue({ points: [], runs: [] })
  m.fetchSpecs.mockResolvedValue(specs())
  m.fetchSystem.mockResolvedValue(system())
  m.fetchTable.mockResolvedValue(tablePage([{ id: 'e1', camera: 'cam', started_at: 5, clip_path: 'clips/cam/e1.mp4' }]))
  m.fetchClips.mockResolvedValue({ items: [], total: 0, page: 0, size: 20, options: [] })
  m.fetchSettings.mockResolvedValue([])
  m.fetchIntrusionAlert.mockResolvedValue({ since: null })
  m.resetIntrusionAlert.mockResolvedValue({ since: null })
  m.login.mockResolvedValue(undefined)
  m.logout.mockResolvedValue(undefined)
})

const tab = (name: string) => screen.getByRole('tab', { name })
const ready = async () => {
  render(<App />)
  await screen.findByRole('tab', { name: 'Base' })
}
const goTo = async (name: string) => {
  fireEvent.click(tab(name))
  await waitFor(() => expect(tab(name).getAttribute('aria-selected')).toBe('true'))
}
const locked = () => new api.ApiError(401, 'connexion requise')
const signIn = async () => {
  await screen.findByText('Entrez votre clé.')
  fireEvent.change(screen.getByLabelText('Clé secrète'), { target: { value: 'ma-cle' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrer' }))
}

describe('connexion', () => {
  it('sans session : le formulaire de la clé, puis la page une fois la clé acceptée', async () => {
    m.fetchOverview.mockRejectedValueOnce(locked())
    render(<App />)
    await signIn()
    expect(await screen.findByText('Base SQLite')).toBeTruthy()
    expect(m.login).toHaveBeenCalledWith('ma-cle')
  })

  it('une clé refusée : le message, et le formulaire reste', async () => {
    m.fetchOverview.mockRejectedValueOnce(locked())
    m.login.mockRejectedValueOnce(new api.ApiError(401, 'clé refusée'))
    render(<App />)
    await signIn()
    expect((await screen.findAllByText('clé refusée')).length).toBeGreaterThan(0)
    expect(screen.getByLabelText('Clé secrète')).toBeTruthy()
  })

  it('House Sync injoignable au départ : le formulaire revient avec le message (une erreur qui n’est pas une Error aussi)', async () => {
    m.fetchOverview.mockRejectedValueOnce(new Error('HTTP 500'))
    const { unmount } = render(<App />)
    expect((await screen.findAllByText('HTTP 500')).length).toBeGreaterThan(0)
    expect(screen.getByLabelText('Clé secrète')).toBeTruthy()
    unmount()
    m.fetchOverview.mockRejectedValueOnce('texte brut')
    render(<App />)
    expect((await screen.findAllByText('texte brut')).length).toBeGreaterThan(0)
  })

  it('Quitter ferme la session', async () => {
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Quitter' }))
    expect(await screen.findByText('Entrez votre clé.')).toBeTruthy()
    expect(m.logout).toHaveBeenCalled()
  })

  it('un chargement parti avant « Quitter » ne rouvre pas la page quand il finit', async () => {
    await ready()
    const pending = deferred<ReturnType<typeof overview>>()
    const calls = m.fetchOverview.mock.calls.length
    m.fetchOverview.mockReturnValueOnce(pending.promise)
    // attend que le rafraîchissement ait pris la promesse en attente (plutôt qu'un délai fixe, fragile sur une machine chargée)
    await waitFor(() => expect(m.fetchOverview.mock.calls.length).toBeGreaterThan(calls))
    fireEvent.click(screen.getByRole('button', { name: 'Quitter' }))
    await screen.findByText('Entrez votre clé.')
    await act(async () => pending.resolve(overview()))
    expect(screen.getByText('Entrez votre clé.')).toBeTruthy()
  })

  it('un chargement en échec parti avant « Quitter » est ignoré', async () => {
    await ready()
    const pending = deferred<ReturnType<typeof overview>>()
    const calls = m.fetchOverview.mock.calls.length
    m.fetchOverview.mockReturnValueOnce(pending.promise)
    // attend que le rafraîchissement ait pris la promesse en attente (plutôt qu'un délai fixe, fragile sur une machine chargée)
    await waitFor(() => expect(m.fetchOverview.mock.calls.length).toBeGreaterThan(calls))
    fireEvent.click(screen.getByRole('button', { name: 'Quitter' }))
    await screen.findByText('Entrez votre clé.')
    await act(async () => pending.reject(new Error('tard')))
    expect(screen.queryByText('tard')).toBeNull()
  })

  it('un chargement de l’onglet Machine parti avant « Quitter » est ignoré', async () => {
    await ready()
    const pending = deferred<ReturnType<typeof overview>>()
    m.fetchOverview.mockReturnValue(pending.promise)
    fireEvent.click(tab('Machine'))
    fireEvent.click(screen.getByRole('button', { name: 'Quitter' }))
    await screen.findByText('Entrez votre clé.')
    await act(async () => pending.resolve(overview()))
    expect(screen.getByText('Entrez votre clé.')).toBeTruthy()
  })

  it('un chargement Docker parti avant « Quitter » est ignoré', async () => {
    await ready()
    const pendingDocker = deferred<ReturnType<typeof docker>>()
    m.fetchDocker.mockReturnValue(pendingDocker.promise)
    fireEvent.click(tab('Docker'))
    fireEvent.click(screen.getByRole('button', { name: 'Quitter' }))
    await screen.findByText('Entrez votre clé.')
    await act(async () => pendingDocker.resolve(docker()))
    expect(screen.getByText('Entrez votre clé.')).toBeTruthy()
  })
})

describe('rafraîchissement', () => {
  it('la page affichée est relue à intervalle régulier ; une session expirée ramène au formulaire', async () => {
    await ready()
    const calls = m.fetchOverview.mock.calls.length
    await wait(250)
    expect(m.fetchOverview.mock.calls.length).toBeGreaterThan(calls)
    m.fetchOverview.mockRejectedValue(locked())
    expect(await screen.findByText('Entrez votre clé.')).toBeTruthy()
  })

  it('une erreur passagère garde la page affichée, avec le message', async () => {
    await ready()
    m.fetchOverview.mockRejectedValue(new Error('coupure'))
    expect((await screen.findAllByText('coupure')).length).toBeGreaterThan(0)
    expect(screen.getByText('Base SQLite')).toBeTruthy()
  })

  it('un média ouvert suspend le rafraîchissement ; Fermer le reprend', async () => {
    await ready()
    fireEvent.click(screen.getAllByRole('button', { name: /Déplier/ })[0] as HTMLElement)
    fireEvent.click(await screen.findByRole('button', { name: 'voir' }))
    expect(await screen.findByRole('button', { name: 'Fermer' })).toBeTruthy()
    await wait(150)
    const calls = m.fetchOverview.mock.calls.length
    await wait(300)
    expect(m.fetchOverview.mock.calls.length).toBe(calls)
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }))
    await wait(250)
    expect(m.fetchOverview.mock.calls.length).toBeGreaterThan(calls)
  })
})

describe('onglet Base et Disque', () => {
  it('Base : les tables de la base', async () => {
    await ready()
    expect(screen.getByText('events')).toBeTruthy()
    expect(m.fetchOverview).toHaveBeenLastCalledWith(false)
  })

  it('Base juste après une reconnexion : Chargement…, puis les tables', async () => {
    await ready()
    await goTo('Réglages')
    m.fetchOverview.mockRejectedValue(locked())
    await screen.findByText('Entrez votre clé.')
    m.fetchOverview.mockResolvedValue(overview())
    await signIn()
    await screen.findByRole('tab', { name: 'Base' })
    const pending = deferred<ReturnType<typeof overview>>()
    m.fetchOverview.mockReturnValue(pending.promise)
    fireEvent.click(tab('Base'))
    expect(await screen.findByText('Chargement…')).toBeTruthy()
    await act(async () => pending.resolve(overview()))
    expect(await screen.findByText('Base SQLite')).toBeTruthy()
  })

  it('Disque : la liste des clips du disque backup', async () => {
    await ready()
    await goTo('Disque')
    expect(await screen.findByText('Disque backup')).toBeTruthy()
    expect(m.fetchClips).toHaveBeenCalled()
  })
})

describe('onglet Machine', () => {
  it('montre caractéristiques, disque, réseau, pont, adresses (les prises Tapo comprises), courbes et camemberts', async () => {
    await ready()
    await goTo('Machine')
    expect(await screen.findByText('Caractéristiques')).toBeTruthy()
    expect(await screen.findByText('Place sur le disque')).toBeTruthy()
    expect(screen.getByText('Pont Hue')).toBeTruthy()
    expect(screen.getByText('Adresses IP de la maison')).toBeTruthy()
    expect(screen.getByText('En direct (2 dernières minutes)')).toBeTruthy()
    expect(screen.getByText('Prise TP-Link Tapo P110 (baie réseau, mesure)')).toBeTruthy()
    expect(screen.getByText('Processeur et mémoire (RAM)')).toBeTruthy()
    expect(m.fetchCameraEnergy).not.toHaveBeenCalled()
    expect(m.fetchOverview).toHaveBeenLastCalledWith(true)
  })

  it('chaque mesure qui manque est dite, le reste de la page marche', async () => {
    m.fetchSystem.mockRejectedValue(new Error('x'))
    m.fetchSpecs.mockRejectedValue(new Error('x'))
    m.fetchNetwork.mockRejectedValue(new Error('x'))
    m.fetchHue.mockRejectedValue(new Error('x'))
    await ready()
    m.fetchOverview.mockResolvedValue(overview({ total: 0, free: 0, reserved: 0 }))
    await goTo('Machine')
    expect(await screen.findByText('Caractéristiques indisponibles.')).toBeTruthy()
    expect(screen.getByText('Réseau indisponible.')).toBeTruthy()
    expect(screen.getAllByText('Mesure indisponible.')).toHaveLength(2)
    expect(screen.queryByText('Place sur le disque')).toBeNull()
    expect(screen.queryByText('Pont Hue')).toBeNull()
  })

  it('un pont Hue sans adresse n’est pas montré', async () => {
    m.fetchHue.mockResolvedValue(bridge({ configured: false }))
    await ready()
    await goTo('Machine')
    await screen.findByText('Caractéristiques')
    expect(screen.queryByText('Pont Hue')).toBeNull()
  })

  it('une session expirée pendant le chargement ramène au formulaire', async () => {
    await ready()
    m.fetchSystem.mockRejectedValue(locked())
    fireEvent.click(tab('Machine'))
    expect(await screen.findByText('Entrez votre clé.')).toBeTruthy()
  })

  it('les courbes en direct : une mesure à chaque tour, une mesure perdue attend la suivante', async () => {
    await ready()
    await goTo('Machine')
    await screen.findByText('Caractéristiques')
    m.fetchSystem.mockReset()
    m.fetchSystem.mockRejectedValueOnce(new Error('perdue')).mockResolvedValue(system({ cpu: { percent: 80, threads: 2, load1: 1, perThread: [70, 90] } }))
    await wait(200)
    expect(screen.getAllByText('80 %').length).toBeGreaterThan(0)
    expect(screen.getByText('Thread 1')).toBeTruthy()
  })

  it('une mesure qui arrive après le changement d’onglet est ignorée', async () => {
    await ready()
    await goTo('Machine')
    await screen.findByText('Caractéristiques')
    const pending = deferred<System>()
    m.fetchSystem.mockReset()
    m.fetchSystem.mockReturnValueOnce(pending.promise).mockResolvedValue(system())
    // le rafraîchissement de la page attend la vue d'ensemble avant de lire la mesure : il ne prend pas la promesse en attente à la place de la courbe en direct
    m.fetchOverview.mockReturnValue(new Promise(() => undefined))
    // assez long pour que la courbe en direct (30 ms ici) ait demandé la mesure en attente, même sur une machine lente
    await wait(250)
    fireEvent.click(tab('Docker'))
    await act(async () => pending.resolve(system({ cpu: { percent: 99, threads: 1, load1: 1, perThread: [99] } })))
    fireEvent.click(tab('Machine'))
    await screen.findByText('Caractéristiques')
    expect(screen.queryByText('99 %')).toBeNull()
  })

  it('sans processeur ni mémoire lus, les courbes affichent un tiret', async () => {
    m.fetchSystem.mockResolvedValue(system({ cpu: null, memory: null }))
    await ready()
    await goTo('Machine')
    await screen.findByText('Caractéristiques')
    expect(screen.getAllByText('—').length).toBeGreaterThan(1)
  })

  it('sur mobile, les caractéristiques commencent fermées', async () => {
    matchMedia(false)
    await ready()
    await goTo('Machine')
    const details = (await screen.findByText('Caractéristiques')).closest('details') as HTMLDetailsElement
    expect(details.open).toBe(false)
  })

  it('sur bureau, elles commencent ouvertes', async () => {
    await ready()
    await goTo('Machine')
    const details = (await screen.findByText('Caractéristiques')).closest('details') as HTMLDetailsElement
    expect(details.open).toBe(true)
  })
})

describe('onglet Consommation', () => {
  const live = () => ['Baie réseau (prise)', 'Chauffage volière (prise)', 'Pompe à chaleur (entrée principale)', 'Total en direct (en VA : ÷ 0,81, comparable au Linky)'].map((label) => screen.getByText(label).parentElement?.firstElementChild?.textContent)

  it('les puissances mesurées en direct, le graphique et le tableau par appareil, sans relire la vue d’ensemble', async () => {
    await ready()
    const calls = m.fetchOverview.mock.calls.length
    await goTo('Consommation')
    expect(await screen.findByText('Consommation par appareil')).toBeTruthy()
    await waitFor(() => expect(live()).toEqual(['60 W', `${(1800).toLocaleString('fr-FR')} W`, '800 W', `${(2689).toLocaleString('fr-FR')} W`]))
    expect(screen.getByText('Consommation dans le temps')).toBeTruthy()
    expect(m.fetchEnergySeries).toHaveBeenCalled()
    // Le tableau : la baie mesurée (qui contient le mini PC et les caméras), les lampes, le chauffage, les pompes à chaleur.
    expect(screen.getByRole('button', { name: /Baie réseau \(mesurée\)/, expanded: false })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Lampes Hue/, expanded: false })).toBeTruthy()
    expect(screen.getByText('Chauffage (prise volière)')).toBeTruthy()
    expect(screen.getByText('2,00 kWh · 0,40 €')).toBeTruthy()
    expect(screen.queryByText('Mini PC (processeur seul)')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Baie réseau \(mesurée\)/, expanded: false }))
    expect(screen.getByText('Mini PC (processeur seul)')).toBeTruthy()
    expect(m.fetchOverview.mock.calls.length).toBe(calls)
  })

  it('chaque source qui manque est dite : aucune puissance en direct, pas de tableau', async () => {
    m.fetchCameraEnergy.mockRejectedValue(new Error('x'))
    m.fetchLampEnergy.mockRejectedValue(new Error('x'))
    m.fetchMachineEnergy.mockRejectedValue(new Error('x'))
    m.fetchHeatingEnergy.mockRejectedValue(new Error('x'))
    m.fetchAcEnergy.mockRejectedValue(new Error('x'))
    m.fetchRackEnergy.mockRejectedValue(new Error('x'))
    m.fetchFridgeEnergy.mockRejectedValue(new Error('x'))
    m.fetchDeskEnergy.mockRejectedValue(new Error('x'))
    m.fetchWasherEnergy.mockRejectedValue(new Error('x'))
    m.fetchTvEnergy.mockRejectedValue(new Error('x'))
    await ready()
    await goTo('Consommation')
    expect(await screen.findByText('Consommation électrique indisponible.')).toBeTruthy()
    expect(live()).toEqual(['— W', '— W', '— W', '26 W'])
  })

  it('le frigo mesuré a son chiffre en direct', async () => {
    m.fetchFridgeEnergy.mockResolvedValue({ since: '2026-12-08T10:00:00.000Z', kwh: 0.5, cost: 0.1, watts: 62, on: true, onSeconds: 900, onSince: '2026-12-08T10:00:00.000Z' })
    await ready()
    await goTo('Consommation')
    expect(await screen.findByText('Frigo (prise)')).toBeTruthy()
  })

  it('une session expirée pendant le chargement ramène au formulaire', async () => {
    await ready()
    m.fetchRackEnergy.mockRejectedValue(locked())
    fireEvent.click(tab('Consommation'))
    expect(await screen.findByText('Entrez votre clé.')).toBeTruthy()
  })

  it('un chargement parti avant « Quitter » est ignoré', async () => {
    await ready()
    const pending = deferred<Awaited<ReturnType<typeof api.fetchRackEnergy>>>()
    m.fetchRackEnergy.mockReturnValue(pending.promise)
    fireEvent.click(tab('Consommation'))
    fireEvent.click(screen.getByRole('button', { name: 'Quitter' }))
    await screen.findByText('Entrez votre clé.')
    await act(async () => pending.resolve({ since: null, kwh: 0, cost: 0, watts: 60, on: true, onSeconds: null, onSince: null }))
    expect(screen.getByText('Entrez votre clé.')).toBeTruthy()
  })
})

describe('onglet Docker', () => {
  it('conteneurs, configuration globale et docker-compose.yml', async () => {
    await ready()
    await goTo('Docker')
    expect(await screen.findByText('Configuration globale')).toBeTruthy()
    expect(screen.getByText('docker-compose.yml')).toBeTruthy()
    expect(screen.getByText('house-sync')).toBeTruthy()
    expect(screen.getByText('house-api')).toBeTruthy()
    expect(screen.getByText('Réglages (.env)')).toBeTruthy()
  })

  it('service de l’hôte absent : la note le dit, sans configuration ni conteneurs', async () => {
    m.fetchDocker.mockResolvedValue(docker({ serviceAvailable: false, containers: [], global: null, compose: null }))
    await ready()
    await goTo('Docker')
    expect(await screen.findByText(/le service house-docker de l’hôte ne répond pas/)).toBeTruthy()
    expect(screen.queryByText('Configuration globale')).toBeNull()
    expect(screen.queryByText('docker-compose.yml')).toBeNull()
    expect(screen.queryByText('Conteneurs')).toBeNull()
  })

  it('une lecture Docker en échec : seulement la note', async () => {
    m.fetchDocker.mockRejectedValue(new Error('x'))
    await ready()
    await goTo('Docker')
    expect(await screen.findByText(/Lu par un service de l’hôte/)).toBeTruthy()
    expect(screen.queryByText('Conteneurs')).toBeNull()
  })

  it('une configuration globale sans le reste du moteur', async () => {
    m.fetchDocker.mockResolvedValue(docker({ global: dockerGlobal({ version: null }), compose: null }))
    await ready()
    await goTo('Docker')
    expect(await screen.findByText('Configuration globale')).toBeTruthy()
  })
})

describe('onglet Réglages', () => {
  it('affiche les réglages et ne relit que la session', async () => {
    await ready()
    await goTo('Réglages')
    expect(await screen.findByText('Allumage au coucher du soleil')).toBeTruthy()
    expect(screen.getAllByText('Invité').length).toBeGreaterThan(0)
    await waitFor(() => expect(m.fetchOverview).toHaveBeenLastCalledWith(false))
  })
})

describe('alerte d’intrusion', () => {
  it('une intrusion non remise à zéro rougit la page ; le bouton des réglages la remet à zéro', async () => {
    m.fetchIntrusionAlert.mockResolvedValue({ since: 1_700_000_000 })
    await ready()
    await waitFor(() => expect(document.documentElement.hasAttribute('data-intrusion')).toBe(true))
    await goTo('Réglages')
    fireEvent.click(await screen.findByText('Alerte d’intrusion'))
    fireEvent.click(await screen.findByRole('button', { name: 'Remettre le fond à zéro' }))
    await waitFor(() => expect(m.resetIntrusionAlert).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(document.documentElement.hasAttribute('data-intrusion')).toBe(false))
  })
})

describe('onglet Documentation', () => {
  it('s’ouvre depuis la barre et montre le sommaire, sans autre lecture que la session', async () => {
    await ready()
    await goTo('Documentation')
    expect(await screen.findByRole('navigation', { name: 'Sommaire' })).toBeTruthy()
    await waitFor(() => expect(m.fetchOverview).toHaveBeenLastCalledWith(false))
  })

  it('une adresse #doc/<page> ouvre directement l’onglet, à cette page', async () => {
    window.history.replaceState(null, '', '#doc/1-vue-ensemble/reseau')
    await ready()
    expect(await screen.findByRole('button', { name: 'Réseau et adresses', current: 'page' })).toBeTruthy()
    window.history.replaceState(null, '', '#')
  })

  it('au rechargement de la page, l’adresse #doc/<page> est retirée et la page revient à Base', async () => {
    window.history.replaceState(null, '', '#doc/1-vue-ensemble/reseau')
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type: 'reload' } as unknown as PerformanceEntry])
    await ready()
    expect(tab('Base').getAttribute('aria-selected')).toBe('true')
    expect(window.location.hash).toBe('')
    expect(await screen.findByText('Base SQLite')).toBeTruthy()
  })
})
