import * as THREE from 'three'
import { fakeContext2d, stubCanvasContext } from '@/test/canvas'
import { createMotionWarnings, createOpeningWarnings, WARNING_COLORS } from './warnings'

/** Une scène avec deux caméras (l'une marquée deux fois : un seul warning) et un objet qui n'en est pas une. */
const scene = () => {
  const root = new THREE.Group()
  root.position.set(1, 0, 0)
  const a = new THREE.Group()
  a.userData.camera = 'a'
  a.position.set(2, 3, 4)
  const again = new THREE.Group()
  again.userData.camera = 'a'
  const b = new THREE.Group()
  b.userData.camera = 'b'
  root.add(a, again, b, new THREE.Mesh())
  root.updateMatrixWorld(true)
  return root
}

describe('createMotionWarnings', () => {
  afterEach(() => vi.restoreAllMocks())

  it('un sprite caché au-dessus de chaque caméra, 50 cm plus haut, qui passe devant tout', () => {
    stubCanvasContext(fakeContext2d())
    const warnings = createMotionWarnings(scene())
    expect(warnings.sprites).toHaveLength(2)
    const [a] = warnings.sprites
    expect(a.position.toArray()).toEqual([2, 3.5, 4])
    expect(a.visible).toBe(false)
    expect((a.material as THREE.SpriteMaterial).depthTest).toBe(false)
  })

  it('apply : montre la couleur, cache une caméra absente, ne redessine pas un warning de même couleur', () => {
    const context = fakeContext2d()
    stubCanvasContext(context)
    const warnings = createMotionWarnings(scene())
    const [a, b] = warnings.sprites
    warnings.apply({ a: { kind: 'motion', id: 'e1' } })
    expect([a.visible, b.visible]).toEqual([true, false])
    expect(a.userData.warning).toEqual({ camera: 'a', id: 'e1' })
    expect(b.userData.warning).toBeUndefined()
    expect(context.fill).toHaveBeenCalledTimes(1)
    expect(context.fillText.mock.calls.map(([text]) => text)).toEqual(['!'])
    const map = (a.material as THREE.SpriteMaterial).map as THREE.CanvasTexture
    const version = map.version
    // Même couleur, autre clip : seul le clip change.
    warnings.apply({ a: { kind: 'motion', id: 'e2' } })
    expect(a.userData.warning).toEqual({ camera: 'a', id: 'e2' })
    expect(context.fill).toHaveBeenCalledTimes(1)
    expect(map.version).toBe(version)
    // Des yeux : redessiné en violet ; aucun nombre n'est écrit.
    warnings.apply({ a: { kind: 'eyes', id: 'e3' }, b: { kind: 'motion', id: 'f1' } })
    expect(context.fillText.mock.calls.map(([text]) => text)).toEqual(['!', '!', '!'])
    expect(context.arc).not.toHaveBeenCalled()
    expect(map.version).toBeGreaterThan(version)
    expect(b.visible).toBe(true)
    warnings.apply({})
    expect([a.visible, b.visible]).toEqual([false, false])
    expect(a.userData.warning).toBeUndefined()
  })

  it('les couleurs : rouge pour un clip repéré par Claude, violet pour des yeux, orange pour un mouvement', () => {
    expect(WARNING_COLORS).toEqual({ person: '#ef4444', bird: '#22d3ee', cat: '#facc15', animal: '#8b5a2b', other: '#e879f9', eyes: '#a855f7', motion: '#ff9a1f' })
  })

  it('sans contexte 2D, rien n’est dessiné mais le warning se montre', () => {
    stubCanvasContext(null)
    const warnings = createMotionWarnings(scene())
    warnings.apply({ b: { kind: 'eyes', id: 'x' } })
    expect(warnings.sprites[1].visible).toBe(true)
  })
})

describe('createOpeningWarnings', () => {
  afterEach(() => vi.restoreAllMocks())

  const house = () => {
    const root = new THREE.Group()
    root.position.set(1, 0, 0)
    const holder = new THREE.Group()
    holder.position.set(0, 1, 0)
    for (const [id, x] of [['porte', 2], ['salon', 5]] as const) {
      const sensor = new THREE.Group()
      sensor.userData.opening = id
      sensor.position.set(x, 1, 0)
      holder.add(sensor)
    }
    root.add(holder)
    return root
  }

  it('un warning rouge caché 40 cm au-dessus de chaque détecteur, vu à travers les murs ; `apply` ne montre que les emplacements donnés', () => {
    const context = fakeContext2d()
    stubCanvasContext(context)
    const root = house()
    const warnings = createOpeningWarnings(root)
    const sprites = root.children.filter((child) => (child as THREE.Sprite).isSprite) as THREE.Sprite[]
    expect(sprites).toHaveLength(2)
    expect(sprites[0].position.toArray()).toEqual([2, 2.4, 0])
    expect(sprites[0].material.depthTest).toBe(false)
    expect(context.fill).toHaveBeenCalledTimes(1)
    expect(sprites.map((sprite) => sprite.visible)).toEqual([false, false])
    warnings.apply(['salon'])
    expect(sprites.map((sprite) => sprite.visible)).toEqual([false, true])
    warnings.apply([])
    expect(sprites.map((sprite) => sprite.visible)).toEqual([false, false])
  })

  it('les détecteurs ouverts sont marqués (`userData.open`), les autres fermés', () => {
    const root = house()
    const warnings = createOpeningWarnings(root)
    const opened = () => root.children[0].children.map((sensor) => sensor.userData.open)
    warnings.open(['salon'])
    expect(opened()).toEqual([false, true])
    warnings.open([])
    expect(opened()).toEqual([false, false])
  })

  it('sans détecteur : rien n’est ajouté à la scène', () => {
    const root = new THREE.Group()
    const warnings = createOpeningWarnings(root)
    warnings.apply(['porte'])
    warnings.open(['porte'])
    expect(root.children).toHaveLength(0)
  })
})
