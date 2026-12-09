import * as THREE from 'three'
import { CAGE_HEIGHT, GRASS, HEDGE, LOT } from './constants'
import type { PlanPoint } from './constants'
import { BATH_WINDOW } from '@/components/House3D/constants'
import { SITE } from './layout'
import { gardenX, gardenZ, inLot } from './plan'
import { instancedIn, limbsIn, limbsOf, plainIn, tuftsIn } from '@house/objects/test/batched'
import { passionflower, spireaHedge, vineArch } from './plants'

const meshesOf = (group: THREE.Group): THREE.Mesh[] => group.children as THREE.Mesh[]
const colorOf = (mesh: THREE.Mesh): number => (mesh.material as THREE.MeshStandardMaterial).color.getHex()
const ofType = (group: THREE.Group, type: string): THREE.Mesh[] => meshesOf(group).filter((mesh) => mesh.geometry.type === type)
const instancedOf = (group: THREE.Group): THREE.InstancedMesh[] => (group.children as THREE.InstancedMesh[]).filter((child) => child.isInstancedMesh)
/** Tout ce qui fait la forme d'une plante : les sommets de ses maillages fondus et les places des copies des autres. */
const shapeOf = (group: THREE.Group): number[][] => [...plainIn(group).map((mesh) => Array.from(mesh.geometry.attributes.position.array)), ...instancedIn(group).map((mesh) => Array.from(mesh.instanceMatrix.array))]
/** Les copies d'un maillage : leurs matrices, à plat. */
const matricesOf = (mesh: THREE.InstancedMesh): number[] => Array.from(mesh.instanceMatrix.array.slice(0, mesh.count * 16))
/** La place de la copie `index` d'un maillage. */
const placeOf = (mesh: THREE.InstancedMesh, index: number): THREE.Vector3 => {
  const matrix = new THREE.Matrix4()
  mesh.getMatrixAt(index, matrix)
  return new THREE.Vector3().setFromMatrixPosition(matrix)
}
const placesIn = (mesh: THREE.InstancedMesh): THREE.Vector3[] => Array.from({ length: mesh.count }, (_, index) => placeOf(mesh, index))

describe('passionflower', () => {
  const grown = (): THREE.Group => {
    const group = new THREE.Group()
    passionflower(group)
    return group
  }

  it('une tige courte, des feuilles plates palmées en un seul maillage sans ombre, et dix fleurs de passiflore devant elles', () => {
    const group = grown()
    // Le bois (un maillage fondu), les feuilles (un `InstancedMesh`), puis dix fleurs.
    expect(group.children).toHaveLength(12)
    expect(limbsIn(group)).toHaveLength(2)
    const [leaves] = instancedOf(group)
    expect(instancedOf(group)).toHaveLength(1)
    expect(leaves.count).toBeGreaterThan(1000)
    expect(leaves.userData.noShadow).toBe(true)
    expect(leaves.instanceColor).not.toBeNull()
    // Une feuille palmée : un contour de quarante points, plat.
    const outline = ((leaves.geometry as THREE.ShapeGeometry).parameters.shapes as THREE.Shape).getPoints()
    expect(outline).toHaveLength(40)
    // Les fleurs : des pétales pâles, une couronne violette, un cœur sombre, une colonne, cinq étamines et trois stigmates.
    const flowers = group.children.filter((child) => child.type === 'Group') as THREE.Group[]
    expect(flowers).toHaveLength(10)
    for (const flower of flowers) {
      expect(flower.children).toHaveLength(12)
      expect(colorOf(flower.children[0] as THREE.Mesh)).toBe(0xe6def2)
      expect(colorOf(flower.children[1] as THREE.Mesh)).toBe(0x6d3fc4)
    }
    // Elles sont près du bac, à moins de 10 cm devant un pan, et toutes tournées vers le dehors.
    for (const flower of flowers) {
      expect(flower.position.y).toBeGreaterThan(0.6)
      expect(flower.position.y).toBeLessThan(CAGE_HEIGHT)
    }
  })

  it('la tige sort de la terre du bac et monte au pan de l’ouest', () => {
    const [low, high] = limbsIn(grown())
    expect(low.from.x).toBeCloseTo(SITE.backX - 0.3)
    expect(low.from.y).toBeCloseTo(0.44)
    expect(low.to.y).toBeCloseTo(0.85)
    expect(high.from.y).toBeCloseTo(0.85)
    expect(high.to.y).toBeCloseTo(1.25)
    // Elle finit sur le pan de l'ouest, côté bac.
    expect(low.to.x).toBeCloseTo(SITE.backX - 0.04)
  })

  it('les feuilles restent sur la cage : contre ses pans ou juste au-dessus', () => {
    const [leaves] = instancedOf(grown())
    for (const at of placesIn(leaves)) {
      expect(at.y).toBeGreaterThan(0.19)
      expect(at.y).toBeLessThan(CAGE_HEIGHT + 0.15)
      expect(at.x).toBeGreaterThanOrEqual(SITE.cageX1)
    }
  })

  it('toujours la même', () => {
    expect(matricesOf(instancedOf(grown())[0])).toEqual(matricesOf(instancedOf(grown())[0]))
  })
})

describe('spireaHedge', () => {
  const line: PlanPoint[] = [
    [HEDGE.east, LOT.centerY + 40],
    [HEDGE.east, LOT.centerY + HEDGE.radius],
  ]

  it('par tronçon : un bloc vert au cœur, enfoncé de `sink` ; puis deux maillages pour toute la ligne, feuilles et fleurs blanches', () => {
    const hedge = spireaHedge(line, 2.6, 0.3, 79)
    expect(hedge.children).toHaveLength(3)
    const [body] = ofType(hedge, 'BoxGeometry')
    const long = Math.abs(gardenX(line[1][1]) - gardenX(line[0][1]))
    expect((body.geometry as THREE.BoxGeometry).parameters).toMatchObject({ width: 0.6, height: expect.closeTo(2.1 + 0.3), depth: expect.closeTo(long + 0.3) })
    // Son dessus est à 2,10 m du terrain, son pied 30 cm dessous.
    expect(body.position.y).toBeCloseTo((2.1 - 0.3) / 2)
    expect(body.position.z).toBeCloseTo(gardenZ(HEDGE.east))
    const [leaves, blooms] = instancedOf(hedge)
    // Les bouquets ne portent pas d'ombre (seul le bloc en porte une).
    expect([leaves.userData.noShadow, blooms.userData.noShadow, body.userData.noShadow]).toEqual([true, true, undefined])
    expect(colorOf(leaves)).toBe(0x5c9a4a)
    expect(colorOf(blooms)).toBe(0xf8f8f3)
    expect(leaves.count).toBeGreaterThan(blooms.count)
    expect(blooms.count).toBeGreaterThan(100)
  })

  it('une ligne brisée a un bloc par tronçon ; les rameaux retombent surtout du côté du jardin', () => {
    const bent: PlanPoint[] = [[HEDGE.west, HEDGE.north + 80], [HEDGE.west, HEDGE.north], [HEDGE.west + 80, HEDGE.north]]
    const hedge = spireaHedge(bent, 2.6, 0, 71)
    expect(ofType(hedge, 'BoxGeometry')).toHaveLength(2)
    expect(instancedOf(hedge)).toHaveLength(2)
    // Du côté du centre du terrain, il y a plus de feuilles que de l'autre.
    const [leaves] = instancedOf(spireaHedge(line, 2.6, 0, 79))
    const heartZ = gardenZ(LOT.centerX)
    const wallZ = gardenZ(HEDGE.east)
    const inward = placesIn(leaves).filter((at) => Math.sign(at.z - wallZ) === Math.sign(heartZ - wallZ)).length
    expect(inward).toBeGreaterThan(leaves.count / 2)
  })

  it('le lierre (`ivy`) : un bloc plus étroit et plus sombre, des feuilles vert foncé et pas de fleurs blanches', () => {
    const ivy = spireaHedge(line, 2.6, 0, 79, true, true)
    // Un seul maillage de copies : les feuilles ; pas de fleurs.
    expect(instancedOf(ivy)).toHaveLength(1)
    expect(colorOf(instancedOf(ivy)[0])).toBe(0x28592d)
    const [body] = ofType(ivy, 'BoxGeometry')
    expect((body.geometry as THREE.BoxGeometry).parameters.width).toBe(0.56)
    expect(colorOf(body)).toBe(0x1f4524)
    expect(colorOf(ofType(spireaHedge(line, 2.6, 0, 79), 'BoxGeometry')[0])).toBe(0x3f7a3a)
  })

  it('sans `leafy` (téléphone) : le bloc vert seul, sans feuilles ni fleurs', () => {
    const bare = spireaHedge(line, 2.6, 0, 79, false)
    expect(bare.children).toHaveLength(1)
    expect(bare.children[0].type).toBe('Mesh')
    // Le lierre aussi.
    expect(spireaHedge(line, 2.6, 0, 79, false, true).children).toHaveLength(1)
  })

  it('`spread` et `toGround` : les rameaux avancent plus loin sur le terrain et descendent jusqu’à terre, avec moins de bouquets', () => {
    const normal = instancedOf(spireaHedge(line, 2.6, 0, 79))[0]
    const wide = instancedOf(spireaHedge(line, 2.6, 0, 79, true, false, 1.9, true))[0]
    expect(wide.count).toBeLessThan(normal.count)
    const wallZ = gardenZ(HEDGE.east)
    const reach = (mesh: THREE.InstancedMesh) => Math.max(...placesIn(mesh).map((at) => Math.abs(at.z - wallZ)))
    expect(reach(wide)).toBeGreaterThan(reach(normal))
    // Plus bas : des feuilles près de l'herbe.
    const low = (mesh: THREE.InstancedMesh) => placesIn(mesh).filter((at) => at.y < 0.5).length
    expect(low(wide)).toBeGreaterThan(low(normal))
  })

  it('`block` : la hauteur du bloc vert du cœur (2,10 m par défaut)', () => {
    const [body] = ofType(spireaHedge(line, 2.6 * (1.8 / 2.1), 0.3, 79, true, false, 1, false, line, {}, 1.8), 'BoxGeometry')
    expect((body.geometry as THREE.BoxGeometry).parameters.height).toBeCloseTo(1.8 + 0.3)
    expect(body.position.y).toBeCloseTo((1.8 - 0.3) / 2)
  })

  it('`blockPoints` : les blocs verts suivent leur propre ligne, plus courte que celle des bouquets ; `flush` : un bout net, sans le prolongement de 15 cm', () => {
    const bent: PlanPoint[] = [[HEDGE.east, LOT.centerY + 40], [HEDGE.east, LOT.centerY + 400], [HEDGE.east, LOT.centerY + HEDGE.radius]]
    const depthOf = (mesh: THREE.Mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.depth
    const long = (from: number, to: number) => Math.abs(gardenX(bent[to][1]) - gardenX(bent[from][1]))
    // Par défaut : un bloc par tronçon de la ligne, prolongé de 15 cm à chaque bout.
    const whole = ofType(spireaHedge(bent, 2.6, 0, 79), 'BoxGeometry')
    expect(whole.map(depthOf)).toEqual([expect.closeTo(long(0, 1) + 0.3), expect.closeTo(long(1, 2) + 0.3)])
    // Les blocs sur le premier tronçon seulement : un seul bloc, mais les mêmes bouquets tout du long.
    const half = spireaHedge(bent, 2.6, 0, 79, true, false, 1, false, bent.slice(0, 2))
    expect(ofType(half, 'BoxGeometry')).toHaveLength(1)
    expect(matricesOf(instancedOf(half)[0])).toEqual(matricesOf(instancedOf(spireaHedge(bent, 2.6, 0, 79))[0]))
    // Un bout net au départ, à l'arrivée, ou aux deux : 15 cm de moins chacun.
    const blocks = (flush: { start?: boolean; end?: boolean }) => ofType(spireaHedge(bent, 2.6, 0, 79, false, false, 1, false, bent, flush), 'BoxGeometry')
    expect(blocks({ start: true }).map(depthOf)).toEqual([expect.closeTo(long(0, 1) + 0.15), expect.closeTo(long(1, 2) + 0.3)])
    expect(blocks({ end: true }).map(depthOf)).toEqual([expect.closeTo(long(0, 1) + 0.3), expect.closeTo(long(1, 2) + 0.15)])
    expect(blocks({ start: true, end: true }).map(depthOf)).toEqual([expect.closeTo(long(0, 1) + 0.15), expect.closeTo(long(1, 2) + 0.15)])
    // Le bout net s'arrête exactement au point de la ligne ; l'autre bout garde son prolongement.
    const first = new THREE.Box3().setFromObject(blocks({ start: true })[0])
    expect(first.max.x).toBeCloseTo(gardenX(bent[0][1]))
    expect(first.min.x).toBeCloseTo(gardenX(bent[1][1]) - 0.15)
  })

  it('rien ne dépasse de la propriété : les bouquets sont tous dans les limites du terrain', () => {
    const hedge = spireaHedge([[HEDGE.east, LOT.centerY + 40], [HEDGE.east, LOT.centerY + HEDGE.radius]], 2.6, 0, 79, true, false, 1.9, true)
    for (const mesh of instancedOf(hedge)) for (const at of placesIn(mesh)) expect(inLot(at.x, at.z)).toBe(true)
  })

  it('la même graine donne la même haie', () => {
    const leavesOf = (seed: number) => matricesOf(instancedOf(spireaHedge(line, 2.6, 0, seed))[0])
    expect(leavesOf(79)).toEqual(leavesOf(79))
    expect(leavesOf(79)).not.toEqual(leavesOf(80))
  })
})

describe('vineArch', () => {
  const grown = (): { group: THREE.Group; timber: THREE.Material } => {
    const group = new THREE.Group()
    const timber = new THREE.MeshStandardMaterial({ color: 0x8a6a45 })
    vineArch(group, timber)
    return { group, timber }
  }

  it('une arche carrée en treillis de bois (un seul maillage, le bois donné), un cep, des feuilles, des grappes et des feuilles par terre', () => {
    const { group, timber } = grown()
    const [arch, vine] = plainIn(group)
    expect(arch.material).toBe(timber)
    expect(plainIn(group)).toHaveLength(2)
    expect(colorOf(vine)).toBe(0x5a4a3a)
    // Le cep : soixante tronçons de plus en plus fins.
    expect(limbsOf(vine)).toHaveLength(60)
    // Des feuilles (trois verts), des grappes (trois violets, sans ombre), des feuilles au sol (trois verts, sans ombre).
    const batches = instancedIn(group)
    expect(batches).toHaveLength(9)
    expect(batches.filter((mesh) => mesh.userData.noShadow === true)).toHaveLength(6)
    expect(tuftsIn(group).length).toBe(90 + 12 * 9 + 45)
  })

  it('l’arche fait 1,20 m de large et 2,10 m de haut, en face de la fenêtre de la salle de bain, devant la bande de béton de la haie du nord', () => {
    const { group } = grown()
    const [arch] = plainIn(group)
    arch.geometry.computeBoundingBox()
    const box = arch.geometry.boundingBox as THREE.Box3
    expect(box.max.y - GRASS).toBeCloseTo(2.1, 1)
    expect(box.min.y).toBeCloseTo(GRASS, 1)
    expect(box.max.z - box.min.z).toBeCloseTo(1.2, 1)
    expect((box.max.z + box.min.z) / 2).toBeCloseTo(BATH_WINDOW.z, 1)
    // Les deux côtés sont à 40 cm l'un de l'autre.
    expect(box.max.x - box.min.x).toBeCloseTo(0.4, 1)
    expect((box.max.x + box.min.x) / 2).toBeLessThan(gardenX(HEDGE.north) - HEDGE.thickness / 2)
  })

  it('toujours la même', () => {
    expect(shapeOf(grown().group)).toEqual(shapeOf(grown().group))
  })
})
