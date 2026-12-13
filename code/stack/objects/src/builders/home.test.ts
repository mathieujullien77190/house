import * as THREE from 'three'
import { stubCanvasContext } from '@/test/canvas'
import { bistroTable, pantryBox, pantryJar, plushFish, pouf, rolledTowel, spiceJars, television, tvStand, wallClock } from './home'
import { decorMaterials } from './materials'

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const meshes: THREE.Mesh[] = []
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh)
  })
  return meshes
}
const materialOf = (mesh: THREE.Object3D) => (mesh as THREE.Mesh).material as THREE.MeshStandardMaterial
const colorsOf = (root: THREE.Object3D): number[] => meshesOf(root).map((mesh) => materialOf(mesh).color.getHex())
const sizeOf = (root: THREE.Object3D): THREE.Vector3 => new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3())

beforeEach(() => {
  stubCanvasContext(null)
})

describe('les petits meubles et objets', () => {
  it('la serviette roulée : 32 cm de long, 15 de haut, 20 de profondeur', () => {
    const size = sizeOf(rolledTowel())
    expect([size.x, size.y, size.z]).toEqual([expect.closeTo(0.32), expect.closeTo(0.15), expect.closeTo(0.2)])
    expect(sizeOf(rolledTowel({ long: 0.5 })).x).toBeCloseTo(0.5)
    expect(colorsOf(rolledTowel({ color: 0x112233 }))).toEqual([0x112233])
  })

  it('la table de bistrot : plateau, fût, trois pieds et deux sets', () => {
    const m = decorMaterials()
    const meshes = meshesOf(bistroTable(m))
    expect(meshes).toHaveLength(7)
    expect(meshes[0].material).toBe(m.woodOld)
    expect(meshes.filter((mesh) => mesh.material === m.metal)).toHaveLength(4)
    expect(meshes.filter((mesh) => materialOf(mesh).color.getHex() === 0x8c9096).map((mesh) => mesh.position.x)).toEqual([-0.19, 0.19])
    expect(meshesOf(bistroTable())).toHaveLength(7)
  })

  it('le bocal : un couvercle d’inox, un autre au choix, ou aucun', () => {
    expect(colorsOf(pantryJar({ color: 0x112233 }))).toEqual([0x112233, 0xb9bcc0])
    const lid = new THREE.MeshStandardMaterial()
    expect(meshesOf(pantryJar({ lid }))[1].material).toBe(lid)
    expect(meshesOf(pantryJar({ lid: null }))).toHaveLength(1)
    expect(sizeOf(pantryJar({ tall: 0.3, lid: null })).y).toBeCloseTo(0.3)
  })

  it('la boîte du cellier et les pots à épices, rangés autour du milieu', () => {
    expect(sizeOf(pantryBox({ tall: 0.25 })).y).toBeCloseTo(0.25)
    expect(colorsOf(pantryBox())).toEqual([0xc98a4a])
    expect(spiceJars().children).toHaveLength(17)
    expect(spiceJars({ count: 3, gap: 0.1 }).children.map((jar) => jar.position.x)).toEqual([expect.closeTo(-0.1), 0, expect.closeTo(0.1)])
  })

  it('le meuble télé : 1,75 m sur quatre pieds, trois portes de deux carreaux', () => {
    const m = decorMaterials()
    const stand = tvStand(m)
    expect(sizeOf(stand).x).toBeCloseTo(1.75)
    expect(new THREE.Box3().setFromObject(stand).min.y).toBeCloseTo(0)
    expect(meshesOf(stand).filter((mesh) => mesh.material === m.glass)).toHaveLength(6)
    expect(meshesOf(stand).filter((mesh) => mesh.material === m.wickerDark)).toHaveLength(12)
    expect(meshesOf(tvStand())).toHaveLength(meshesOf(stand).length)
  })

  it('la télé : son cadre et sa dalle, à la largeur et aux teintes voulues', () => {
    const frame = new THREE.MeshStandardMaterial()
    const set = television({ width: 1, frame, screen: 0x112233 })
    expect(materialOf(set.children[0])).toBe(frame)
    expect(materialOf(set.children[1]).color.getHex()).toBe(0x112233)
    expect(sizeOf(set).x).toBeCloseTo(1)
    expect(colorsOf(television())).toEqual([0x15171a, 0x101317])
  })

  it('le pouf tressé et la peluche jaune', () => {
    const m = decorMaterials()
    expect(meshesOf(pouf(m)).map((mesh) => mesh.material)).toEqual([m.wicker, m.wickerDark])
    expect(meshesOf(pouf())).toHaveLength(2)
    const fish = meshesOf(plushFish(m))
    expect(fish.filter((mesh) => mesh.material === m.white)).toHaveLength(2)
    expect(fish.filter((mesh) => mesh.material === m.black)).toHaveLength(2)
    expect(fish.filter((mesh) => materialOf(mesh).color.getHex() === 0xf2dc1e)).toHaveLength(5)
    expect(colorsOf(plushFish(undefined, { color: 0x112233 }))).toContain(0x112233)
  })

  it('la pendule : un cadran à douze repères, deux aiguilles à 10 h 10 en derniers enfants', () => {
    const [wood, hands, clock] = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()]
    const plain = wallClock({ wood, hands, clock })
    expect(plain.children).toHaveLength(17)
    expect(materialOf(plain.children[0])).toBe(clock)
    expect(materialOf(plain.children[1])).toBe(wood)
    expect(meshesOf(plain).filter((mesh) => mesh.material === hands)).toHaveLength(14)
    const [hour, minute] = plain.children.slice(-2)
    expect([hour.rotation.z, minute.rotation.z]).toEqual([expect.closeTo(THREE.MathUtils.degToRad(-305)), expect.closeTo(THREE.MathUtils.degToRad(-60))])
    expect(plain.children[2].rotation.y).toBe(0)
    expect(hour.position.z).toBeGreaterThan(0)
  })

  it('la pendule au cadran imprimé n’a pas de repères ; tournée vers -z, tout passe derrière', () => {
    const face = new THREE.MeshStandardMaterial()
    const back = wallClock({}, { face, front: -1 })
    expect(back.children).toHaveLength(5)
    expect(materialOf(back.children[2])).toBe(face)
    expect(back.children[2].rotation.y).toBe(Math.PI)
    for (const part of back.children) expect(part.position.z).toBeLessThan(0)
    expect(back.children[3].rotation.z).toBeCloseTo(THREE.MathUtils.degToRad(305))
  })
})
