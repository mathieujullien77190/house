import { lib } from './tag'
import * as THREE from 'three'
import { piecesOf, tuftsOf, woodOf } from './branches'
import { faceted } from './materials'
import { noShadow, seeded } from './primitives'

/** Une fougère : une touffe de frondes plates qui partent du cœur, montent, s'arquent et retombent tout autour, de plus en plus étroites. */
export const fern = lib((seed: number): THREE.Group => {
  const group = new THREE.Group()
  const rand = seeded(seed)
  // Les lames d'un même vert font un seul maillage.
  const greens = [0x4c8f3c, 0x5aa046, 0x3f7d34].map((color) => piecesOf(new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, side: THREE.DoubleSide })))
  const place = new THREE.Object3D()
  // Une foliole : une lame plate de 1 m sur 1 m, couchée, dont la base est à l'origine (on l'étire à la pose).
  const leafGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0)
  const leaflet = new THREE.Object3D()
  const fronds = 11 + Math.floor(rand() * 4)
  for (let frond = 0; frond < fronds; frond += 1) {
    const turn = (frond / fronds) * Math.PI * 2 + (rand() - 0.5) * 0.5
    const long = 0.75 + rand() * 0.5
    const material = greens[Math.floor(rand() * greens.length)]
    // La nervure passe par quatre points (écart au cœur, hauteur) ; entre eux, trois lames de plus en plus étroites.
    const spine: [number, number][] = [[0, 0], [0.14 * long, 0.2 * long], [0.32 * long, 0.3 * long], [0.5 * long, 0.2 * long + (rand() - 0.5) * 0.06]]
    spine.slice(1).forEach(([out, y], index) => {
      const [fromOut, fromY] = spine[index]
      const from = new THREE.Vector3(Math.cos(turn) * fromOut, fromY, Math.sin(turn) * fromOut)
      const to = new THREE.Vector3(Math.cos(turn) * out, y, Math.sin(turn) * out)
      place.position.copy(from).add(to).multiplyScalar(0.5)
      place.lookAt(to)
      place.updateMatrix()
      const span = from.distanceTo(to)
      // La nervure, fine ; de chaque côté, des folioles par paires qui s'écartent vers le bout et raccourcissent vers la pointe.
      material.add(new THREE.BoxGeometry(0.008, 0.006, span), place.matrix)
      const base = place.matrix.clone()
      for (let pair = 0; pair < 5; pair += 1) {
        const share = (index + pair / 5) / 3
        const reach = 0.1 * (1 - 0.7 * share)
        for (const side of [1, -1]) {
          leaflet.position.set(0, 0.002, -span / 2 + (span * (pair + 0.5)) / 5)
          leaflet.rotation.set(side * 0.15, side === 1 ? -0.95 : Math.PI + 0.95, 0)
          leaflet.scale.set(reach, 1, 0.02 * (1 - 0.4 * share) + 0.006)
          leaflet.updateMatrix()
          material.add(leafGeometry.clone(), base.clone().multiply(leaflet.matrix))
        }
      }
    })
  }
  for (const green of greens) green.grow(group)
  return group
})

/** Un oranger du Mexique, encore petit : une boule basse de feuilles luisantes, vert vif, piquée de quelques fleurs blanches. */
export const choisya = lib((seed: number): THREE.Group => {
  const group = new THREE.Group()
  const rand = seeded(seed)
  // Un maillage par vert pour les feuilles, un pour les fleurs.
  const greens = tuftsOf([0x4f9a3f, 0x5cab49].map((color) => faceted(color, 0.5)))
  const white = tuftsOf([faceted(0xfafaf5, 0.7)])
  for (let leaf = 0; leaf < 16; leaf += 1) {
    const turn = rand() * Math.PI * 2
    const wide = Math.sqrt(rand()) * 0.17
    const size = 0.07 + rand() * 0.04
    const at = new THREE.Vector3(Math.cos(turn) * wide, 0.08 + rand() * 0.25, Math.sin(turn) * wide)
    greens.add(leaf % greens.tints, at, [rand() * 3, rand() * 3, rand() * 3], [size, size, size])
  }
  for (let bloom = 0; bloom < 7; bloom += 1) {
    const turn = rand() * Math.PI * 2
    white.add(0, new THREE.Vector3(Math.cos(turn) * 0.16 * rand(), 0.33 + rand() * 0.08, Math.sin(turn) * 0.16 * rand()), [0, 0, 0], [0.025, 0.025, 0.025])
  }
  greens.grow(group)
  white.grow(group)
  return group
})

/** Un petit buis, de la taille d'un jeune oranger du Mexique (40 cm) : une boule taillée, serrée, de toutes petites feuilles vert sombre. */
export const boxwood = lib((seed: number): THREE.Group => {
  const group = new THREE.Group()
  const rand = seeded(seed)
  const greens = tuftsOf([0x2f5f2c, 0x3a6e33, 0x284f26].map((color) => faceted(color, 0.7)))
  for (let leaf = 0; leaf < 60; leaf += 1) {
    const turn = rand() * Math.PI * 2
    const lift = Math.acos(1 - rand() * 1.8)
    const size = 0.035 + rand() * 0.02
    const at = new THREE.Vector3(Math.cos(turn) * Math.sin(lift) * 0.16, 0.2 + Math.cos(lift) * 0.18, Math.sin(turn) * Math.sin(lift) * 0.16)
    greens.add(leaf % greens.tints, at, [rand() * 3, rand() * 3, rand() * 3], [size, size, size])
  }
  greens.grow(group)
  return group
})

/** Un hortensia : un buisson rond de feuilles vertes, et dessus de grosses boules de fleurs, roses et bleues. */
export const hydrangea = lib((seed: number): THREE.Group => {
  const group = new THREE.Group()
  const rand = seeded(seed)
  // Un maillage par vert pour les feuilles, un par teinte pour les boules de fleurs (plus rondes : un caillou plus fin).
  const greens = tuftsOf([0x3f7a38, 0x4a8a40].map((color) => faceted(color, 0.85)))
  const blooms = tuftsOf([0xd98fc4, 0x9aa8e6, 0xc7a0e0, 0xe6a8cf].map((color) => faceted(color, 0.8)), 1)
  for (let leaf = 0; leaf < 22; leaf += 1) {
    const turn = rand() * Math.PI * 2
    const wide = Math.sqrt(rand()) * 0.3
    const size = 0.1 + rand() * 0.05
    const at = new THREE.Vector3(Math.cos(turn) * wide, 0.12 + rand() * 0.38, Math.sin(turn) * wide)
    greens.add(leaf % greens.tints, at, [rand() * 3, rand() * 3, rand() * 3], [size, size, size])
  }
  for (let bloom = 0; bloom < 9; bloom += 1) {
    const turn = (bloom / 9) * Math.PI * 2 + rand()
    const wide = bloom < 3 ? rand() * 0.12 : 0.22 + rand() * 0.14
    const size = 0.08 + rand() * 0.03
    const tint = Math.floor(rand() * blooms.tints)
    blooms.add(tint, new THREE.Vector3(Math.cos(turn) * wide, bloom < 3 ? 0.6 + rand() * 0.06 : 0.42 + rand() * 0.14, Math.sin(turn) * wide), [0, 0, 0], [size, size * 0.8, size])
  }
  greens.grow(group)
  blooms.grow(group)
  return group
})

/**
 * Un buisson de cette hauteur, étiré sur cette longueur (le long de z) : une masse allongée de touffes de feuilles, pas très serrées (on
 * voit ses tiges au travers), sur une rangée de tiges ; avec `bloom`, il est piqué de fleurs de cette couleur, surtout en haut.
 * `seed` fixe le hasard.
 */
export const bush = lib((seed: number, height: number, long: number, bloom?: number): THREE.Group => {
  const group = new THREE.Group()
  const rand = seeded(seed)
  // Un maillage par vert pour les feuilles, un pour les tiges, un pour les fleurs.
  const greens = tuftsOf([0x3f7a38, 0x4a8a40, 0x356b31].map((color) => faceted(color, 0.85)))
  const wood = woodOf(faceted(0x4a3b30, 0.95))
  const { limb } = wood
  const wide = 0.42
  const stems = Math.max(5, Math.round(long * 4))
  for (let stem = 0; stem < stems; stem += 1) {
    const z = -long / 2 + 0.15 + (stem / (stems - 1)) * (long - 0.3)
    limb(new THREE.Vector3((rand() - 0.5) * 0.1, 0, z * 0.6), new THREE.Vector3((rand() - 0.5) * wide, height * (0.55 + rand() * 0.3), z + (rand() - 0.5) * 0.3), 0.02, 0.008)
  }
  const flowers = bloom === undefined ? null : tuftsOf([faceted(bloom, 0.7)])
  const tufts = Math.round(long * 42)
  for (let leaf = 0; leaf < tufts; leaf += 1) {
    const turn = rand() * Math.PI * 2
    const rise = rand()
    // La largeur de la masse à cette hauteur : étroite au pied, pleine à mi-hauteur, arrondie en haut.
    const reach = Math.sin(Math.PI * (0.12 + rise * 0.8)) * Math.sqrt(rand())
    const at = new THREE.Vector3(Math.cos(turn) * reach * wide, 0.12 + rise * (height - 0.2), Math.sin(turn) * reach * (long / 2))
    const size = 0.09 + rand() * 0.06
    greens.add(leaf % greens.tints, at, [rand() * 3, rand() * 3, rand() * 3], [size, size, size])
    if (flowers && rise > 0.35 && rand() < 0.45) {
      const big = 0.035 + rand() * 0.02
      flowers.add(0, new THREE.Vector3(at.x * 1.12, at.y + 0.08, at.z), [0, 0, 0], [big, big, big])
    }
  }
  wood.grow(group)
  greens.grow(group)
  flowers?.grow(group)
  return group
})

/**
 * Un massif de grandes fleurs, au pied d'un arbre : des tiges droites de cette hauteur à peu près, semées dans un rond de ce rayon, chacune
 * avec deux feuilles et, en haut, sa fleur de cette couleur. Trois maillages (tiges, feuilles, fleurs). `seed` fixe le hasard ; `keep` écarte les places où rien ne pousse.
 * Trop fin pour porter une ombre.
 */
export const flowerPatch = lib((seed: number, radius: number, height: number, color: number, keep: (x: number, z: number) => boolean = () => true, tries = 45): THREE.Group => {
  const group = new THREE.Group()
  const rand = seeded(seed)
  // Les pieds : tirés dans le rond, sauf là où il ne pousse rien (`keep` : la place est-elle bonne, dans le repère du massif).
  const feet: [number, number][] = []
  for (let attempt = 0; attempt < tries; attempt += 1) {
    const turn = rand() * Math.PI * 2
    const reach = 0.25 + Math.sqrt(rand()) * (radius - 0.25)
    const foot: [number, number] = [Math.cos(turn) * reach, Math.sin(turn) * reach]
    if (keep(foot[0], foot[1])) feet.push(foot)
  }
  const count = feet.length
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.008, 1, 5), faceted(0x4f8a3f, 0.9), count)
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), faceted(0x5a9a48, 0.9), count * 2)
  const blooms = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), faceted(color, 0.7), count)
  const dummy = new THREE.Object3D()
  for (let stem = 0; stem < count; stem += 1) {
    const [x, z] = feet[stem]
    const tall = height * (0.75 + rand() * 0.4)
    dummy.rotation.set(0, 0, 0)
    dummy.position.set(x, tall / 2, z)
    dummy.scale.set(1, tall, 1)
    dummy.updateMatrix()
    stems.setMatrixAt(stem, dummy.matrix)
    for (let leaf = 0; leaf < 2; leaf += 1) {
      const side = rand() * Math.PI * 2
      dummy.position.set(x + Math.cos(side) * 0.05, tall * (0.3 + leaf * 0.25), z + Math.sin(side) * 0.05)
      dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3)
      dummy.scale.set(0.05, 0.015, 0.03)
      dummy.updateMatrix()
      leaves.setMatrixAt(stem * 2 + leaf, dummy.matrix)
    }
    const size = 0.04 + rand() * 0.025
    dummy.position.set(x, tall + size * 0.5, z)
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3)
    dummy.scale.set(size, size * 0.8, size)
    dummy.updateMatrix()
    blooms.setMatrixAt(stem, dummy.matrix)
  }
  group.add(noShadow(stems), noShadow(leaves), noShadow(blooms))
  return group
})

/**
 * Un conifère jamais taillé, pris dans une haie qui court le long de z : un tronc nu jusqu'à 1 m, puis une masse de touffes sombres, à peine
 * plus étroite en haut, étirée le long de la haie ; au-dessus de `over` (m), des branches partent vers −x (par-dessus la cage) avec leurs touffes.
 * `tall` : sa hauteur (m). `mingle` : jusqu'où ses branches s'allongent le long de la haie, vers −z, pour se mêler à l'arbre voisin (m).
 */
export const wildConifer = lib((seed: number, tall: number, over: number, mingle: number): THREE.Group => {
  const group = new THREE.Group()
  const rand = seeded(seed)
  const wood = woodOf(faceted(0x4a3a2c, 0.95))
  const lean = new THREE.Vector3((rand() - 0.5) * 0.2, tall * 0.95, (rand() - 0.5) * 0.3)
  wood.limb(new THREE.Vector3(0, 0, 0), lean, 0.07, 0.015)
  // Du plus sombre au plus clair : le cœur de l'arbre est plus foncé que son pourtour (`out` : de 0, au tronc, à 1, au bord).
  const greens = tuftsOf([0x1a3622, 0x234529, 0x2f5a35, 0x3f7040].map((color) => faceted(color, 0.95)))
  const tuft = (at: THREE.Vector3, size: number, out: number): void =>
    greens.add(Math.min(greens.tints - 1, Math.floor(out * 3 + rand())), at, [rand() * 3, rand() * 3, rand() * 3], [size, size * (0.7 + rand() * 0.5), size])
  const low = 1 / tall
  for (let index = 0; index < 85; index += 1) {
    const share = low + rand() * (1 - low)
    // Une masse presque droite : elle ne s'affine que sur son dernier tiers ; deux fois plus longue le long de la haie qu'en travers.
    const wide = (0.3 + rand() * 0.45) * Math.min(1, (1 - share) * 3 + 0.25)
    const turn = rand() * Math.PI * 2
    tuft(lean.clone().multiplyScalar(share).add(new THREE.Vector3(Math.cos(turn) * wide, (rand() - 0.5) * 0.15, Math.sin(turn) * wide * 2)), 0.2 + rand() * 0.14, wide / 0.75)
  }
  // Les branches qui passent par-dessus la cage : elles partent du tronc au-dessus de `over`, s'allongent vers −x en retombant un peu.
  for (let branch = 0; branch < 7; branch += 1) {
    const from = lean.clone().multiplyScalar((over + 0.15 + rand() * (tall * 0.9 - over - 0.15)) / lean.y)
    const reach = 0.7 + rand() * 0.9
    const to = from.clone().add(new THREE.Vector3(-reach, -0.05 - rand() * 0.2, (rand() - 0.5) * 1.6))
    to.y = Math.max(over + 0.12, to.y)
    wood.limb(from, to, 0.025, 0.008)
    for (let index = 0; index < 5; index += 1) tuft(from.clone().lerp(to, 0.35 + index * 0.16).add(new THREE.Vector3(0, (rand() - 0.3) * 0.1, (rand() - 0.5) * 0.2)), 0.13 + rand() * 0.1, 0.4 + index * 0.15)
  }
  // Les branches qui vont se mêler au voisin : elles filent le long de la haie, garnies de touffes jusqu'au bout.
  for (let branch = 0; branch < 7; branch += 1) {
    const from = lean.clone().multiplyScalar(0.4 + rand() * 0.5)
    const to = from.clone().add(new THREE.Vector3((rand() - 0.5) * 0.6, (rand() - 0.4) * 0.5, -mingle * (0.75 + rand() * 0.4)))
    wood.limb(from, to, 0.025, 0.008)
    for (let index = 0; index < 7; index += 1) tuft(from.clone().lerp(to, 0.3 + index * 0.115).add(new THREE.Vector3((rand() - 0.5) * 0.25, (rand() - 0.5) * 0.25, 0)), 0.15 + rand() * 0.12, 0.4 + index * 0.1)
  }
  wood.grow(group)
  greens.grow(group)
  return group
})

/** Un arbre à feuilles claires pris dans une haie : un tronc nu, quelques branches qui s'écartent, et une couronne haute de touffes vert tendre. `tall` : sa hauteur (m). */
export const paleTree = lib((seed: number, tall: number): THREE.Group => {
  const group = new THREE.Group()
  const rand = seeded(seed)
  const wood = woodOf(faceted(0x6a5a48, 0.95))
  const top = new THREE.Vector3((rand() - 0.5) * 0.3, tall * 0.8, (rand() - 0.5) * 0.3)
  wood.limb(new THREE.Vector3(0, 0, 0), top, 0.06, 0.02)
  const greens = tuftsOf([0x8fc25a, 0xa3d16a, 0x7fb552, 0xb4d97c].map((color) => faceted(color, 0.85)))
  const heart = top.clone().multiplyScalar(0.8)
  for (let branch = 0; branch < 6; branch += 1) {
    const turn = (branch / 6) * Math.PI * 2 + rand()
    const from = top.clone().multiplyScalar(0.45 + rand() * 0.4)
    wood.limb(from, from.clone().add(new THREE.Vector3(Math.cos(turn) * 0.7, 0.4 + rand() * 0.5, Math.sin(turn) * 0.7)), 0.025, 0.008)
  }
  for (let tuft = 0; tuft < 60; tuft += 1) {
    // Une couronne en œuf : plus haute que large.
    const turn = rand() * Math.PI * 2
    const rise = (rand() - 0.5) * 2
    const wide = Math.sqrt(1 - rise * rise) * (0.5 + rand() * 0.5) * 0.95
    const size = 0.2 + rand() * 0.14
    greens.add(tuft % greens.tints, heart.clone().add(new THREE.Vector3(Math.cos(turn) * wide, rise * tall * 0.3, Math.sin(turn) * wide)), [rand() * 3, rand() * 3, rand() * 3], [size, size * 0.8, size])
  }
  wood.grow(group)
  greens.grow(group)
  return group
})

/**
 * Un romarin touffu : une touffe qui part de l'intérieur (un cœur dense, au pied) et file vers l'extérieur : une quinzaine de tiges ligneuses
 * rayonnent du centre, montent puis s'arquent vers le dehors, de plus en plus garnies de touffes d'aiguilles sombres vers le bout, où se
 * trouvent de petites fleurs bleu pâle.
 */
export const rosemary = lib((seed: number): THREE.Group => {
  const group = new THREE.Group()
  const rand = seeded(seed)
  const wood = woodOf(faceted(0x5b4a38, 0.95))
  const greens = tuftsOf([0x4a6b45, 0x3d5c3b, 0x56774a, 0x33503a].map((color) => faceted(color, 0.9)))
  const blue = tuftsOf([faceted(0x9db8e0, 0.7)], 1)
  // Le cœur : quelques touffes serrées au centre.
  for (let core = 0; core < 12; core += 1) {
    const turn = rand() * Math.PI * 2
    const wide = rand() * 0.18
    const size = 0.1 + rand() * 0.07
    greens.add(Math.floor(rand() * greens.tints), new THREE.Vector3(Math.cos(turn) * wide, 0.12 + rand() * 0.22, Math.sin(turn) * wide), [rand() * 3, rand() * 3, rand() * 3], [size, size * 1.1, size])
  }
  for (let stem = 0; stem < 15; stem += 1) {
    const turn = (stem / 15) * Math.PI * 2 + (rand() - 0.5) * 0.4
    const out = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn))
    const reach = 0.55 + rand() * 0.45
    const rise = 0.35 + rand() * 0.3
    let last = new THREE.Vector3(0, 0.03, 0)
    for (let step = 1; step <= 6; step += 1) {
      const t = step / 6
      // La tige monte vite puis s'arque : de plus en plus vers l'extérieur, de moins en moins vers le haut.
      const at = out.clone().multiplyScalar(reach * t * t * 0.8 + reach * t * 0.2).setY(0.03 + rise * (1 - (1 - t) ** 2) * (1 - t * 0.25))
      wood.limb(last, at, 0.014 * (1 - t * 0.6), 0.014 * (1 - (t + 1 / 6) * 0.6))
      last = at
      // Les touffes se multiplient et grossissent vers le bout.
      for (let tuft = 0; tuft < (step >= 3 ? 2 : 1); tuft += 1) {
        const size = 0.07 + t * 0.06 + rand() * 0.03
        greens.add(Math.floor(rand() * greens.tints), at.clone().add(new THREE.Vector3((rand() - 0.5) * 0.1, (rand() - 0.3) * 0.08, (rand() - 0.5) * 0.1)), [rand() * 3, rand() * 3, rand() * 3], [size * 0.8, size * 1.15, size * 0.8])
      }
      if (step >= 5 && rand() < 0.7) blue.add(0, at.clone().add(new THREE.Vector3(0, 0.07, 0)), [0, 0, 0], [0.022, 0.022, 0.022])
    }
  }
  wood.grow(group)
  greens.grow(group)
  blue.grow(group)
  return group
})
