import { act, renderHook } from '@testing-library/react'
import * as THREE from 'three'
import type { BoxState, CameraPower, CameraRow, EventRow } from '@/types'
import { useBoxState, useCameraStates, useMotionKinds, usePageTheme, usePortStates, useSceneBindings } from './bindings'
import type { SceneState } from './bindings'
import type { SceneHandle } from './types'

const h = vi.hoisted(() => ({
  power: (() => Promise.resolve([])) as (key: string) => Promise<CameraPower[]>,
  events: (() => Promise.resolve([])) as (key: string) => Promise<EventRow[]>,
  live: (() => Promise.resolve([])) as (key: string) => Promise<CameraRow[]>,
  box: (() => Promise.reject(new Error('pas de box'))) as (key: string) => Promise<BoxState>,
}))
vi.mock('@/lib/api', () => ({ fetchPower: (key: string) => h.power(key), fetchEvents: (key: string) => h.events(key), fetchLive: (key: string) => h.live(key), fetchBox: (key: string) => h.box(key) }))

const event = (id: string, camera: string, label = 'motion'): EventRow => ({
  id,
  camera,
  label,
  started_at: 1,
  ended_at: 2,
  clip: `/clips/${id}`,
  clip_h264: null,
  clip_audio: null,
  clip_shapes: null,
  clip_started_at: null,
  saved: false,
  note: '',
  orientation: 'landscape',
})

const power = (camera: string, over: Partial<CameraPower>): CameraPower => ({ camera, port: 1, on: true, powered: true, watts: 4, streaming: true, ...over })

describe('useCameraStates', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('lit le switch : en marche (le flux suffit, même sans mesure), en démarrage, coupée ; relu toutes les 5 s', async () => {
    h.power = vi.fn(() =>
      Promise.resolve([power('a', {}), power('b', { streaming: false }), power('c', { powered: false, streaming: false }), power('d', { port: 0, powered: false })]),
    )
    const { result } = renderHook(() => useCameraStates('k'))
    expect(result.current).toBe('{}')
    await act(async () => {
      await Promise.resolve()
    })
    expect(JSON.parse(result.current)).toEqual({ a: 'on', b: 'starting', c: 'off', d: 'on' })
    expect(h.power).toHaveBeenCalledTimes(1)
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    expect(h.power).toHaveBeenCalledTimes(2)
  })
  it('une lecture ratée garde le dernier état', async () => {
    h.power = vi.fn().mockResolvedValueOnce([power('a', {})]).mockRejectedValue(new Error('non'))
    const { result } = renderHook(() => useCameraStates('k'))
    await act(async () => {
      await Promise.resolve()
    })
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    expect(JSON.parse(result.current)).toEqual({ a: 'on' })
  })
  it('démonté, il n’écrit plus et arrête sa minuterie', async () => {
    let answer: (list: CameraPower[]) => void = () => undefined
    h.power = vi.fn(() => new Promise<CameraPower[]>((resolve) => (answer = resolve)))
    const { result, unmount } = renderHook(() => useCameraStates('k'))
    unmount()
    await act(async () => {
      answer([power('a', {})])
    })
    expect(result.current).toBe('{}')
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('useMotionKinds', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('les warnings d’après les derniers événements, relus toutes les 5 s ; une lecture ratée garde le dernier état', async () => {
    h.events = vi.fn().mockResolvedValueOnce([event('e2', 'a', 'eyes'), event('e1', 'a')]).mockRejectedValue(new Error('non'))
    const { result } = renderHook(() => useMotionKinds('k'))
    expect(result.current).toBe('{}')
    await act(async () => {
      await Promise.resolve()
    })
    expect(JSON.parse(result.current)).toEqual({ a: { kind: 'eyes', id: 'e2' } })
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    expect(h.events).toHaveBeenCalledTimes(2)
    expect(JSON.parse(result.current)).toEqual({ a: { kind: 'eyes', id: 'e2' } })
  })
  it('une caméra dont le mode pluie ou vent s’applique n’a pas de warning ; une lecture ratée de /direct garde le dernier état connu', async () => {
    h.events = vi.fn(() => Promise.resolve([event('e2', 'b'), event('e1', 'a')]))
    const rain = (mode: CameraRow['rain']): CameraRow[] => [{ camera: 'a', url: '/a', orientation: 'landscape', rain: mode }]
    h.live = vi.fn().mockResolvedValueOnce(rain('wind')).mockRejectedValueOnce(new Error('non')).mockResolvedValue(rain('off'))
    const { result } = renderHook(() => useMotionKinds('k'))
    await act(async () => {
      await Promise.resolve()
    })
    expect(Object.keys(JSON.parse(result.current))).toEqual(['b'])
    // Lecture ratée : le vent s'applique toujours.
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    expect(Object.keys(JSON.parse(result.current))).toEqual(['b'])
    // Le mode ne s'applique plus : le warning revient.
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    expect(Object.keys(JSON.parse(result.current)).sort()).toEqual(['a', 'b'])
  })

  it('démonté, il n’écrit plus et arrête sa minuterie', async () => {
    let answer: (list: EventRow[]) => void = () => undefined
    let answerLive: (list: CameraRow[]) => void = () => undefined
    h.events = vi.fn(() => new Promise<EventRow[]>((resolve) => (answer = resolve)))
    h.live = vi.fn(() => new Promise<CameraRow[]>((resolve) => (answerLive = resolve)))
    const { result, unmount } = renderHook(() => useMotionKinds('k'))
    unmount()
    await act(async () => {
      answer([event('e1', 'a')])
      answerLive([])
    })
    expect(result.current).toBe('{}')
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('usePortStates', () => {
  it('un port par switch et par caméra : vrai si le switch l’alimente', async () => {
    h.power = vi.fn(() => Promise.resolve([power('voliere-interieur', { port: 3, powered: true }), power('inconnue', { port: 5, powered: false })]))
    const { result, unmount } = renderHook(() => usePortStates('k-ports'))
    await act(async () => {
      await Promise.resolve()
    })
    const states = JSON.parse(result.current) as Record<string, boolean>
    expect(Object.values(states)).toContain(true)
    expect(states['1:5']).toBe(false)
    unmount()
  })
})

describe('useBoxState', () => {
  it('rien avant la première lecture, puis la box lue', async () => {
    const box = { devices: [{ name: 'Freebox Player', signal: -58 }] } as unknown as BoxState
    h.box = vi.fn(() => Promise.resolve(box))
    const { result, unmount } = renderHook(() => useBoxState('k-box'))
    expect(result.current).toBeUndefined()
    await act(async () => {
      await Promise.resolve()
    })
    expect(h.box).toHaveBeenCalledWith('k-box')
    expect(result.current).toEqual(box)
    unmount()
  })
})

describe('usePageTheme', () => {
  afterEach(() => document.documentElement.removeAttribute('data-theme'))
  it('clair par défaut, puis suit l’attribut data-theme de la page', async () => {
    const { result, unmount } = renderHook(() => usePageTheme())
    expect(result.current).toBe('light')
    await act(async () => {
      document.documentElement.dataset.theme = 'dark'
      await Promise.resolve()
    })
    expect(result.current).toBe('dark')
    await act(async () => {
      document.documentElement.removeAttribute('data-theme')
      await Promise.resolve()
    })
    expect(result.current).toBe('light')
    unmount()
  })
  it('part du thème déjà posé', () => {
    document.documentElement.dataset.theme = 'dark'
    expect(renderHook(() => usePageTheme()).result.current).toBe('dark')
  })
})

/** Une scène factice : chaque pièce que les effets touchent est espionnée. */
const fakeScene = () => {
  const root = new THREE.Group()
  const plugLed = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())
  plugLed.userData.plugLed = true
  root.add(plugLed)
  const handle = {
    root,
    setDaylight: vi.fn(),
    lighting: { apply: vi.fn(), sources: vi.fn(() => []) },
    spill: { apply: vi.fn() },
    labels: { apply: vi.fn() },
    signals: { apply: vi.fn(), show: vi.fn() },
    ports: { apply: vi.fn() },
    cables: { apply: vi.fn() },
    reach: vi.fn(),
    cableEdit: vi.fn(),
    setSun: vi.fn(),
    warnings: { apply: vi.fn(), sprites: [] },
    invalidate: vi.fn(),
    tintLamps: vi.fn(),
    tintCameras: vi.fn(),
    tintDevices: vi.fn(),
    matrixTheme: vi.fn(),
  }
  return { handle, plugLed, ref: { current: handle as unknown as SceneHandle } }
}

const base = (): SceneState => ({
  lampsKey: '[]',
  closedKey: '{"cuisine":0}',
  acKey: '{"salon":true}',
  acTempsKey: '{"salon":21}',
  plugOn: true,
  matrixOn: false,
  light: 'day',
  sky: 0.5,
  animateUntil: { current: 0 },
  supported: true,
})

describe('useSceneBindings', () => {
  it('la scène suit la maison : lampes, jour, clims, caméras, thème, cercles et voyant du radiateur', () => {
    const { handle, plugLed, ref } = fakeScene()
    renderHook(() => useSceneBindings(ref, base(), '{"a":"on"}', 'dark', '{"a":{"kind":"motion","id":"e1"}}'))
    expect(handle.warnings.apply).toHaveBeenCalledWith({ a: { kind: 'motion', id: 'e1' } })
    expect(handle.lighting.apply).toHaveBeenCalledWith([], false)
    expect(handle.spill.apply).toHaveBeenCalledWith([], { cuisine: 0 })
    expect(handle.setDaylight).toHaveBeenCalledWith(1)
    expect(handle.labels.apply).toHaveBeenCalledWith({ salon: 21 }, { salon: true })
    // Sans signaux donnés : aucune barre.
    expect(handle.signals.apply).toHaveBeenCalledWith({}, { salon: true })
    expect(handle.setSun).toHaveBeenCalledWith(null)
    expect(handle.reach).toHaveBeenCalledWith({})
    expect(handle.ports.apply).toHaveBeenCalledWith({})
    expect(handle.cables.apply).toHaveBeenCalledWith([])
    expect(handle.cableEdit).toHaveBeenCalledWith(false)
    expect(handle.tintCameras).toHaveBeenCalledWith({ a: 'on' })
    expect(handle.matrixTheme).toHaveBeenCalledWith(false)
    expect(handle.tintDevices).toHaveBeenCalledWith({ salon: true, plug: true })
    expect(handle.invalidate).toHaveBeenCalledWith(true)
    expect((plugLed.material as THREE.MeshBasicMaterial).color.getHex()).toBe(0xff3b30)
  })
  it('les barres de signal WiFi suivent les clims, la prise et la box', () => {
    const { handle, ref } = fakeScene()
    renderHook(() => useSceneBindings(ref, { ...base(), signalsKey: '{"salon":-61,"plug":null}' }, '{}', 'light'))
    expect(handle.signals.apply).toHaveBeenCalledWith({ salon: -61, plug: null }, { salon: true })
    expect(handle.invalidate).toHaveBeenCalled()
  })
  it('« Heure actuelle » : le jour dosé par la clarté du ciel et la part de vitre découverte', () => {
    const { handle, ref } = fakeScene()
    renderHook(() => useSceneBindings(ref, { ...base(), light: 'now', sky: 0.5 }, '{}', 'light'))
    // Sans warnings donnés : aucun n'est montré.
    expect(handle.warnings.apply).toHaveBeenCalledWith({})
    // Aucun volet dans la scène factice : la part découverte est nulle.
    expect(handle.setDaylight).toHaveBeenLastCalledWith(0)
    expect(handle.matrixTheme).toHaveBeenCalledWith(true)
    // Le soleil à sa vraie place (sunAt absent : l'instant 0).
    expect(handle.setSun).toHaveBeenLastCalledWith(expect.anything())
  })
  it('les traits de la box, les voyants de port, les câbles et le mode édition suivent leur état', () => {
    const { handle, ref } = fakeScene()
    const state = { ...base(), reachKey: '{"salon":"on"}', portsKey: '{"1:3":true}', cablesKey: '[{"id":"c1","points":[]}]', cablesEditing: true }
    renderHook(() => useSceneBindings(ref, state, '{}', 'light'))
    expect(handle.reach).toHaveBeenCalledWith({ salon: 'on' })
    expect(handle.ports.apply).toHaveBeenCalledWith({ '1:3': true })
    expect(handle.cables.apply).toHaveBeenCalledWith([{ id: 'c1', points: [] }])
    expect(handle.cableEdit).toHaveBeenCalledWith(true)
  })
  it('le voyant du radiateur : gris éteint ou inconnu, en vue Matrix vert allumé et rouge éteint', () => {
    const { plugLed, ref } = fakeScene()
    const color = () => (plugLed.material as THREE.MeshBasicMaterial).color.getHex()
    const { rerender } = renderHook(({ state }) => useSceneBindings(ref, state, '{}', 'light'), { initialProps: { state: { ...base(), plugOn: false } as SceneState } })
    expect(color()).toBe(0x4a4640)
    rerender({ state: { ...base(), plugOn: null, matrixOn: true } })
    expect(color()).toBe(0xd43a2f)
    rerender({ state: { ...base(), plugOn: true, matrixOn: true } })
    expect(color()).toBe(0x2fd45a)
  })
  it('un changement de volet animé quand l’ordre vient d’être donné ici', () => {
    const { handle, ref } = fakeScene()
    renderHook(() => useSceneBindings(ref, { ...base(), animateUntil: { current: performance.now() + 10_000 } }, '{}', 'light'))
    expect(handle.setDaylight).toHaveBeenCalled()
  })
  it('sans scène (pas encore construite), rien ne se passe', () => {
    const ref = { current: null }
    expect(() => renderHook(() => useSceneBindings(ref, base(), '{}', 'dark'))).not.toThrow()
  })
})
