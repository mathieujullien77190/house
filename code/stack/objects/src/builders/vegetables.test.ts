import * as THREE from 'three'
import { stubCanvasContext } from '@/test/canvas'
import { instancedIn } from '@/test/batched'
import { seeded } from './primitives'
import { beanPlants, compostHeap, cornerVine, courgettePlant, hollyhock, lettuces, panelVine, raspberryCanes, rustPanel, slatScreen, strawberryPlants, tomatoPlants } from './vegetables'

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const meshes: THREE.Mesh[] = []
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh)
  })
  return meshes
}
const boundsOf = (root: THREE.Object3D): THREE.Box3 => new THREE.Box3().setFromObject(root)
const colorOf = (mesh: THREE.Mesh) => (mesh.material as THREE.MeshStandardMaterial).color.getHex()
/** Les copies des lots de ces teintes. */
const countOf = (root: THREE.Object3D, tints: number[]): number =>
  instancedIn(root)
    .filter((mesh) => tints.includes(colorOf(mesh)))
    .reduce((total, mesh) => total + mesh.count, 0)
/** Les teintes des lots qui ne portent pas d'ombre. */
const unshaded = (root: THREE.Object3D): number[] =>
  instancedIn(root)
    .filter((mesh) => mesh.userData.noShadow === true)
    .map(colorOf)
    .sort((a, b) => a - b)
const sorted = (tints: number[]) => [...tints].sort((a, b) => a - b)
/** La place de chaque copie : ce qui dit si deux dessins sont les mêmes. */
const layoutOf = (root: THREE.Object3D): number[] => instancedIn(root).flatMap((mesh) => [...mesh.instanceMatrix.array])

beforeEach(() => {
  stubCanvasContext(null)
})

describe('les plantes du potager', () => {
  it('le même tirage redonne la même plante, un autre la change', () => {
    for (const build of [beanPlants, courgettePlant, tomatoPlants, strawberryPlants, lettuces, cornerVine, panelVine, raspberryCanes, compostHeap, hollyhock]) {
      expect(layoutOf(build(seeded(3)))).toEqual(layoutOf(build(seeded(3))))
      expect(layoutOf(build(seeded(3)))).not.toEqual(layoutOf(build(seeded(4))))
    }
  })

  it('les haricots : une feuille par tronçon sur les deux pans, des gousses sans ombre', () => {
    const beans = beanPlants(seeded(271))
    expect(countOf(beans, [0x4f9a3f, 0x5cab48, 0x418436])).toBe(2 * 8 * 10)
    expect(unshaded(beans)).toEqual(sorted([0x8fbf5a, 0x7fb04e]))
    const bounds = boundsOf(beans)
    expect(bounds.min.x).toBeLessThan(0)
    expect(bounds.max.x).toBeGreaterThan(0)
  })

  it('la courgette : dix-huit feuilles, trois fleurs sans ombre et deux courgettes', () => {
    const plant = courgettePlant(seeded(271))
    expect(countOf(plant, [0x3f8436, 0x4a9340, 0x35752f])).toBe(18)
    expect(countOf(plant, [0xf2c531])).toBe(3)
    expect(unshaded(plant)).toEqual([0xf2c531])
    expect(meshesOf(plant).filter((mesh) => colorOf(mesh) === 0x2f5f2c)).toHaveLength(2)
  })

  it('les tomates : six pieds de treize feuilles et quatre tomates sans ombre', () => {
    const plants = tomatoPlants(seeded(271))
    const reds = [0xd23a2e, 0xc92f25, 0xe0542e, 0x7fae4a]
    expect(countOf(plants, [0x3f7f38, 0x4a8f42, 0x356f31])).toBe(6 * 13)
    expect(countOf(plants, reds)).toBe(6 * 4)
    for (const tint of unshaded(plants)) expect(reds).toContain(tint)
    expect(boundsOf(plants).max.y).toBeGreaterThan(1.4)
  })

  it('les fraisiers : dix-huit touffes basses, deux fraises chacune', () => {
    const plants = strawberryPlants(seeded(271))
    expect(countOf(plants, [0x3f8436, 0x4c9442, 0x35752f])).toBe(18 * 4)
    expect(countOf(plants, [0xd62f3a, 0xc4242f])).toBe(18 * 2)
    expect(unshaded(plants)).toEqual(sorted([0xd62f3a, 0xc4242f]))
    expect(boundsOf(plants).max.y).toBeLessThan(0.1)
  })

  it('les salades : quinze rosettes de onze feuilles', () => {
    expect(countOf(lettuces(seeded(271)), [0x9ccb52, 0x78b445, 0x5f9e3a, 0x8f3d3c])).toBe(15 * 11)
  })

  it('la vigne en équerre : feuilles et grappes, à la hauteur de la crête et du pied voulus', () => {
    const vine = cornerVine(seeded(251))
    expect(countOf(vine, [0x4f8f3a, 0x5c9e42, 0x3f7a34])).toBe(150)
    expect(countOf(vine, [0x4a2a5e, 0x3a2350, 0x5b3470])).toBe(7 * 9)
    expect(unshaded(vine)).toEqual(sorted([0x4a2a5e, 0x3a2350, 0x5b3470]))
    expect(boundsOf(vine).min.y).toBeCloseTo(0, 1)
    const raised = boundsOf(cornerVine(seeded(251), { crest: 2.5, foot: 0.4 }))
    expect(raised.max.y - boundsOf(vine).max.y).toBeCloseTo(0.78, 1)
    expect(raised.min.y).toBeCloseTo(0.4, 1)
  })

  it('la vigne sur panneau : à la largeur et à la hauteur voulues', () => {
    const vine = panelVine(seeded(251))
    expect(countOf(vine, [0x4f8f3a, 0x5c9e42, 0x3f7a34])).toBe(130)
    expect(countOf(vine, [0x4a2a5e, 0x3a2350, 0x5b3470])).toBe(8 * 9)
    const size = boundsOf(panelVine(seeded(251), { long: 2, tall: 1.2 })).getSize(new THREE.Vector3())
    expect(size.x).toBeLessThan(boundsOf(vine).getSize(new THREE.Vector3()).x)
    expect(boundsOf(panelVine(seeded(251), { tall: 1.2 })).max.y).toBeLessThan(boundsOf(vine).max.y)
  })

  it('les framboisiers : 34 cannes, dans la longueur et la largeur de la rangée', () => {
    const row = raspberryCanes(seeded(263))
    expect(countOf(row, [0x4f8f3a, 0x5c9e42, 0x3f7a34])).toBe(34 * 7)
    expect(countOf(row, [0xc0263a])).toBe(34 * 3)
    expect(unshaded(row)).toEqual([0xc0263a])
    const small = boundsOf(raspberryCanes(seeded(263), { long: 1, wide: 0.1 })).getSize(new THREE.Vector3())
    const size = boundsOf(row).getSize(new THREE.Vector3())
    expect(small.x).toBeLessThan(size.x)
    expect(small.z).toBeLessThan(size.z)
  })

  it('le compost : trois bosses et des débris sans ombre, à la largeur voulue', () => {
    const heap = compostHeap(seeded(251))
    expect(meshesOf(heap).filter((mesh) => !(mesh as THREE.InstancedMesh).isInstancedMesh)).toHaveLength(3)
    expect(countOf(heap, [0xb9a070, 0x6f8f45, 0x8a6a45])).toBe(28)
    expect(unshaded(heap)).toEqual(sorted([0xb9a070, 0x6f8f45, 0x8a6a45]))
    expect(boundsOf(compostHeap(seeded(251), { wide: 1 })).max.x).toBeGreaterThan(boundsOf(heap).max.x)
  })

  it('la rose trémière : trois hampes, leurs fleurs sans ombre, la plus haute à 3 m', () => {
    const plant = hollyhock(seeded(251))
    const pinks = [0xe0608e, 0xd24a7c, 0xf08fb0]
    expect(countOf(plant, [0x4f8f3a, 0x5c9e42])).toBe(3 * 5)
    expect(countOf(plant, pinks)).toBe(15 + 13 + 11)
    expect(unshaded(plant)).toEqual(sorted(pinks))
    expect(boundsOf(plant).max.y).toBeCloseTo(3, 1)
  })
})

describe('les claustras et les treillis', () => {
  it('le claustra le long de x : deux poteaux et des lattes jusqu’en haut', () => {
    const wood = new THREE.MeshStandardMaterial()
    const screen = slatScreen([-1, 0], [1, 0], wood, 0.5, 1)
    const [one, two, ...slats] = screen.children as THREE.Mesh[]
    expect([one.position.x, two.position.x]).toEqual([-1, 1])
    expect(slats).toHaveLength(15)
    for (const part of meshesOf(screen)) expect(part.material).toBe(wood)
    expect((slats[0].geometry as THREE.BoxGeometry).parameters).toMatchObject({ width: 2, depth: 0.02 })
    expect(boundsOf(screen).min.y).toBeCloseTo(0.5)
    expect(boundsOf(screen).max.y).toBeCloseTo(1.5)
  })

  it('le long de z, en bois veiné et haut de 1,80 m par défaut', () => {
    const screen = slatScreen([0, -2], [0, 0])
    const slat = screen.children[2] as THREE.Mesh
    expect((slat.geometry as THREE.BoxGeometry).parameters).toMatchObject({ width: 0.02, depth: 2 })
    expect([slat.position.x, slat.position.z]).toEqual([0.045, -1])
    expect((slat.material as THREE.MeshStandardMaterial).map).not.toBeNull()
    expect(boundsOf(screen).max.y).toBeCloseTo(1.8)
  })

  it('le panneau rouillé : debout le long de x, à la taille voulue', () => {
    const size = boundsOf(rustPanel()).getSize(new THREE.Vector3())
    expect(size.x).toBeCloseTo(3, 1)
    expect(size.y).toBeCloseTo(1.8, 1)
    expect(size.z).toBeLessThan(0.05)
    expect(boundsOf(rustPanel({ long: 2, tall: 1 })).getSize(new THREE.Vector3()).x).toBeCloseTo(2, 1)
  })
})
