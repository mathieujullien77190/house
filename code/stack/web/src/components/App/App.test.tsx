import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import type { Camera, EventRow } from '@/types'
import * as api from '@/lib/api'
import App from './App'

/* eslint-disable @typescript-eslint/no-explicit-any -- états simulés des hooks */
const h = vi.hoisted(() => ({
  house: {} as any,
  mobile: false,
  unread: 0,
  unreadArgs: [] as unknown[],
  read: { isRead: () => false, markRead: () => undefined } as any,
  card: null as any,
  mosaic: null as any,
  mounts: 0,
  ai: null as any,
}))

vi.mock('@/lib/useHouse', () => ({ useHouse: () => h.house }))
vi.mock('@/lib/api', () => ({ fetchSavedEvents: vi.fn(), fetchClaudeEvents: vi.fn(), fetchEvents: vi.fn() }))
vi.mock('@/lib/useMobile', () => ({ useMobile: () => h.mobile }))
vi.mock('@/lib/useReadClips', () => ({ useReadClips: () => h.read }))
vi.mock('@/lib/useAiUnread', () => ({
  useAiUnread: (...args: unknown[]) => {
    h.unreadArgs = args
    return h.unread
  },
}))
vi.mock('@/components/Lights', () => ({
  default: () => <div data-testid="lights" />,
}))
vi.mock('@/components/Weather', () => ({ default: () => <div data-testid="weather" /> }))
vi.mock('@/components/Home', () => ({
  default: (p: any) => (
    <div data-testid="home">
      {p.apiKey}
      <button onClick={() => p.onOpenCamera('voliere-interieur')}>home camera</button>
      <button onClick={() => p.onOpenCamera('fantome')}>home fantôme</button>
      <button onClick={() => p.onOpenCamera('voliere-interieur', 'e1')}>home warning</button>
    </div>
  ),
}))
vi.mock('@/components/SavedClips', () => ({ default: () => <div data-testid="saved-clips" /> }))
vi.mock('@/components/ClaudeClips', () => ({ default: () => <div data-testid="claude-clips" /> }))
vi.mock('@/components/ShuttersPanel', () => ({ default: () => <div data-testid="shutters" /> }))
vi.mock('@/components/AcPanel', () => ({ default: () => <div data-testid="ac" /> }))
vi.mock('@/components/PlugPanel', () => ({ default: () => <div data-testid="plug" /> }))
vi.mock('@/components/BoxPanel', () => ({ default: () => <div data-testid="box" /> }))
vi.mock('@/components/GuestPanel', () => ({ default: () => <div data-testid="guest" /> }))
vi.mock('@/components/AiChat', () => ({
  default: (p: any) => {
    h.ai = p
    return <div data-testid="ai">{p.focusInput}</div>
  },
}))
vi.mock('@/components/TvPanel', () => ({
  default: (p: { onBack?: () => void }) => (
    <div data-testid="tv">{p.onBack ? <button onClick={p.onBack}>retour tv</button> : null}</div>
  ),
}))
vi.mock('@/components/CameraCard', () => {
  const CardMock = (p: any) => {
    h.card = p
    // Un compteur de montages : une caméra différente doit recréer l'écran (la `key` de App).
    useState(() => ++h.mounts)
    return (
      <div data-testid="card">
        {p.camera.name}
        {p.onBack ? <button onClick={p.onBack}>retour carte</button> : null}
      </div>
    )
  }
  return { default: CardMock }
})
vi.mock('@/components/CameraMosaic', () => ({
  default: (p: any) => {
    h.mosaic = p
    return (
      <div data-testid="mosaic">
        <button onClick={() => p.onOpen('voliere-interieur')}>ouvrir</button>
        <button onClick={() => p.onOpen('voliere-interieur', 'e1')}>ouvrir clip</button>
        <button onClick={() => p.onOpen('fantome')}>ouvrir fantôme</button>
      </div>
    )
  },
}))

const cam = (name: string): Camera => ({ name, orientation: 'landscape' })
const ready = (over: Record<string, unknown> = {}) => ({
  status: 'ready',
  message: '',
  key: 'k',
  cameras: [cam('voliere-interieur'), cam('voliere-exterieur')],
  events: [
    { id: 'e1', camera: 'voliere-interieur' },
    { id: 'e2', camera: 'voliere-exterieur' },
  ] as EventRow[],
  connect: vi.fn(),
  forget: vi.fn(),
  ...over,
})

beforeEach(() => {
  h.house = ready()
  h.mobile = false
  h.mounts = 0
  h.unread = 0
  h.ai = null
  h.read = { isRead: () => false, markRead: vi.fn() }
})

const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }))
/** Le bouton rond de Claude (grand écran, en bas à droite) : le seul qui dit si la fenêtre est ouverte. */
const fab = () => screen.getAllByRole('button', { name: /^Claude/ }).find((button) => button.hasAttribute('aria-expanded')) as HTMLElement
/** Le bouton de Claude dans la barre (téléphone). */
const barButton = () => screen.getAllByRole('button', { name: /^Claude/ }).find((button) => !button.hasAttribute('aria-expanded')) as HTMLElement
const openAi = () => fireEvent.click(fab())

describe('App : clé', () => {
  it('verrouillée : le formulaire de la clé et le message', () => {
    h.house = ready({ status: 'locked', message: '' })
    const { container } = render(<App />)
    expect(screen.getByText('Entrez votre clé.')).toBeInTheDocument()
    expect(container.querySelector('input[type=password]')).not.toBeNull()
    expect(screen.queryByRole('tablist')).toBeNull()
  })
  it('vérification en cours', () => {
    h.house = ready({ status: 'checking' })
    const { container } = render(<App />)
    expect(screen.getByText('Vérification de la clé…')).toBeInTheDocument()
    expect(container.querySelector('input')).toBeDisabled()
  })
  it('un message d’erreur remplace l’état', () => {
    h.house = ready({ status: 'locked', message: 'clé refusée' })
    render(<App />)
    expect(screen.getAllByText('clé refusée').length).toBeGreaterThan(0)
    expect(screen.queryByText('Entrez votre clé.')).toBeNull()
  })
  it('envoie la clé saisie', () => {
    h.house = ready({ status: 'locked' })
    const { container } = render(<App />)
    const input = container.querySelector('input') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'abc' } })
    fireEvent.submit(container.querySelector('form') as HTMLFormElement)
    expect(h.house.connect).toHaveBeenCalledWith('abc')
  })
})

describe('App : en-tête', () => {
  it('la météo est dans la barre du haut, une fois la clé acceptée', () => {
    render(<App />)
    expect(screen.getByTestId('weather')).toBeInTheDocument()
  })
})

describe('App : barre', () => {
  it('le titre rafraîchit la page (qui s’ouvre sur Home)', () => {
    const reload = vi.fn()
    const original = window.location
    Object.defineProperty(window, 'location', { value: { ...original, reload }, configurable: true })
    try {
      render(<App />)
      fireEvent.click(screen.getByRole('button', { name: 'House' }))
      expect(reload).toHaveBeenCalledTimes(1)
    } finally {
      Object.defineProperty(window, 'location', { value: original, configurable: true })
    }
  })
  it('plus de bouton des notifications', () => {
    render(<App />)
    expect(screen.queryByRole('button', { name: /otifications/ })).toBeNull()
  })
})

describe('App : la fenêtre de Claude', () => {
  it('le bouton rond l’ouvre et la ferme ; le bouton de la barre aussi ; la croix et Échap la ferment', () => {
    render(<App />)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fab()).toHaveAttribute('aria-expanded', 'false')
    expect(h.unreadArgs).toEqual(['k', true, false])
    openAi()
    expect(screen.getByRole('dialog', { name: 'Claude' })).toContainElement(screen.getByTestId('ai'))
    expect(fab()).toHaveAttribute('aria-expanded', 'true')
    // ouverte, tout est vu
    expect(h.unreadArgs).toEqual(['k', true, true])
    expect(h.ai.apiKey).toBe('k')
    openAi()
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(barButton())
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    act(() => h.ai.onClose())
    expect(screen.queryByRole('dialog')).toBeNull()
    openAi()
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })
  it('la pastille des messages pas vus, sur les deux boutons', () => {
    h.unread = 3
    render(<App />)
    expect(fab()).toHaveAccessibleName('Claude (3)')
    expect(fab()).toHaveTextContent('3')
    expect(barButton()).toHaveAccessibleName('Claude (3)')
    expect(barButton()).toHaveTextContent('3')
  })
  it('pas de bouton de Claude sans clé', () => {
    h.house = ready({ status: 'locked' })
    render(<App />)
    expect(screen.queryByRole('button', { name: /^Claude/ })).toBeNull()
    expect(h.unreadArgs[1]).toBe(false)
  })
})

describe('App : le thème', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
  })
  it('clair par défaut ; le bouton de la barre bascule en sombre puis revient, et le dit à la page', () => {
    render(<App />)
    expect(document.documentElement.dataset.theme).toBe('light')
    fireEvent.click(screen.getByRole('button', { name: 'Passer en thème sombre' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.getByRole('button', { name: 'Passer en thème clair' })).toHaveTextContent('☀️')
    fireEvent.click(screen.getByRole('button', { name: 'Passer en thème clair' }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(screen.getByRole('button', { name: 'Passer en thème sombre' })).toHaveTextContent('🌙')
  })
  it('le bouton du thème est à côté de celui de Claude, dans la barre', () => {
    render(<App />)
    expect(screen.getByRole('button', { name: 'Passer en thème sombre' }).parentElement).toBe(barButton().parentElement?.parentElement)
  })
})

describe('App : barre sur téléphone', () => {
  it('le bouton de Claude est dans la barre, à gauche du sandwich', () => {
    h.mobile = true
    render(<App />)
    const claude = barButton().parentElement as HTMLElement
    const burger = screen.getByRole('button', { name: 'Menu' })
    expect(claude.parentElement).toBe(burger.parentElement)
    fireEvent.click(burger)
    // il n'est pas répété dans le menu
    expect(within(screen.getByRole('navigation')).queryByRole('button', { name: /^Claude/ })).toBeNull()
  })
})

describe('App : onglets', () => {
  it('s’ouvre sur Home, sans onglet Test, puis l’onglet Caméras montre la mosaïque', () => {
    render(<App />)
    expect(screen.getByRole('tab', { name: 'Home' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('tab', { name: 'Test' })).toBeNull()
    expect(screen.getByTestId('home')).toHaveTextContent('k')
    expect((screen.getByTestId('home').parentElement as HTMLElement).hidden).toBe(false)
    expect(screen.queryByTestId('mosaic')).toBeNull()
    tab('Caméras')
    expect(screen.getByTestId('mosaic')).toBeInTheDocument()
    // Sous la mosaïque : les clips sauvegardés, puis ceux repérés par Claude.
    expect(screen.getByTestId('saved-clips')).toBeInTheDocument()
    expect(screen.getByTestId('claude-clips')).toBeInTheDocument()
  })
  it('sans caméra : un message', () => {
    h.house = ready({ cameras: [] })
    render(<App />)
    tab('Caméras')
    expect(screen.getByText(/Aucune caméra/)).toBeInTheDocument()
  })
  it.each([
    ['Home', 'home'],
    ['Lumière', 'lights'],
    ['Volet', 'shutters'],
    ['Clim', 'ac'],
    ['Prise', 'plug'],
    ['Box', 'box'],
  ])('l’onglet %s', (name, id) => {
    render(<App />)
    tab(name)
    expect(screen.getByTestId(id)).toBeInTheDocument()
    expect(screen.queryByTestId('mosaic')).toBeNull()
  })

  it('la Home reste montée (cachée) quand on change d’onglet : la vue 3D garde sa scène', () => {
    render(<App />)
    tab('Home')
    const home = screen.getByTestId('home')
    expect((home.parentElement as HTMLElement).hidden).toBe(false)
    tab('Lumière')
    // le même élément, seulement caché
    expect(screen.getByTestId('home')).toBe(home)
    expect((home.parentElement as HTMLElement).hidden).toBe(true)
    tab('Home')
    expect(screen.getByTestId('home')).toBe(home)
    expect((home.parentElement as HTMLElement).hidden).toBe(false)
  })

  it('une caméra cliquée dans la Home s’ouvre dans l’onglet Caméras ; inconnue, c’est la mosaïque', () => {
    render(<App />)
    fireEvent.click(screen.getByText('home camera'))
    expect(screen.getByRole('tab', { name: 'Caméras' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('card')).toHaveTextContent('voliere-interieur')
    expect(h.card.initialEventId).toBeUndefined()
    tab('Home')
    fireEvent.click(screen.getByText('home fantôme'))
    expect(screen.getByRole('tab', { name: 'Caméras' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('mosaic')).toBeInTheDocument()
  })

  it('un warning de mouvement cliqué dans la Home ouvre la caméra sur son clip', () => {
    render(<App />)
    fireEvent.click(screen.getByText('home warning'))
    expect(screen.getByRole('tab', { name: 'Caméras' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByTestId('card')).toHaveTextContent('voliere-interieur')
    expect(h.card.initialEventId).toBe('e1')
  })

  it('l’onglet Page invité', () => {
    render(<App />)
    tab('Page invité')
    expect(screen.getByTestId('guest')).toBeInTheDocument()
  })

  it('l’onglet Box TV garde la barre sur ordinateur', () => {
    render(<App />)
    tab('Box TV')
    expect(screen.getByTestId('tv')).toBeInTheDocument()
    expect(screen.queryByText('retour tv')).toBeNull()
  })

  it('ouvrir une caméra : retour à la mosaïque, clip choisi', () => {
    render(<App />)
    tab('Caméras')
    fireEvent.click(screen.getByText('ouvrir clip'))
    expect(screen.getByTestId('card')).toHaveTextContent('voliere-interieur')
    expect(h.card.initialEventId).toBe('e1')
    expect(h.card.events.map((e: EventRow) => e.id)).toEqual(['e1'])
    expect(h.card.onRead).toBe(h.read.markRead)
    fireEvent.click(screen.getByRole('button', { name: '← Toutes les caméras' }))
    expect(screen.getByTestId('mosaic')).toBeInTheDocument()
  })
  it('un clip sauvegardé trop ancien pour les événements récents : lu avec les clips sauvegardés avant d’ouvrir la page', async () => {
    const old = { id: 'vieux', camera: 'voliere-interieur', clip: '/clips/vieux' } as EventRow
    vi.mocked(api.fetchSavedEvents).mockResolvedValue([old])
    render(<App />)
    tab('Caméras')
    act(() => h.mosaic.onOpen('voliere-interieur', 'vieux'))
    await act(async () => undefined)
    expect(api.fetchSavedEvents).toHaveBeenCalledWith('k')
    expect(screen.getByTestId('card')).toHaveTextContent('voliere-interieur')
    expect(h.card.initialEventId).toBe('vieux')
    // le clip ancien s'ajoute aux événements récents de la caméra
    expect(h.card.events.map((e: EventRow) => e.id).sort()).toEqual(['e1', 'vieux'])
  })
  it('un clip repéré par Claude, ni récent ni sauvegardé : lu avec les clips repérés avant d’ouvrir la page', async () => {
    const spotted = { id: 'repere', camera: 'voliere-interieur', clip: '/clips/repere' } as EventRow
    vi.mocked(api.fetchSavedEvents).mockResolvedValue([])
    vi.mocked(api.fetchClaudeEvents).mockResolvedValue([spotted])
    render(<App />)
    tab('Caméras')
    act(() => h.mosaic.onOpen('voliere-interieur', 'repere'))
    await act(async () => undefined)
    expect(api.fetchClaudeEvents).toHaveBeenCalledWith('k')
    expect(h.card.initialEventId).toBe('repere')
    expect(h.card.events.map((e: EventRow) => e.id).sort()).toEqual(['e1', 'repere'])
  })
  it('un clip introuvable ou une lecture refusée : la page s’ouvre quand même', async () => {
    vi.mocked(api.fetchSavedEvents).mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('x'))
    vi.mocked(api.fetchClaudeEvents).mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('x'))
    render(<App />)
    tab('Caméras')
    act(() => h.mosaic.onOpen('voliere-interieur', 'inconnu'))
    await act(async () => undefined)
    expect(screen.getByTestId('card')).toHaveTextContent('voliere-interieur')
    expect(h.card.events.map((e: EventRow) => e.id)).toEqual(['e1'])
    fireEvent.click(screen.getByRole('button', { name: '← Toutes les caméras' }))
    act(() => h.mosaic.onOpen('voliere-interieur', 'inconnu'))
    await act(async () => undefined)
    expect(screen.getByTestId('card')).toHaveTextContent('voliere-interieur')
  })
  it('plus d’onglet IA ; les liens de Claude ouvrent une page ou la caméra (un clip ancien cherché autour de son instant)', async () => {
    const old = { id: 'ancien', camera: 'voliere-interieur', clip: '/clips/ancien' } as EventRow
    vi.mocked(api.fetchSavedEvents).mockResolvedValue([])
    vi.mocked(api.fetchClaudeEvents).mockResolvedValue([])
    vi.mocked(api.fetchEvents).mockResolvedValueOnce([old]).mockRejectedValueOnce(new Error('x'))
    render(<App />)
    expect(screen.queryByRole('tab', { name: 'IA' })).toBeNull()
    openAi()
    expect(screen.getByTestId('ai')).toHaveTextContent('0')
    act(() => h.ai.onTab('lights'))
    expect(screen.getByTestId('lights')).toBeInTheDocument()
    // sur grand écran, la fenêtre reste ouverte par-dessus la page
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    act(() => h.ai.onOpenCamera('voliere-interieur', 'ancien', 5000))
    await act(async () => undefined)
    expect(api.fetchEvents).toHaveBeenCalledWith('k', { camera: 'voliere-interieur', from: 4400, to: 5600 })
    expect(screen.getByRole('tab', { name: 'Caméras' })).toHaveAttribute('aria-selected', 'true')
    expect(h.card.initialEventId).toBe('ancien')
    expect(h.card.initialCursor).toBe(5000)
    expect(h.card.events.map((e: EventRow) => e.id).sort()).toEqual(['ancien', 'e1'])
    // introuvable autour de son instant : la page s'ouvre quand même
    fireEvent.click(screen.getByRole('button', { name: '← Toutes les caméras' }))
    act(() => h.ai.onOpenCamera('voliere-interieur', 'perdu', 5000))
    await act(async () => undefined)
    expect(screen.getByTestId('card')).toHaveTextContent('voliere-interieur')
    expect(h.card.events.map((e: EventRow) => e.id)).toEqual(['e1'])
  })
  it('le bouton de Claude d’une caméra ouvre la fenêtre par-dessus la caméra, le champ prêt', () => {
    render(<App />)
    tab('Caméras')
    fireEvent.click(screen.getByText('ouvrir'))
    act(() => h.card.onAskAi())
    expect(screen.getByTestId('ai')).toHaveTextContent('1')
    expect(screen.getByTestId('card')).toBeInTheDocument()
    act(() => h.card.onAskAi())
    expect(screen.getByTestId('ai')).toHaveTextContent('2')
  })
  it('ouvrir sans clip, puis une caméra qui n’existe plus : la mosaïque', () => {
    render(<App />)
    tab('Caméras')
    fireEvent.click(screen.getByText('ouvrir'))
    expect(h.card.initialEventId).toBeUndefined()
    fireEvent.click(screen.getByRole('button', { name: '← Toutes les caméras' }))
    fireEvent.click(screen.getByText('ouvrir fantôme'))
    expect(screen.getByTestId('mosaic')).toBeInTheDocument()
  })
})

describe('App : repères de caméras', () => {
  it('le détail reçoit les autres caméras et de quoi en ouvrir une ; une autre caméra recrée l’écran', () => {
    render(<App />)
    tab('Caméras')
    fireEvent.click(screen.getByText('ouvrir'))
    expect(h.card.others).toEqual(['voliere-exterieur'])
    expect(h.mounts).toBe(1)
    act(() => h.card.onOpenCamera('voliere-exterieur'))
    expect(screen.getByTestId('card')).toHaveTextContent('voliere-exterieur')
    expect(h.card.others).toEqual(['voliere-interieur'])
    expect(h.mounts).toBe(2)
  })
})

describe('App : téléphone', () => {
  beforeEach(() => {
    h.mobile = true
  })
  it('la vue d’une caméra prend l’écran, dans la page (Home reste montée) ; la croix ramène à la mosaïque', () => {
    render(<App />)
    const home = screen.getByTestId('home')
    tab('Caméras')
    fireEvent.click(screen.getByText('ouvrir'))
    expect(screen.getByTestId('card')).toHaveTextContent('voliere-interieur')
    expect(screen.queryByRole('button', { name: '← Toutes les caméras' })).toBeNull()
    expect(screen.queryByTestId('mosaic')).toBeNull()
    // la vue 3D n'est pas reconstruite en fermant la caméra
    expect(screen.getByTestId('home')).toBe(home)
    fireEvent.click(screen.getByRole('button', { name: 'retour carte' }))
    expect(screen.getByTestId('mosaic')).toBeInTheDocument()
  })
  it('la caméra suivante, dans l’ordre de la mosaïque, revient à la première après la dernière', () => {
    render(<App />)
    tab('Caméras')
    fireEvent.click(screen.getByText('ouvrir'))
    expect(h.card.next).toBe('voliere-exterieur')
    act(() => h.card.onOpenCamera('voliere-exterieur', 900, undefined, true))
    expect(h.card.next).toBe('voliere-interieur')
    expect(h.card.initialCursor).toBe(900)
    expect(h.card.initialSound).toBe(true)
  })
  it('un lien de Claude ferme la fenêtre pour montrer la page ou la caméra', () => {
    render(<App />)
    openAi()
    act(() => h.ai.onTab('lights'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByTestId('lights')).toBeInTheDocument()
    openAi()
    act(() => h.ai.onOpenCamera('voliere-interieur', undefined, 900))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByTestId('card')).toHaveTextContent('voliere-interieur')
  })
  it('l’écran de la caméra est recréé quand on en ouvre une autre', () => {
    render(<App />)
    tab('Caméras')
    fireEvent.click(screen.getByText('ouvrir'))
    expect(h.card.others).toEqual(['voliere-exterieur'])
    act(() => h.card.onOpenCamera('voliere-exterieur'))
    expect(h.mounts).toBe(2)
  })
  it('la Box TV est un écran à part, sans barre ; son retour ramène à Home', () => {
    render(<App />)
    tab('Box TV')
    expect(screen.queryByRole('tablist')).toBeNull()
    fireEvent.click(screen.getByText('retour tv'))
    expect(screen.getByTestId('home')).toBeInTheDocument()
  })
  it('l’onglet Lumière garde la barre et les onglets (la liste, sans carte)', () => {
    render(<App />)
    tab('Lumière')
    expect(screen.getByTestId('lights')).toBeInTheDocument()
    expect(screen.getAllByRole('tablist').length).toBeGreaterThan(0)
  })
  it('verrouillé, la page reste la page normale', () => {
    h.house = ready({ status: 'locked' })
    render(<App />)
    expect(screen.getByText('Entrez votre clé.')).toBeInTheDocument()
  })
})

describe('App : démo', () => {
  beforeEach(() => vi.stubEnv('VITE_DEMO', '1'))
  afterEach(() => vi.unstubAllEnvs())
  it('un bandeau et six pages (ni Box, ni Box TV, ni Page invité) ; pas de Claude', () => {
    render(<App />)
    expect(screen.getByText(/Démo : données fictives/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Le projet sur GitHub' })).toHaveAttribute('href', 'https://github.com/mathieujullien77190/house')
    for (const name of ['Home', 'Caméras', 'Lumière', 'Volet', 'Clim', 'Prise']) expect(screen.getByRole('tab', { name })).toBeInTheDocument()
    for (const name of ['Box', 'Box TV', 'Page invité']) expect(screen.queryByRole('tab', { name })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Claude/ })).toBeNull()
    expect(h.unreadArgs[1]).toBe(false)
    expect(screen.getByTestId('home')).toBeInTheDocument()
  })
  it('les pages s’ouvrent ; une caméra de la scène mène à la mosaïque, sans page de caméra', () => {
    render(<App />)
    tab('Lumière')
    expect(screen.getByTestId('lights')).toBeInTheDocument()
    tab('Home')
    fireEvent.click(screen.getByText('home camera'))
    expect(screen.getByTestId('mosaic')).toBeInTheDocument()
    expect(screen.queryByTestId('card')).toBeNull()
  })
  it('une vignette de la mosaïque reste sur la mosaïque', () => {
    render(<App />)
    tab('Caméras')
    fireEvent.click(screen.getByText('ouvrir'))
    fireEvent.click(screen.getByText('ouvrir clip'))
    expect(screen.getByTestId('mosaic')).toBeInTheDocument()
    expect(screen.queryByTestId('card')).toBeNull()
  })
  it('hors démo, pas de bandeau', () => {
    vi.stubEnv('VITE_DEMO', '')
    render(<App />)
    expect(screen.queryByText(/Démo : données fictives/)).toBeNull()
  })
})
