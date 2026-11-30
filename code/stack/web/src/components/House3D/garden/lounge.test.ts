import * as THREE from 'three'
import { DECK, GRASS } from './constants'
import { SITE } from './layout'
import { lounge } from './lounge'

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const meshes: THREE.Mesh[] = []
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh)
  })
  return meshes
}

describe('lounge', () => {
  const build = () => {
    const group = new THREE.Group()
    lounge(group)
    return group.children[0] as THREE.Group
  }

  it('posé sur la terrasse en ipé, au droit du laurier, à 3 m de son bord côté cage, 20 % plus petit : un canapé, une table basse et deux fauteuils', () => {
    const set = build()
    expect(set.position.toArray()).toEqual([SITE.treeX, DECK.top, SITE.cageZ1 - 0.4 - 3])
    expect(set.scale.toArray()).toEqual([0.8, 0.8, 0.8])
    expect(set.children).toHaveLength(4)
    const [sofa, low, left, right] = set.children
    // Le canapé : trois places (une assise à lattes, quatre pieds, l'arceau de corde d'un seul maillage, deux coussins par place).
    expect(meshesOf(sofa)).toHaveLength(12)
    expect((meshesOf(sofa)[0].geometry as THREE.BoxGeometry).parameters.width).toBeCloseTo(3 * 0.6 + 0.12)
    // Les fauteuils : une place.
    for (const chair of [left, right]) {
      expect(meshesOf(chair)).toHaveLength(8)
      expect((meshesOf(chair)[0].geometry as THREE.BoxGeometry).parameters.width).toBeCloseTo(0.6 + 0.12)
    }
    // La table basse : un plateau de seize lattes, son cadre et ses quatre pieds de métal, un peu en retrait.
    expect(meshesOf(low)).toHaveLength(25)
    expect(low.position.z).toBe(0.5)
  })

  it('le canapé tourne le dos à la cage ; les fauteuils se font face aux deux bouts de la table', () => {
    const [sofa, , left, right] = build().children
    const frontOf = (seat: THREE.Object3D) => new THREE.Vector3(0, 0, 1).applyEuler(seat.rotation)
    // La cage est du côté des z croissants : le canapé, devant elle, regarde vers −z (le jardin).
    expect(sofa.position.z).toBe(1.4)
    expect(frontOf(sofa).z).toBeCloseTo(-1)
    expect(left.position.x).toBe(-1.25)
    expect(right.position.x).toBe(1.25)
    expect(frontOf(left).x).toBeCloseTo(1)
    expect(frontOf(right).x).toBeCloseTo(-1)
  })

  it('métal crème, corde, lattes claires et coussins beiges : quatre matériaux pour tout le salon', () => {
    const meshes = meshesOf(build())
    expect(meshes).toHaveLength(53)
    const colors = new Map<THREE.Material, number>()
    for (const mesh of meshes) colors.set(mesh.material as THREE.Material, (colors.get(mesh.material as THREE.Material) ?? 0) + 1)
    // Trois arceaux de corde (un par siège), vingt et une lattes, dix coussins (deux par place), le reste en métal.
    expect([...colors.values()].sort((a, b) => a - b)).toEqual([3, 10, 19, 21])
    // Les coussins de dossier sont un peu inclinés.
    expect(meshes.filter((mesh) => mesh.rotation.x === -0.14)).toHaveLength(5)
  })

  it('la moustiquaire : quatre chevrons de pin qui traversent la terrasse jusqu’au sol et montent 2 m au-dessus, un voile qui pend entre eux, fendu côté maison', () => {
    const group = new THREE.Group()
    lounge(group)
    const [, ...rest] = group.children as THREE.Mesh[]
    const posts = rest.filter((mesh) => mesh.geometry.type === 'BoxGeometry')
    expect(posts).toHaveLength(4)
    const top = DECK.top + 2
    for (const post of posts) {
      expect((post.geometry as THREE.BoxGeometry).parameters).toMatchObject({ width: 0.06, depth: 0.06 })
      const bounds = new THREE.Box3().setFromObject(post)
      expect(bounds.max.y).toBeCloseTo(top)
      expect(bounds.min.y).toBeCloseTo(GRASS - 0.1)
    }
    // Le voile : le dessus, trois côtés pleins, et le côté maison en deux pans ; un seul matériau blanc presque transparent, vu des deux côtés.
    const sheets = rest.filter((mesh) => mesh.geometry.type === 'PlaneGeometry')
    expect(sheets).toHaveLength(6)
    const veil = sheets[0].material as THREE.MeshStandardMaterial
    expect(sheets.every((sheet) => sheet.material === veil)).toBe(true)
    expect([veil.transparent, veil.opacity, veil.side, veil.depthWrite]).toEqual([true, 0.22, THREE.DoubleSide, false])
    const heights = (mesh: THREE.Mesh) => Array.from(mesh.geometry.attributes.position.array).filter((_, index) => index % 3 === 1)
    // Le dessus pend : aux coins à la tête des piquets, plus bas ailleurs, au plus bas au milieu.
    const roof = heights(sheets[0])
    expect(Math.max(...roof)).toBeCloseTo(top)
    expect(Math.min(...roof)).toBeCloseTo(top - 0.12 * 2 - 0.1)
    // Les côtés descendent jusqu'à la terrasse.
    for (const side of sheets.slice(1)) expect(Math.min(...heights(side))).toBeCloseTo(DECK.top)
    // Côté maison, les deux pans s'écartent au pied (40 cm) et se rejoignent en haut.
    const [left, right] = sheets.slice(4)
    const zAt = (mesh: THREE.Mesh, pick: (ys: number[], zs: number[]) => number) => {
      const array = Array.from(mesh.geometry.attributes.position.array)
      return pick(array.filter((_, index) => index % 3 === 1), array.filter((_, index) => index % 3 === 2))
    }
    const edgeAt = (mesh: THREE.Mesh, low: boolean, side: -1 | 1) =>
      zAt(mesh, (ys, zs) => {
        const level = low ? Math.min(...ys) : Math.max(...ys.filter((_, index) => side < 0 ? zs[index] === Math.max(...zs) : zs[index] === Math.min(...zs)))
        const found = zs.filter((_, index) => Math.abs(ys[index] - level) < 1e-9)
        return side < 0 ? Math.max(...found) : Math.min(...found)
      })
    expect(edgeAt(right, true, 1) - edgeAt(left, true, -1)).toBeCloseTo(0.4)
    expect(edgeAt(right, false, 1) - edgeAt(left, false, -1)).toBeCloseTo(0)
  })
})
