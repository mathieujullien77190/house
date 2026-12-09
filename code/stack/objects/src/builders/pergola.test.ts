import * as THREE from 'three'
import { stubCanvasContext } from '@/test/canvas'
import { instancedIn, limbsIn, plainIn } from '@/test/batched'
import { buildPergola, PERGOLA, PERGOLA_FRONT, pergolaSpec, pergolaWithWisteria, wisteria } from './pergola'

const sizeOf = (mesh: THREE.Mesh) => (mesh.geometry as THREE.BoxGeometry).parameters

describe('PERGOLA_FRONT', () => {
  it('de la façade au rang de poteaux de devant, une fois la pergola collée au mur', () => {
    expect(PERGOLA_FRONT).toBeCloseTo(PERGOLA.deep - PERGOLA.posts.rows[0])
  })
})

describe('buildPergola', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  const parts = () => (buildPergola().children as THREE.Mesh[]).filter((child) => child.isMesh)

  it('aucun perchoir : les oiseaux ne se posent pas sur la pergola (un projet)', () => {
    expect(buildPergola().children.some((child) => child.userData.birdPerch)).toBe(false)
  })

  it('six poteaux de 9 cm sur leurs pieds d’acier, coiffés d’un chapeau', () => {
    const meshes = parts()
    const posts = meshes.filter((mesh) => sizeOf(mesh).height === PERGOLA.posts.tall)
    expect(posts).toHaveLength(6)
    for (const post of posts) {
      expect(sizeOf(post).width).toBe(PERGOLA.posts.side)
      // Le poteau commence au-dessus de son pied.
      expect(post.position.y - PERGOLA.posts.tall / 2).toBeCloseTo(PERGOLA.foot)
      expect(PERGOLA.posts.along).toContain(post.position.x)
      expect(PERGOLA.posts.rows).toContain(post.position.z)
    }
    // Sous chaque poteau : une platine au sol, une tige, une platine sous le bois, en acier.
    const steel = meshes[0].material
    const feet = meshes.filter((mesh) => mesh.material === steel && mesh.position.y < PERGOLA.foot)
    expect(feet).toHaveLength(18)
    expect(posts[0].material).not.toBe(steel)
    expect(meshes.filter((mesh) => sizeOf(mesh).height === 0.08)).toHaveLength(6)
  })

  it('les jambes de force à 45° : en profondeur là où la traverse continue, et dans la longueur vers chaque travée', () => {
    const meshes = parts()
    const { brace } = PERGOLA
    // En profondeur : deux par poteau de devant, une seule par poteau du fond (pas de jambe au-delà du bout des traverses).
    const deep = meshes.filter((mesh) => sizeOf(mesh).depth === brace.long)
    expect(deep).toHaveLength(9)
    for (const strut of deep) {
      expect(Math.abs(strut.rotation.x)).toBeCloseTo(Math.PI / 4)
      expect(strut.position.z).toBeLessThanOrEqual(PERGOLA.deep - 0.1)
      expect(strut.position.y).toBe(brace.height)
    }
    expect(deep.filter((strut) => strut.position.z > PERGOLA.posts.rows[1])).toHaveLength(0)
    // Dans la longueur : quatre par rang, entre les poteaux.
    const long = meshes.filter((mesh) => sizeOf(mesh).width === brace.long)
    expect(long).toHaveLength(8)
    for (const strut of long) {
      expect(Math.abs(strut.rotation.z)).toBeCloseTo(Math.PI / 4)
      expect(Math.abs(strut.position.x)).toBeLessThan(PERGOLA.posts.along[2])
    }
  })

  it('six traverses par paires sur toute la profondeur, sept chevrons sur toute la longueur, dix fils d’acier au-dessus', () => {
    const meshes = parts()
    expect(meshes).toHaveLength(70)
    const { ties, rafters, wires } = PERGOLA
    const tieBoards = meshes.filter((mesh) => sizeOf(mesh).width === ties.thick)
    expect(tieBoards.map((board) => board.position.x)).toEqual(ties.along)
    expect(tieBoards.every((board) => sizeOf(board).depth === PERGOLA.deep && board.position.z === PERGOLA.deep / 2)).toBe(true)
    const rafterBoards = meshes.filter((mesh) => sizeOf(mesh).width === rafters.long)
    expect(rafterBoards.map((board) => board.position.z)).toEqual(rafters.rows)
    // Le haut des planches est le haut de la pergola.
    for (const board of [...tieBoards, ...rafterBoards]) expect(board.position.y + sizeOf(board).height / 2).toBeCloseTo(PERGOLA.top)
    const steel = meshes[0].material
    const cables = meshes.filter((mesh) => sizeOf(mesh).depth === wires.long)
    expect(cables.map((cable) => cable.position.x)).toEqual(wires.along)
    expect(cables.every((cable) => cable.material === steel && cable.position.y > PERGOLA.top)).toBe(true)
  })
})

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

describe('wisteria', () => {
  it('un tronc en spirale autour du poteau d’angle, des sarments sur le dessus, des feuilles et une grappe mauve sous une feuille sur quatre', () => {
    const vine = wisteria(83)
    // Tout le bois fait un seul maillage.
    expect(plainIn(vine)).toHaveLength(1)
    const limbs = limbsIn(vine)
    // Les douze premiers tronçons : le tronc, serré contre le poteau, du sol aux chevrons.
    const postX = PERGOLA.posts.along[0]
    const postZ = PERGOLA.posts.rows[0]
    const trunk = limbs.slice(0, 12)
    for (const piece of trunk) expect(Math.hypot(piece.mid.x - postX, piece.mid.z - postZ)).toBeLessThan(0.1)
    expect(trunk[11].mid.y).toBeLessThan(PERGOLA.top)
    // Les sarments courent au-dessus des chevrons.
    for (const runner of limbs.slice(12)) expect(runner.mid.y).toBeGreaterThan(PERGOLA.top)
    const [leaves, clusters] = instancedOf(vine)
    // Six feuilles par tronçon de sarment.
    expect(leaves.count).toBe((limbs.length - 12) * 6)
    expect(clusters.count).toBe(Math.ceil(leaves.count / 4))
    expect(colorOf(clusters)).toBe(0xa98be0)
    // Les grappes pendent sous les chevrons, sans porter d'ombre ; les feuilles en portent une sur la terrasse.
    for (const at of placesIn(clusters)) expect(at.y).toBeLessThan(PERGOLA.top - PERGOLA.rafters.tall + 0.05)
    expect([leaves.userData.noShadow, clusters.userData.noShadow]).toEqual([undefined, true])
  })

  it('la même graine donne la même glycine', () => {
    expect(shapeOf(wisteria(83))).toEqual(shapeOf(wisteria(83)))
    expect(shapeOf(wisteria(83))).not.toEqual(shapeOf(wisteria(84)))
  })
})

describe('la pergola à la taille voulue', () => {
  it('sans réglage, les cotes de la maison ; autrement les places suivent la longueur, la profondeur et la hauteur', () => {
    expect(pergolaSpec()).toEqual(PERGOLA)
    const big = pergolaSpec({ length: PERGOLA.rafters.long * 2, depth: PERGOLA.deep * 2, height: PERGOLA.top + 0.5 })
    expect(big.posts.along[2]).toBeCloseTo(PERGOLA.posts.along[2] * 2)
    expect(big.posts.rows[1]).toBeCloseTo(PERGOLA.posts.rows[1] * 2)
    expect(big.posts.tall).toBeCloseTo(PERGOLA.posts.tall + 0.5)
    expect(big.ties.along[5] - big.posts.along[2]).toBeCloseTo(PERGOLA.ties.along[5] - PERGOLA.posts.along[2])
    expect(big.top).toBeCloseTo(PERGOLA.top + 0.5)
  })

  it('avec sa glycine, habillée par `dress`, ou nue', () => {
    stubCanvasContext(null)
    const dressed = pergolaWithWisteria({ dress: (vine) => Object.assign(vine, { name: 'tree' }) })
    expect(dressed.children.at(-1)?.name).toBe('tree')
    const bare = pergolaWithWisteria({ wisteriaOn: false })
    expect(bare.children).toHaveLength(dressed.children.length - 1)
    expect(pergolaWithWisteria({ amount: 0.5 }).children).toHaveLength(dressed.children.length)
  })
})
