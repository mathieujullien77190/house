import * as THREE from 'three'
import { loungeMaterials, loungeSeat, loungeTable } from '@house/objects/garden'
import { box, facing, standard } from '@/components/House3D/primitives'
import { DECK, GRASS } from './constants'
import { SITE } from './layout'

/**
 * Le salon de jardin, sur la terrasse en ipé : un canapé de trois places le dos à la cage (il regarde le jardin), une table
 * basse devant lui, et deux fauteuils (le même siège, à une place) face à face aux deux bouts de la table. Métal crème, corde, coussins beiges.
 */
export const lounge = (group: THREE.Group): void => {
  const { cageZ1, treeX } = SITE
  const m = loungeMaterials()
  // (Le salon reste à sa place quand la terrasse s'agrandit vers le jardin : à 3 m de son bord côté cage.)
  const far = cageZ1 - 0.4 - 3
  const set = new THREE.Group()
  set.position.set(treeX, DECK.top, far)
  // Le canapé tourne le dos à la cage (et au bac du laurier, juste derrière lui) : il regarde le jardin.
  const sofa = facing(loungeSeat(3, m), 0, -1)
  sofa.position.set(0, 0, 1.4)
  const low = loungeTable(m)
  low.position.set(0, 0, 0.5)
  set.add(sofa, low)
  for (const side of [-1, 1]) {
    const chair = facing(loungeSeat(1, m), -side, 0)
    chair.position.set(side * 1.25, 0, 0.5)
    set.add(chair)
  }
  // Tout le salon (meubles et écarts entre eux) est 20 % plus petit que ses cotes de départ.
  set.scale.setScalar(0.8)
  group.add(set)
  // Une moustiquaire en rectangle englobe tout le salon : quatre chevrons de pin de 2 m au-dessus de la terrasse, sans rien qui les relie ; le voile blanc presque transparent
  // est accroché à leur tête et pend sous son poids : ses bords se creusent entre deux piquets, son dessus plus encore au milieu, et ses côtés descendent jusqu'à la terrasse.
  // (Son côté cage s'arrête 10 cm avant le bac du laurier, derrière le canapé.)
  const net = { wide: 3.6, deep: 2.35, tall: 2, z: far + 0.575, edgeSag: 0.12, middleSag: 0.1 }
  const veil = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  const [x0, x1, z0, z1] = [treeX - net.wide / 2, treeX + net.wide / 2, net.z - net.deep / 2, net.z + net.deep / 2]
  const top = DECK.top + net.tall
  // Les piquets : quatre chevrons de pin de 6 cm sur 6, qui traversent la terrasse (elle est percée pour eux) et sont plantés dans le sol dessous.
  const pine = standard(0xd9b98a, 0.8)
  const foot = GRASS - 0.1
  for (const [x, z] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1]]) group.add(box(0.06, top - foot, 0.06, pine, x, (top + foot) / 2, z))
  // La hauteur du voile en un point du dessus (`a`, `b` de -1 à 1 d'un bord à l'autre) : à la tête des piquets aux coins, creusé ailleurs.
  const sagAt = (a: number, b: number): number => top - net.edgeSag * (2 - a * a - b * b) - net.middleSag * (1 - a * a) * (1 - b * b)
  // Une nappe de voile, maillée (`cells` sur `cells`), dont chaque sommet est donné par `at(u, v)` (u et v de 0 à 1).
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
    // Les côtés : du bord du dessus (creusé entre deux piquets) jusqu'à la terrasse.
    ...[z0, z1].map((z) => sheet((u, v) => new THREE.Vector3(lerp(x0, x1, u), lerp(DECK.top, sagAt(u * 2 - 1, 1), v), z))),
    sheet((u, v) => new THREE.Vector3(x1, lerp(DECK.top, sagAt(1, u * 2 - 1), v), lerp(z0, z1, u))),
    // Côté maison, l'entrée : le voile est fendu au milieu, de haut en bas ; ses deux pans s'écartent un peu vers le bas (40 cm d'ouverture au pied, fermé en haut).
    ...[-1, 1].map((side) =>
      sheet((u, v) => {
        const opening = 0.2 * (1 - v)
        const edge = net.z + side * opening
        const z = side < 0 ? lerp(z0, edge, u) : lerp(edge, z1, u)
        return new THREE.Vector3(x0, lerp(DECK.top, sagAt(1, ((z - z0) / net.deep) * 2 - 1), v), z)
      }),
    ),
  )
}
