import * as THREE from 'three'
import { box, cylinder, facing, standard } from '@/components/Kitchen3D/primitives'
import { woodOf } from './branches'
import { DECK, GRASS } from './constants'
import { SITE } from './layout'

/** Les matières du salon de jardin : le métal crème de l'ossature, la corde beige foncé, les lattes claires de la table, les coussins. */
interface LoungeMaterials {
  metal: THREE.Material
  rope: THREE.Material
  slat: THREE.Material
  cushion: THREE.Material
}

/** La hauteur de l'assise, du bout des accoudoirs (devant) et du dossier (m). */
const SEAT = { level: 0.3, arm: 0.5, back: 0.72, deep: 0.72, corner: 0.2 }

/**
 * Un siège du salon de jardin (d'après photo), de tant de places : une ossature de métal crème (quatre pieds ronds, une assise à lattes), et
 * autour un arceau gainé de corde qui part du haut des pieds de devant, monte le long des côtés et fait le dossier, les coins arrondis ; des
 * brins de corde serrés le relient à l'assise. Dessus, des coussins : un d'assise et un de dossier par place. Il regarde vers +z.
 */
const seat = (places: number, m: LoungeMaterials): THREE.Group => {
  const group = new THREE.Group()
  const place = 0.6
  const wide = places * place + 0.16
  const { level, arm, back, deep, corner } = SEAT
  const [halfWide, halfDeep] = [wide / 2, deep / 2]
  group.add(box(wide - 0.04, 0.025, deep - 0.04, m.metal, 0, level - 0.0125, 0))
  for (const side of [-1, 1]) {
    group.add(cylinder(0.02, 0.02, arm, m.metal, side * halfWide, arm / 2, halfDeep, 12), cylinder(0.02, 0.02, level, m.metal, side * (halfWide - 0.05), level / 2, -halfDeep + 0.05, 12))
  }
  // L'arceau, vu de dessus : le côté gauche de l'avant vers l'arrière, un quart de rond, le dos, un quart de rond, le côté droit. Il monte le
  // long des côtés, de la hauteur des accoudoirs à celle du dossier.
  const path: THREE.Vector3[] = []
  const sideLong = deep - corner
  const rise = (share: number): number => arm + (back - arm) * Math.min(1, share) ** 0.8
  const steps = { side: Math.ceil(sideLong / 0.05), corner: 6, back: Math.ceil((wide - corner * 2) / 0.05) }
  for (let index = 0; index < steps.side; index += 1) path.push(new THREE.Vector3(-halfWide, rise(index / steps.side), halfDeep - (index / steps.side) * sideLong))
  for (let index = 0; index < steps.corner; index += 1) {
    const turn = (index / steps.corner) * (Math.PI / 2)
    path.push(new THREE.Vector3(-halfWide + corner - Math.cos(turn) * corner, back, -halfDeep + corner - Math.sin(turn) * corner))
  }
  for (let index = 0; index <= steps.back; index += 1) path.push(new THREE.Vector3(-halfWide + corner + (index / steps.back) * (wide - corner * 2), back, -halfDeep))
  // L'autre moitié : le miroir de la première.
  const mirrored = path.slice(0, steps.side + steps.corner).reverse().map((point) => new THREE.Vector3(-point.x, point.y, point.z))
  path.push(...mirrored)
  const cord = woodOf(m.rope)
  path.slice(1).forEach((point, index) => {
    cord.limb(path[index], point, 0.022, 0.022)
    // Un brin de corde descend de l'arceau au bord de l'assise, un peu en dedans.
    cord.limb(point, new THREE.Vector3(point.x * 0.96, level, point.z * 0.96), 0.004, 0.004)
  })
  cord.grow(group)
  for (let index = 0; index < places; index += 1) {
    const x = -((places - 1) * place) / 2 + index * place
    const pillow = box(place - 0.04, 0.36, 0.12, m.cushion, x, level + 0.3, -halfDeep + 0.16)
    pillow.rotation.x = -0.14
    group.add(box(place - 0.03, 0.1, deep - 0.12, m.cushion, x, level + 0.05, 0.03), pillow)
  }
  return group
}

/** La table basse (d'après photo) : un plateau de lattes claires en travers, dans un cadre, sur quatre pieds ronds de métal crème posés aux coins, qui dépassent un peu du plateau. */
const table = (m: LoungeMaterials): THREE.Group => {
  const group = new THREE.Group()
  const top = { long: 1.1, wide: 0.6, tall: 0.4, slats: 16 }
  group.add(box(top.long, 0.02, top.wide, m.slat, 0, top.tall - 0.02, 0))
  const pitch = (top.long - 0.06) / top.slats
  for (let slat = 0; slat < top.slats; slat += 1) group.add(box(pitch - 0.007, 0.012, top.wide - 0.06, m.slat, -top.long / 2 + 0.03 + pitch * (slat + 0.5), top.tall - 0.004, 0))
  // Le cadre : un jonc autour des lattes.
  for (const side of [-1, 1]) {
    group.add(box(top.long, 0.014, 0.025, m.slat, 0, top.tall - 0.003, side * (top.wide / 2 - 0.0125)), box(0.025, 0.014, top.wide, m.slat, side * (top.long / 2 - 0.0125), top.tall - 0.003, 0))
    for (const end of [-1, 1]) group.add(cylinder(0.022, 0.022, top.tall + 0.03, m.metal, end * (top.long / 2 + 0.012), (top.tall + 0.03) / 2, side * (top.wide / 2 + 0.012), 12))
  }
  return group
}

/**
 * Le salon de jardin, sur la terrasse en ipé : un canapé de trois places le dos à la cage (il regarde le jardin), une table
 * basse devant lui, et deux fauteuils (le même siège, à une place) face à face aux deux bouts de la table. Métal crème, corde, coussins beiges.
 */
export const lounge = (group: THREE.Group): void => {
  const { cageZ1, treeX } = SITE
  const m: LoungeMaterials = { metal: standard(0xd8d3c4, 0.6, 0.2), rope: standard(0x9b7c5e, 0.95), slat: standard(0xb99b74, 0.8), cushion: standard(0xdccfb4, 0.95) }
  // (Le salon reste à sa place quand la terrasse s'agrandit vers le jardin : à 3 m de son bord côté cage.)
  const far = cageZ1 - 0.4 - 3
  const set = new THREE.Group()
  set.position.set(treeX, DECK.top, far)
  // Le canapé tourne le dos à la cage (et au bac du laurier, juste derrière lui) : il regarde le jardin.
  const sofa = facing(seat(3, m), 0, -1)
  sofa.position.set(0, 0, 1.4)
  const low = table(m)
  low.position.set(0, 0, 0.5)
  set.add(sofa, low)
  for (const side of [-1, 1]) {
    const chair = facing(seat(1, m), -side, 0)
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
