import { lib } from './tag'
import * as THREE from 'three'
import { box, standard } from './primitives'

export interface MosquitoNetOptions {
  wide?: number
  deep?: number
  /** La hauteur des piquets au-dessus du plancher. */
  tall?: number
  /** La hauteur du plancher, et celle du pied des piquets (plantés dessous). */
  floor?: number
  foot?: number
  /** Le creux des bords entre deux piquets, et le creux de plus au milieu. */
  edgeSag?: number
  middleSag?: number
  color?: number
}

/**
 * La moustiquaire du salon de jardin : quatre chevrons de pin sans rien qui les relie, un voile presque transparent accroché à leur tête qui pend sous son poids
 * (ses bords se creusent entre deux piquets, son dessus plus encore au milieu), des côtés jusqu'au plancher, et l'entrée fendue côté −x. Origine au milieu.
 */
export const mosquitoNet = lib(({ wide = 3.6, deep = 2.35, tall = 2, floor = 0, foot = floor, edgeSag = 0.12, middleSag = 0.1, color = 0xffffff }: MosquitoNetOptions = {}): THREE.Group => {
  const group = new THREE.Group()
  const veil = new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  const [x0, x1, z0, z1] = [-wide / 2, wide / 2, -deep / 2, deep / 2]
  const top = floor + tall
  const pine = standard(0xd9b98a, 0.8)
  for (const [x, z] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1]]) group.add(box(0.06, top - foot, 0.06, pine, x, (top + foot) / 2, z))
  // La hauteur du voile en un point du dessus (`a`, `b` de -1 à 1 d'un bord à l'autre) : à la tête des piquets aux coins, creusé ailleurs.
  const sagAt = (a: number, b: number): number => top - edgeSag * (2 - a * a - b * b) - middleSag * (1 - a * a) * (1 - b * b)
  // Une nappe de voile, maillée, dont chaque sommet est donné par `at(u, v)` (u et v de 0 à 1).
  const sheet = (at: (u: number, v: number) => THREE.Vector3, cells = 12): THREE.Mesh => {
    const geometry = new THREE.PlaneGeometry(1, 1, cells, cells)
    const position = geometry.attributes.position
    for (let index = 0; index < position.count; index += 1) {
      const point = at(position.getX(index) + 0.5, position.getY(index) + 0.5)
      position.setXYZ(index, point.x, point.y, point.z)
    }
    geometry.computeVertexNormals()
    return new THREE.Mesh(geometry, veil)
  }
  const lerp = (from: number, to: number, share: number): number => from + (to - from) * share
  group.add(
    sheet((u, v) => new THREE.Vector3(lerp(x0, x1, u), sagAt(u * 2 - 1, v * 2 - 1), lerp(z0, z1, v))),
    // Les côtés : du bord du dessus (creusé entre deux piquets) jusqu'au plancher.
    ...[z0, z1].map((z) => sheet((u, v) => new THREE.Vector3(lerp(x0, x1, u), lerp(floor, sagAt(u * 2 - 1, 1), v), z))),
    sheet((u, v) => new THREE.Vector3(x1, lerp(floor, sagAt(1, u * 2 - 1), v), lerp(z0, z1, u))),
    // L'entrée : le voile est fendu au milieu, de haut en bas ; ses deux pans s'écartent un peu vers le bas (40 cm d'ouverture au pied, fermé en haut).
    ...[-1, 1].map((side) =>
      sheet((u, v) => {
        const edge = side * 0.2 * (1 - v)
        const z = side < 0 ? lerp(z0, edge, u) : lerp(edge, z1, u)
        return new THREE.Vector3(x0, lerp(floor, sagAt(1, ((z - z0) / deep) * 2 - 1), v), z)
      }),
    ),
  )
  return group
})
