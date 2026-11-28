import * as THREE from 'three'
import { createSwitchBlink } from './blink'

const led = (rank: number | undefined): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ color: 0x35d06a }))
  if (rank !== undefined) mesh.userData.blink = rank
  return mesh
}
const colorOf = (mesh: THREE.Mesh) => (mesh.material as THREE.MeshBasicMaterial).color.getHex()

describe('createSwitchBlink', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(performance, 'now').mockImplementation(() => Date.now())
  })
  afterEach(() => vi.useRealTimers())

  it('un voyant de lien (rang pair) s’éteint un instant, un voyant d’activité (rang impair) papillote, et une image est redemandée', () => {
    const root = new THREE.Group()
    const [link, activity, other] = [led(0), led(1), led(undefined)]
    root.add(link, activity, other)
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const invalidate = vi.fn()
    createSwitchBlink(root, () => true, invalidate)
    // Premier tour : tous les voyants basculent (éteints) ; l'activité rallume dans 60 ms, le lien dans 100 ms.
    vi.advanceTimersByTime(60)
    expect(colorOf(link)).toBe(0x1c2a1e)
    expect(colorOf(activity)).toBe(0x1c2a1e)
    expect(colorOf(other)).toBe(0x35d06a)
    expect(invalidate).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(60)
    expect(colorOf(activity)).toBe(0xf2c531)
    expect(colorOf(link)).toBe(0x1c2a1e)
    vi.advanceTimersByTime(60)
    expect(colorOf(link)).toBe(0x35d06a)
    expect(invalidate.mock.calls.length).toBeGreaterThan(1)
  })
  it('rien ne change ni ne redemande d’image hors de l’écran', () => {
    const root = new THREE.Group()
    const mesh = led(0)
    root.add(mesh)
    const invalidate = vi.fn()
    createSwitchBlink(root, () => false, invalidate)
    vi.advanceTimersByTime(1000)
    expect(colorOf(mesh)).toBe(0x35d06a)
    expect(invalidate).not.toHaveBeenCalled()
  })
  it('sans voyant dans la scène : aucune image redemandée', () => {
    const invalidate = vi.fn()
    createSwitchBlink(new THREE.Group(), () => true, invalidate)
    vi.advanceTimersByTime(1000)
    expect(invalidate).not.toHaveBeenCalled()
  })
  it('un voyant dont l’heure n’est pas venue ne change pas ; dispose arrête le minuteur', () => {
    const root = new THREE.Group()
    const mesh = led(0)
    root.add(mesh)
    vi.spyOn(Math, 'random').mockReturnValue(1)
    const invalidate = vi.fn()
    const blink = createSwitchBlink(root, () => true, invalidate)
    vi.advanceTimersByTime(60)
    expect(invalidate).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(60)
    expect(invalidate).toHaveBeenCalledTimes(1)
    blink.dispose()
    vi.advanceTimersByTime(10_000)
    expect(invalidate).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })
})
