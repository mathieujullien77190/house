import * as THREE from 'three'
import { fakeContext2d, stubCanvasContext } from '@/test/canvas'
import { LOOKS } from './looks'
import { buildBird } from './model'

const meshesOf = (root: THREE.Object3D) => {
  const meshes: THREE.Mesh[] = []
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh)
  })
  return meshes
}

describe('buildBird : le corps commun (le pic épeiche)', () => {
  it('un corps peint, une tête, un bec, deux ailes, une queue, deux pattes à quatre doigts ; aucune ombre portée', () => {
    stubCanvasContext(null)
    const model = buildBird('woodpecker')
    expect(model.wings.map((wing) => wing.userData.side)).toEqual([1, -1])
    expect(model.legs).toHaveLength(2)
    expect(model.legs.every((leg) => leg.toes.length === 4)).toBe(true)
    expect(model.tail.children).toHaveLength(LOOKS.woodpecker.tail.feathers.length)
    expect(meshesOf(model.bird).every((mesh) => !mesh.castShadow)).toBe(true)
    const size = new THREE.Box3().setFromObject(model.bird).getSize(new THREE.Vector3())
    expect(size.x).toBeGreaterThan(4)
    expect(model.tip.x).toBeLessThan(0)
    expect(() => model.setEye(0)).not.toThrow()
  })

  it('l’œil n’est repeint que quand il change, par huitièmes', () => {
    const context = fakeContext2d()
    stubCanvasContext(context)
    const model = buildBird('woodpecker')
    context.ellipse.mockClear()
    model.setEye(1.01)
    expect(context.ellipse).not.toHaveBeenCalled()
    model.setEye(0)
    expect(context.ellipse).toHaveBeenCalledTimes(2)
    expect(context.ellipse.mock.calls[1][3]).toBe(2.5)
  })

  it('le cou tord la tête et les sommets ; sans changement, rien n’est recalculé', () => {
    stubCanvasContext(null)
    const model = buildBird('woodpecker')
    const skin = meshesOf(model.body)[0].geometry.getAttribute('position') as THREE.BufferAttribute
    const before = Float32Array.from(skin.array)
    model.turnHead(0, 0)
    expect(skin.version).toBe(0)
    model.turnHead(0.5, 0.2)
    expect(skin.version).toBe(1)
    expect(Float32Array.from(skin.array)).not.toEqual(before)
    expect(model.head.rotation.y).toBe(0.5)
    model.turnHead(0.5, 0.2)
    expect(skin.version).toBe(1)
    model.turnHead(0.5, 0.4)
    expect(skin.version).toBe(2)
  })

  it('une autre allure du même corps : bec au bout arrondi, sans huppe ni trait, ailes à barres', () => {
    const context = fakeContext2d()
    stubCanvasContext(context)
    const plain = meshesOf(buildBird('woodpecker').bird).length
    const kept = LOOKS.woodpecker
    LOOKS.woodpecker = { ...kept, line: null, crest: null, beak: { ...kept.beak, blunt: 0.1 }, wing: { base: 0, stripes: 0xffffff } }
    try {
      context.stroke.mockClear()
      context.fill.mockClear()
      const model = buildBird('woodpecker')
      expect(context.stroke).not.toHaveBeenCalled()
      // Les taches, l'œil (deux disques) et les deux barres de l'aile.
      expect(context.fill).toHaveBeenCalledTimes(kept.patches.length + 4)
      // Une boule au bout de chaque moitié du bec, à la place de la huppe.
      expect(meshesOf(model.bird)).toHaveLength(plain + 2 - 1)
    } finally {
      LOOKS.woodpecker = kept
    }
  })
})
