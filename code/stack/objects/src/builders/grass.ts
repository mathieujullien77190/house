import { lib } from './tag'
import * as THREE from 'three'
import { noShadow, seeded } from './primitives'

/** La taille (m) d'un bouquet d'herbe et le nombre et la largeur de ses brins. */
export const TUFT = { tall: 0.2, blades: 11, wide: 0.012 }

/**
 * Un bouquet d'herbe : une dizaine de brins fins qui partent du même pied en gerbe. Chaque brin est un ruban étroit en trois tronçons,
 * qui monte, se courbe vers le dehors et s'effile jusqu'à sa pointe ; leurs hauteurs et leurs courbures diffèrent.
 */
export const tuftGeometry = (): THREE.BufferGeometry => {
  const rand = seeded(89)
  const points: number[] = []
  for (let blade = 0; blade < TUFT.blades; blade += 1) {
    const turn = (blade / TUFT.blades) * Math.PI * 2 + rand() * 0.6
    const tall = TUFT.tall * (0.55 + rand() * 0.6)
    const bend = 0.03 + rand() * 0.09
    const out = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn))
    const side = new THREE.Vector3(-out.z, 0, out.x)
    // Le brin à cette part de sa longueur : son axe (il s'écarte de plus en plus) et sa demi-largeur (elle fond).
    const edge = (share: number, sign: number): THREE.Vector3 => out.clone().multiplyScalar(0.01 + bend * share * share).setY(tall * share).addScaledVector(side, sign * TUFT.wide * (1 - share) * 0.5)
    for (let step = 0; step < 3; step += 1) {
      const [low, high] = [step / 3, (step + 1) / 3]
      const quad = [edge(low, -1), edge(low, 1), edge(high, 1), edge(low, -1), edge(high, 1), edge(high, -1)]
      for (const corner of quad) points.push(corner.x, corner.y, corner.z)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geometry.computeVertexNormals()
  return geometry
}

/** La matière de l'herbe : la teinte vient de chaque bouquet. */
export const grassMaterial = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide })

/** Le vert d'un bouquet, d'après le tirage. */
export const grassTint = (tint: THREE.Color, rand: () => number): THREE.Color => tint.setHSL(0.25 + rand() * 0.06, 0.4 + rand() * 0.2, 0.3 + rand() * 0.14)

/** Des bouquets d'herbe en anneau autour d'un point (au pied de la souche) : `count` bouquets, de `from` à `to` m du point, `size` fois la taille d'un bouquet de la pelouse. */
export const tuftsAround = lib((center: THREE.Vector3, count: number, from: number, to: number, size: number, seed: number): THREE.InstancedMesh => {
  const rand = seeded(seed)
  const tufts = new THREE.InstancedMesh(tuftGeometry(), grassMaterial(), count)
  const [dummy, tint] = [new THREE.Object3D(), new THREE.Color()]
  for (let index = 0; index < count; index += 1) {
    const [turn, far] = [rand() * Math.PI * 2, from + rand() * (to - from)]
    const grow = size * (0.7 + rand() * 0.6)
    dummy.position.set(center.x + Math.cos(turn) * far, center.y, center.z + Math.sin(turn) * far)
    dummy.rotation.set(0, rand() * Math.PI * 2, 0)
    dummy.scale.set(grow, grow * (0.8 + rand() * 0.6), grow)
    dummy.updateMatrix()
    tufts.setMatrixAt(index, dummy.matrix)
    tufts.setColorAt(index, grassTint(tint, rand))
  }
  return noShadow(tufts)
})

/** Des pâquerettes aux places données : une collerette blanche à plat et un cœur jaune (deux maillages). */
export const daisies = lib((places: THREE.Vector3[], rand: () => number): THREE.InstancedMesh[] => {
  const dummy = new THREE.Object3D()
  const petals = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.004, 8), new THREE.MeshStandardMaterial({ color: 0xfbfbf6, roughness: 0.8 }), places.length)
  const hearts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.008, 6, 4), new THREE.MeshStandardMaterial({ color: 0xf2c531, roughness: 0.7 }), places.length)
  places.forEach((at, index) => {
    const size = 0.8 + rand() * 0.6
    dummy.position.set(at.x, at.y + 0.035 + rand() * 0.02, at.z)
    dummy.rotation.set((rand() - 0.5) * 0.5, 0, (rand() - 0.5) * 0.5)
    dummy.scale.set(size, 1, size)
    dummy.updateMatrix()
    petals.setMatrixAt(index, dummy.matrix)
    dummy.position.y += 0.004
    dummy.updateMatrix()
    hearts.setMatrixAt(index, dummy.matrix)
  })
  return [noShadow(petals), noShadow(hearts)]
})

/** De petites fleurs de couleur (jaunes, violettes, roses, bleues) aux places données, un peu plus hautes que les pâquerettes. */
export const wildBlooms = lib((places: THREE.Vector3[], rand: () => number): THREE.InstancedMesh => {
  const dummy = new THREE.Object3D()
  const blooms = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.017, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, flatShading: true }), places.length)
  const tints = [0xf0cf3a, 0x8f6fd6, 0xe58fb4, 0x6f9be0, 0xf0cf3a]
  const tint = new THREE.Color()
  places.forEach((at, index) => {
    const size = 0.8 + rand() * 0.7
    dummy.position.set(at.x, at.y + 0.06 + rand() * 0.05, at.z)
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3)
    dummy.scale.set(size, size, size)
    dummy.updateMatrix()
    blooms.setMatrixAt(index, dummy.matrix)
    blooms.setColorAt(index, tint.setHex(tints[Math.floor(rand() * tints.length)]))
  })
  return noShadow(blooms)
})

/** Un carré de pelouse de `side` m : des bouquets d'herbe semés au hasard et ses fleurs. */
export const lawnPatch = lib(({ side = 1.5, tufts = 70, flowers = 24, seed = 97 }: { side?: number; tufts?: number; flowers?: number; seed?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const rand = seeded(seed)
  const at = (): THREE.Vector3 => new THREE.Vector3((rand() - 0.5) * side, 0, (rand() - 0.5) * side)
  const grass = new THREE.InstancedMesh(tuftGeometry(), grassMaterial(), tufts)
  const [dummy, tint] = [new THREE.Object3D(), new THREE.Color()]
  for (let index = 0; index < tufts; index += 1) {
    const size = 0.7 + rand() * 0.9
    dummy.position.copy(at())
    dummy.rotation.set(0, rand() * Math.PI * 2, 0)
    dummy.scale.set(size, size * (0.7 + rand() * 0.8), size)
    dummy.updateMatrix()
    grass.setMatrixAt(index, dummy.matrix)
    grass.setColorAt(index, grassTint(tint, rand))
  }
  const spots = (count: number): THREE.Vector3[] => Array.from({ length: count }, at)
  group.add(noShadow(grass), ...daisies(spots(flowers), rand), wildBlooms(spots(Math.round(flowers / 2)), rand))
  return group
})

/** Les bouquets d'herbe d'une pelouse, en un seul maillage, aux places données (position, orientation, taille), chacun de son vert. */
export const grassField = lib((places: THREE.Matrix4[], rand: () => number): THREE.InstancedMesh => {
  const tufts = new THREE.InstancedMesh(tuftGeometry(), grassMaterial(), places.length)
  const tint = new THREE.Color()
  places.forEach((matrix, index) => {
    tufts.setMatrixAt(index, matrix)
    tufts.setColorAt(index, grassTint(tint, rand))
  })
  return tufts
})
