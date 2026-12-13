import { lib } from './tag'
import * as THREE from 'three'
import { woodOf } from './branches'
import { faceted } from './materials'
import { box, noShadow, seeded, standard, woodTexture } from './primitives'

/**
 * La pergola, d'après son modèle SketchUp (`pergolas.dae`, exporté en Collada et lu une fois ; il n'est pas dans le dépôt). Toutes les cotes
 * en viennent, en mètres. Dans son repère : x le long de sa longueur (son milieu à 0), y vers le haut (0 : le dessous des platines de ses
 * pieds), z en profondeur (0 : le bout des traverses d'un côté, `PERGOLA.deep` de l'autre).
 */
/** La taille d'une pergola : sa longueur (celle des chevrons), sa profondeur (celle des traverses) et la hauteur du dessus (m). Sans rien : celle de la maison. */
export interface PergolaSize {
  length?: number
  depth?: number
  height?: number
}

/** Les cotes de celle de la maison. */
const HOUSE = { length: 5.106, depth: 2.21, height: 2.625 }

/**
 * Les cotes d'une pergola de cette taille, d'après celles de la maison : les places en long et en profondeur suivent la longueur et la profondeur, les sections de bois
 * ne changent pas, et la hauteur n'allonge que les poteaux.
 */
export const pergolaSpec = ({ length = HOUSE.length, depth = HOUSE.depth, height = HOUSE.height }: PergolaSize = {}) => {
  const [kl, kd, rise] = [length / HOUSE.length, depth / HOUSE.depth, height - HOUSE.height]
  const along = [-2.39, 0, 2.39]
  return {
    // Les six poteaux de 9 × 9 cm : trois le long de la longueur, sur deux rangs.
    posts: { along: along.map((x) => x * kl), rows: [0.565 * kd, 2.165 * kd], side: 0.09, tall: 2.31 + rise },
    // Les traverses : des planches de 28 × 145 mm posées par paires, de part et d'autre de chaque poteau, sur toute la profondeur.
    ties: { along: [-2.437, -2.342, -0.047, 0.048, 2.343, 2.438].map((x, index) => x + along[Math.floor(index / 2)] * (kl - 1)), thick: 0.028, tall: 0.145 },
    // Les chevrons : sept planches de 27 × 145 mm sur toute la longueur (elles dépassent des poteaux aux deux bouts).
    rafters: { rows: [0.245, 0.518, 0.612, 0.885, 1.365, 1.845, 2.118].map((z) => z * kd), long: length, thick: 0.027, tall: 0.145 },
    // Dix fils d'acier tendus en travers, au-dessus, pour les plantes grimpantes.
    wires: { along: [-2.045, -1.62, -1.195, -0.77, -0.345, 0.345, 0.77, 1.195, 1.62, 2.045].map((x) => x * kl), long: 2 * kd, at: 1.13 * kd },
    // Les jambes de force, à 45° : 65 cm de long, leur milieu à 24 cm du poteau.
    brace: { long: 0.651, wide: 0.067, tall: 0.09, out: 0.243, height: 2.362 + rise },
    deep: depth,
    // Le haut des planches du dessus, et la hauteur du pied en acier sous chaque poteau.
    top: height,
    foot: 0.17,
  }
}

export type PergolaSpec = ReturnType<typeof pergolaSpec>

/** La pergola de la maison. */
export const PERGOLA = pergolaSpec()

/** De la façade au rang de poteaux de devant, une fois la pergola collée au mur (m) : c'est aussi la ligne du muret qui borde la terrasse. */
export const PERGOLA_FRONT = PERGOLA.deep - PERGOLA.posts.rows[0]

/** La pergola : six poteaux sur pieds d'acier, leurs chapeaux, les traverses par paires, les chevrons, les jambes de force et les fils. */
export const buildPergola = lib(({ color = 0xc9a273, ...size }: PergolaSize & { color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const wood = standard(woodTexture(color, 163), 0.8)
  const steel = standard(0x3a3d42, 0.5, 0.6)
  const { posts, ties, rafters, wires, brace, deep, foot, top } = pergolaSpec(size)
  const beamY = top - rafters.tall / 2
  for (const x of posts.along) {
    for (const z of posts.rows) {
      // Le pied : une platine au sol, une tige, une platine sous le poteau ; puis le poteau et son chapeau.
      group.add(box(0.1, 0.005, 0.1, steel, x, 0.0025, z), box(0.02, 0.16, 0.02, steel, x, 0.085, z), box(0.07, 0.005, 0.07, steel, x, 0.1675, z))
      group.add(box(posts.side, posts.tall, posts.side, wood, x, foot + posts.tall / 2, z), box(0.067, 0.08, 0.067, wood, x, foot + posts.tall + 0.04, z))
      // Les jambes de force en profondeur : une de chaque côté du poteau, penchée vers le haut en s'éloignant de lui (là où la traverse continue).
      for (const side of [-1, 1]) {
        // Pas de jambe au-delà du bout des traverses.
        if (z + side * brace.out > deep - 0.1) continue
        const strut = box(brace.wide, brace.tall, brace.long, wood, x, brace.height, z + side * brace.out)
        strut.rotation.x = (-Math.PI / 4) * side
        group.add(strut)
      }
    }
  }
  // Les jambes de force dans la longueur : entre les poteaux d'un même rang, vers la travée.
  for (const z of posts.rows) {
    for (const [x, side] of [[posts.along[0], 1], [posts.along[1], -1], [posts.along[1], 1], [posts.along[2], -1]]) {
      const strut = box(brace.long, brace.tall, brace.wide, wood, x + side * brace.out, brace.height, z)
      strut.rotation.z = (Math.PI / 4) * side
      group.add(strut)
    }
  }
  for (const x of ties.along) group.add(box(ties.thick, ties.tall, deep, wood, x, beamY, deep / 2))
  for (const z of rafters.rows) group.add(box(rafters.long, rafters.tall, rafters.thick, wood, 0, beamY, z))
  // Aucun perchoir marqué : les oiseaux ne se posent pas sur la pergola (un projet, qu'on peut cacher).
  for (const x of wires.along) group.add(box(0.006, 0.006, wires.long, steel, x, top + 0.005, wires.at))
  return group
})

/**
 * La glycine de la pergola, dans le repère de celle-ci : un seul pied, au poteau d'angle de devant, du côté des marches ; son tronc
 * s'enroule autour du poteau, puis ses sarments partent sur le dessus, chacun à sa longueur : elle gagne à peu près la moitié de la
 * pergola, mais par avancées inégales, pas en nappe. Les feuilles suivent les sarments, et dessous pendent des grappes de fleurs mauves.
 */
export const wisteria = lib((seed: number, { spec = PERGOLA, amount = 1 }: { spec?: PergolaSpec; amount?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const rand = seeded(seed)
  const wood = woodOf(faceted(0x7a6f62, 0.95))
  const { limb } = wood
  // (La pergola est retournée : son rang de devant est le premier, et le bout des marches est celui des x négatifs.)
  const postX = spec.posts.along[0]
  const postZ = spec.posts.rows[0]
  const top = spec.top
  // Les sarments s'allongent avec la pergola.
  const stretch = spec.rafters.long / PERGOLA.rafters.long
  // Le tronc : une spirale serrée autour du poteau, du sol jusqu'aux chevrons.
  let last = new THREE.Vector3(postX + 0.09, 0, postZ)
  for (let step = 1; step <= 12; step += 1) {
    const turn = step * 1.1
    const next = new THREE.Vector3(postX + Math.cos(turn) * 0.085, (top * step) / 12, postZ + Math.sin(turn) * 0.085)
    limb(last, next, 0.04 - step * 0.0015, 0.04 - (step + 1) * 0.0015)
    last = next
  }
  // Les sarments : du haut du poteau, chacun file vers l'autre bout de la pergola en dérivant sur sa profondeur, et s'arrête où il veut
  // (certains tout près, d'autres au-delà du milieu). Les feuilles et les grappes se posent autour d'eux.
  const head = new THREE.Vector3(postX, top + 0.03, postZ)
  const leafSpots: THREE.Vector3[] = []
  for (let runner = 0; runner < Math.round(14 * amount); runner += 1) {
    // Dix restent sur sa moitié, sans la remplir toute ; quatre passent le milieu et gagnent un peu l'autre.
    const reach = (runner % 4 === 3 ? 2.6 + rand() * 1.2 : 0.6 + rand() * 1.7) * stretch
    const endZ = Math.min(spec.deep - 0.05, Math.max(0.05, postZ - 0.5 + rand() * spec.deep * 1.05))
    let from = head
    const steps = Math.max(2, Math.round(reach / 0.45))
    for (let step = 1; step <= steps; step += 1) {
      const share = step / steps
      const to = new THREE.Vector3(postX - 0.12 + reach * share + (rand() - 0.5) * 0.2, top + 0.03 + rand() * 0.05, postZ + (endZ - postZ) * share + (rand() - 0.5) * 0.25)
      limb(from, to, 0.02 - share * 0.012, 0.018 - share * 0.012)
      // Autour de ce tronçon : une poignée de places pour les feuilles.
      for (let spot = 0; spot < 6; spot += 1) leafSpots.push(from.clone().lerp(to, rand()).add(new THREE.Vector3((rand() - 0.5) * 0.45, rand() * 0.08, (rand() - 0.5) * 0.45)))
      from = to
    }
  }
  const dummy = new THREE.Object3D()
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), faceted(0x6aa84f, 0.9), leafSpots.length)
  leafSpots.forEach((at, index) => {
    // Quelques-unes retombent sous les chevrons.
    const droop = rand() < 0.2 ? rand() * 0.35 : 0
    const size = 0.07 + rand() * 0.08
    dummy.position.set(at.x, at.y - droop, at.z)
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3)
    dummy.scale.set(size, size * 0.45, size)
    dummy.updateMatrix()
    leaves.setMatrixAt(index, dummy.matrix)
  })
  // Les grappes : des cônes mauves pointe en bas, sous une feuille sur quatre.
  const hung = leafSpots.filter((_, index) => index % 4 === 0)
  const clusters = new THREE.InstancedMesh(new THREE.ConeGeometry(0.055, 1, 5), faceted(0xa98be0, 0.8), hung.length)
  hung.forEach((at, index) => {
    const long = 0.22 + rand() * 0.25
    dummy.position.set(at.x, top - spec.rafters.tall - long / 2 + 0.05, at.z)
    dummy.rotation.set(Math.PI + (rand() - 0.5) * 0.2, rand() * 3, (rand() - 0.5) * 0.2)
    dummy.scale.set(0.8 + rand() * 0.5, long, 0.8 + rand() * 0.5)
    dummy.updateMatrix()
    clusters.setMatrixAt(index, dummy.matrix)
  })
  wood.grow(group)
  group.add(leaves, noShadow(clusters))
  return group
})

/** La graine de la glycine de la maison. */
const WISTERIA_SEED = 83

/**
 * La pergola et sa glycine. `wisteriaOn` faux : la pergola nue ; `amount` : la quantité de sarments (1 : ceux de la maison). `dress` habille la glycine avant qu'elle
 * soit posée sur la pergola (la scène y ajoute son nom de légende et son genre).
 */
export const pergolaWithWisteria = lib(({
  seed = WISTERIA_SEED,
  amount = 1,
  wisteriaOn = true,
  dress = (vine: THREE.Group): THREE.Object3D => vine,
  ...options
}: PergolaSize & { color?: number; seed?: number; amount?: number; wisteriaOn?: boolean; dress?: (vine: THREE.Group) => THREE.Object3D } = {}): THREE.Group => {
  const pergola = buildPergola(options)
  if (wisteriaOn) pergola.add(dress(wisteria(seed, { spec: pergolaSpec(options), amount })))
  return pergola
})
