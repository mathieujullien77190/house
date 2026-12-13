import * as THREE from 'three'
import { instancedIn, limbsIn, near, plainIn, tuftsIn } from '@/test/batched'
import { boxwood, bush, choisya, fern, flowerPatch, hydrangea, paleTree, rosemary, wildConifer } from './shrubs'

const colorOf = (mesh: THREE.Mesh): number => (mesh.material as THREE.MeshStandardMaterial).color.getHex()
const instancedOf = (group: THREE.Group): THREE.InstancedMesh[] => (group.children as THREE.InstancedMesh[]).filter((child) => child.isInstancedMesh)
/** Tout ce qui fait la forme d'une plante : les sommets de ses maillages fondus et les places des copies des autres. */
const shapeOf = (group: THREE.Group): number[][] => [...plainIn(group).map((mesh) => Array.from(mesh.geometry.attributes.position.array)), ...instancedIn(group).map((mesh) => Array.from(mesh.instanceMatrix.array))]
/** La place de la copie `index` d'un maillage. */
const placeOf = (mesh: THREE.InstancedMesh, index: number): THREE.Vector3 => {
  const matrix = new THREE.Matrix4()
  mesh.getMatrixAt(index, matrix)
  return new THREE.Vector3().setFromMatrixPosition(matrix)
}
const placesIn = (mesh: THREE.InstancedMesh): THREE.Vector3[] => Array.from({ length: mesh.count }, (_, index) => placeOf(mesh, index))

describe('fern', () => {
  it('onze à quatorze frondes de trois nervures à folioles, qui partent du cœur ; les lames d’un même vert font un seul maillage', () => {
    const plant = fern(21)
    const greens = plainIn(plant)
    // Trois verts au plus, vus des deux côtés : un maillage chacun, rien d'autre.
    expect(greens.length).toBeLessThanOrEqual(3)
    expect(plant.children).toHaveLength(greens.length)
    expect(new Set(greens.map((green) => green.material)).size).toBe(greens.length)
    for (const green of greens) expect((green.material as THREE.MeshStandardMaterial).side).toBe(THREE.DoubleSide)
    // Une fronde : trois nervures (des pavés de 24 sommets), et à chacune dix folioles plates (4 sommets) : 192 sommets.
    const fronds = greens.reduce((sum, green) => sum + green.geometry.attributes.position.count, 0) / (3 * 24 + 3 * 10 * 4)
    expect(Number.isInteger(fronds)).toBe(true)
    expect(fronds).toBeGreaterThanOrEqual(11)
    expect(fronds).toBeLessThanOrEqual(14)
    // Tout tient dans un rond de 70 cm autour du cœur, au-dessus du sol (à l'épaisseur d'une lame près).
    for (const green of greens) {
      green.geometry.computeBoundingBox()
      const { min, max } = green.geometry.boundingBox as THREE.Box3
      expect(Math.max(Math.abs(min.x), Math.abs(max.x), Math.abs(min.z), Math.abs(max.z))).toBeLessThan(0.7)
      expect(min.y).toBeGreaterThan(-0.01)
      expect(max.y).toBeLessThan(0.5)
    }
    // Aucune marque hors celle de la bibliothèque : ses lames sont fondues avec le reste de la scène.
    expect(plant.userData).toEqual({ lib: true })
  })

  it('la même graine donne la même fougère, une autre une fougère différente', () => {
    expect(shapeOf(fern(21))).toEqual(shapeOf(fern(21)))
    expect(shapeOf(fern(21))).not.toEqual(shapeOf(fern(22)))
  })
})

describe('boxwood', () => {
  it('une boule taillée de soixante petites touffes de trois verts sombres, de 40 cm de haut au plus, toujours la même', () => {
    const shrub = boxwood(97)
    const all = tuftsIn(shrub)
    expect(all).toHaveLength(60)
    expect(new Set(all.map((tuft) => tuft.material.color.getHex()))).toEqual(new Set([0x2f5f2c, 0x3a6e33, 0x284f26]))
    for (const tuft of all) {
      expect(tuft.at.y).toBeGreaterThanOrEqual(0)
      expect(tuft.at.y).toBeLessThanOrEqual(0.4)
      expect(Math.hypot(tuft.at.x, tuft.at.z)).toBeLessThanOrEqual(0.16 + 1e-9)
    }
    expect(shapeOf(boxwood(97))).toEqual(shapeOf(shrub))
  })
})

describe('choisya', () => {
  it('une boule basse de seize touffes de deux verts, piquée de sept fleurs blanches au-dessus', () => {
    const shrub = choisya(91)
    // Trois maillages : un par vert, puis les fleurs.
    expect(shrub.children).toHaveLength(3)
    const all = tuftsIn(shrub)
    expect(all).toHaveLength(23)
    const flowers = all.filter((tuft) => tuft.material.color.getHex() === 0xfafaf5)
    const leaves = all.filter((tuft) => tuft.material.color.getHex() !== 0xfafaf5)
    expect(flowers).toHaveLength(7)
    expect(leaves).toHaveLength(16)
    expect(new Set(flowers.map((flower) => flower.mesh)).size).toBe(1)
    expect(new Set(leaves.map((tuft) => tuft.material)).size).toBe(2)
    for (const flower of flowers) {
      expect(flower.at.y).toBeGreaterThanOrEqual(0.33)
      expect(flower.size.x).toBeCloseTo(0.025)
    }
    for (const tuft of leaves) expect(tuft.at.y).toBeLessThan(0.33)
    // Pas de bois dessiné.
    expect(limbsIn(shrub)).toHaveLength(0)
    expect(shapeOf(choisya(91))).toEqual(shapeOf(shrub))
  })
})

describe('hydrangea', () => {
  it('vingt-deux touffes de feuilles et neuf boules de fleurs roses et bleues, un peu écrasées : trois au sommet, six autour', () => {
    const shrub = hydrangea(5)
    const all = tuftsIn(shrub)
    expect(all).toHaveLength(31)
    // Les boules de fleurs sont plus rondes que les touffes de feuilles (un caillou plus fin).
    const detailOf = (tuft: (typeof all)[number]): number => (tuft.mesh.geometry as THREE.IcosahedronGeometry).parameters.detail
    expect(all.filter((tuft) => detailOf(tuft) === 0)).toHaveLength(22)
    // Un maillage par vert, un par teinte de fleurs (quatre au plus).
    expect(shrub.children.length).toBeLessThanOrEqual(2 + 4)
    const heads = all.filter((tuft) => detailOf(tuft) === 1)
    expect(heads).toHaveLength(9)
    for (const head of heads) {
      expect(head.size.y / head.size.x).toBeCloseTo(0.8)
      expect([0xd98fc4, 0x9aa8e6, 0xc7a0e0, 0xe6a8cf]).toContain(head.material.color.getHex())
    }
    const top = heads.filter((head) => head.at.y >= 0.6)
    expect(top).toHaveLength(3)
    for (const head of top) expect(Math.hypot(head.at.x, head.at.z)).toBeLessThan(0.12)
    for (const head of heads.filter((each) => each.at.y < 0.6)) expect(Math.hypot(head.at.x, head.at.z)).toBeGreaterThanOrEqual(0.22 - 1e-6)
    expect(shapeOf(hydrangea(5))).toEqual(shapeOf(shrub))
  })
})

describe('bush', () => {
  it('une rangée de tiges et une masse de touffes de trois verts, de la hauteur et de la longueur données ; pas de fleurs sans `bloom`', () => {
    const shrub = bush(112, 1.2, 1.5)
    // Les tiges font un seul maillage, les touffes un par vert.
    expect(shrub.children.map((child) => (child as THREE.Mesh).geometry.type)).toEqual(['BufferGeometry', 'IcosahedronGeometry', 'IcosahedronGeometry', 'IcosahedronGeometry'])
    expect(limbsIn(shrub)).toHaveLength(6)
    const tufts = tuftsIn(shrub)
    expect(tufts).toHaveLength(63)
    expect(new Set(tufts.map((tuft) => tuft.material)).size).toBe(3)
    for (const tuft of tufts) {
      expect(tuft.at.y).toBeGreaterThanOrEqual(0.12)
      expect(tuft.at.y).toBeLessThanOrEqual(0.12 + 1)
      expect(Math.abs(tuft.at.z)).toBeLessThanOrEqual(0.75)
    }
  })

  it('un buisson court a quand même cinq tiges ; avec `bloom`, des fleurs de cette couleur, dans le haut seulement', () => {
    expect(limbsIn(bush(1, 1, 0.8))).toHaveLength(5)
    const shrub = bush(111, 1.2, 1.5, 0xf2cf2e)
    const flowers = tuftsIn(shrub).filter((tuft) => tuft.material.color.getHex() === 0xf2cf2e)
    const leaves = tuftsIn(shrub).filter((tuft) => tuft.material.color.getHex() !== 0xf2cf2e)
    expect(flowers.length).toBeGreaterThan(5)
    // Un seul maillage pour les fleurs, ajouté après les feuilles.
    expect(new Set(flowers.map((flower) => flower.mesh)).size).toBe(1)
    expect(shrub.children.at(-1)).toBe(flowers[0].mesh)
    for (const flower of flowers) {
      expect(flower.at.y).toBeGreaterThan(0.12 + 0.35 * 1 + 0.08)
      // Chaque fleur est posée un peu au-dessus de sa touffe.
      expect(leaves.some((tuft) => near(tuft.at.y + 0.08, flower.at.y) && near(tuft.at.z, flower.at.z))).toBe(true)
    }
  })
})

describe('flowerPatch', () => {
  it('trois maillages : une tige par pied, deux feuilles chacune, une fleur de la couleur donnée en haut', () => {
    const patch = flowerPatch(121, 1.3, 0.6, 0xd6247f)
    const [stems, leaves, blooms] = instancedOf(patch)
    // Sans `keep`, tout pousse : quarante-cinq pieds par défaut.
    expect(stems.count).toBe(45)
    expect(leaves.count).toBe(90)
    expect(blooms.count).toBe(45)
    expect(colorOf(blooms)).toBe(0xd6247f)
    for (const [index, foot] of placesIn(stems).entries()) {
      // Dans le rond, pas tout contre le tronc.
      const reach = Math.hypot(foot.x, foot.z)
      expect(reach).toBeGreaterThanOrEqual(0.25 - 1e-9)
      expect(reach).toBeLessThanOrEqual(1.3 + 1e-9)
      // La fleur est au bout de sa tige (dont le milieu est à mi-hauteur).
      const bloom = placeOf(blooms, index)
      expect(bloom.x).toBeCloseTo(foot.x)
      expect(bloom.y).toBeGreaterThan(foot.y * 2)
      expect(foot.y * 2).toBeGreaterThanOrEqual(0.6 * 0.75)
      expect(foot.y * 2).toBeLessThan(0.6 * 1.15)
    }
  })

  it('`keep` écarte les places où rien ne pousse ; `tries` règle le nombre de tirages', () => {
    const half = flowerPatch(121, 1.3, 0.6, 0xd6247f, (x) => x > 0, 70)
    const [stems, leaves, blooms] = instancedOf(half)
    expect(stems.count).toBeGreaterThan(15)
    expect(stems.count).toBeLessThan(55)
    expect(leaves.count).toBe(stems.count * 2)
    expect(blooms.count).toBe(stems.count)
    for (const foot of placesIn(stems)) expect(foot.x).toBeGreaterThan(0)
    expect(instancedOf(flowerPatch(1, 1, 0.5, 0xffffff, () => false))[0].count).toBe(0)
  })
})

describe('wildConifer', () => {
  it('un tronc, et une masse de quatre verts du plus sombre au plus clair', () => {
    const tree = wildConifer(151, 3, 2, 1)
    expect(plainIn(tree)).toHaveLength(1)
    const greens = tuftsIn(tree)
    // Quatre teintes au plus, une copie par touffe : la masse (85), les branches par-dessus la cage (7 × 5), celles qui vont au voisin (7 × 7).
    expect(instancedIn(tree).length).toBeLessThanOrEqual(4)
    expect(greens.length).toBe(85 + 7 * 5 + 7 * 7)
    // Le tronc monte à 95 % de la hauteur.
    const [trunk] = limbsIn(tree)
    expect(trunk.to.y).toBeCloseTo(3 * 0.95, 1)
    expect(limbsIn(tree)).toHaveLength(1 + 7 + 7)
  })

  it('au-dessus de `over`, sept branches partent vers −x, par-dessus la cage, avec leurs touffes', () => {
    const tree = wildConifer(137, 4.3, 2, 3)
    // Elles s'étendent vers −x, et aucune n'est sous `over`.
    const branches = limbsIn(tree).slice(1, 8)
    for (const branch of branches) {
      expect(branch.to.x).toBeLessThan(branch.from.x)
      expect(branch.to.y).toBeGreaterThanOrEqual(2 + 0.12 - 1e-5)
    }
  })

  it('`mingle` : sept autres branches filent le long de la haie vers −z, pour se mêler à l’arbre voisin, d’autant plus loin qu’il est loin', () => {
    const near = wildConifer(137, 4.3, 2, 1)
    const far = wildConifer(137, 4.3, 2, 3)
    expect(limbsIn(far)).toHaveLength(limbsIn(near).length)
    expect(tuftsIn(far).length).toBe(tuftsIn(near).length)
    const reach = (tree: THREE.Group) => limbsIn(tree).slice(-7)
    for (const branch of reach(far)) expect(branch.to.z).toBeLessThan(branch.from.z - 2)
    for (const branch of reach(near)) expect(branch.to.z).toBeGreaterThan(branch.from.z - 1.2)
  })
})

describe('paleTree', () => {
  it('un tronc, six branches qui s’écartent et une couronne de soixante touffes de quatre verts tendres, plus haute que large', () => {
    const tree = paleTree(139, 4.3)
    expect(limbsIn(tree)).toHaveLength(1 + 6)
    const crown = tuftsIn(tree)
    expect(crown).toHaveLength(60)
    expect(instancedIn(tree).length).toBeLessThanOrEqual(4)
    // Le tronc monte aux quatre cinquièmes de la hauteur.
    expect(limbsIn(tree)[0].to.y).toBeCloseTo(4.3 * 0.8, 1)
    // La couronne : en œuf, centrée en haut de l'arbre.
    const ys = crown.map((tuft) => tuft.at.y)
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(2)
    expect(Math.max(...crown.map((tuft) => Math.hypot(tuft.at.x, tuft.at.z)))).toBeLessThan(1.5)
    expect(shapeOf(paleTree(139, 4.3))).toEqual(shapeOf(tree))
  })
})

describe('rosemary', () => {
  it('quinze tiges ligneuses (six tronçons chacune) qui rayonnent et s’arquent, garnies de touffes sombres, et de petites fleurs bleu pâle au bout', () => {
    const bush = rosemary(149)
    expect(limbsIn(bush)).toHaveLength(15 * 6)
    const all = tuftsIn(bush)
    const flowers = all.filter((tuft) => tuft.material.color.getHex() === 0x9db8e0)
    const needles = all.filter((tuft) => tuft.material.color.getHex() !== 0x9db8e0)
    // Douze touffes au cœur, puis une (deux premiers tronçons) ou deux (les quatre derniers) par tronçon.
    expect(needles).toHaveLength(12 + 15 * (2 * 1 + 4 * 2))
    expect(new Set(needles.map((tuft) => tuft.material)).size).toBe(4)
    // Les fleurs ne sont que sur les deux derniers tronçons de chaque tige : tout au plus trente.
    expect(flowers.length).toBeGreaterThan(5)
    expect(flowers.length).toBeLessThanOrEqual(30)
    for (const flower of flowers) expect(flower.size.x).toBeCloseTo(0.022)
    // Tout tient dans un rond d'un mètre, sous 80 cm.
    for (const tuft of all) {
      expect(Math.hypot(tuft.at.x, tuft.at.z)).toBeLessThan(1.1)
      expect(tuft.at.y).toBeLessThan(0.9)
    }
    expect(shapeOf(rosemary(149))).toEqual(shapeOf(bush))
  })
})

describe('l’ombre sur les plantes', () => {
  it('plus rien ne se balance : aucune plante ne porte de marque de vent', () => {
    for (const plant of [fern(21), choisya(91), hydrangea(5), bush(111, 1.2, 1.5), flowerPatch(121, 1.3, 0.6, 0xd6247f), wildConifer(137, 4.3, 2.2, 0.5), rosemary(149)]) {
      plant.traverse((child) => expect(child.userData.sway).toBeUndefined())
    }
  })

  it('un massif de fleurs est trop fin pour porter une ombre', () => {
    expect(instancedOf(flowerPatch(121, 1.3, 0.6, 0xd6247f)).map((mesh) => mesh.userData.noShadow)).toEqual([true, true, true])
  })
})
