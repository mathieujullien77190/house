import * as THREE from 'three'
import { wirePanel } from './beds'
import { tuftsOf, woodOf } from './branches'
import { faceted } from './materials'
import { box, cylinder, standard, woodTexture } from './primitives'
import { lib } from './tag'

// Les légumes et les plantes du potager. `rand` : le tirage, partagé quand plusieurs se suivent (l'ordre des tirages fait la forme).

/** Les petites choses ne portent pas d'ombre. */
const noShadow = (object: THREE.Object3D): void => {
  object.userData.noShadow = true
}

/** Des haricots grimpants sur les deux pans d'un treillis (`rebarTunnel`). Origine au pied du treillis, au milieu. */
export const beanPlants = lib((beanRand: () => number): THREE.Group => {
  const group = new THREE.Group()
  // Un point d'un panneau : `side` le panneau, `along` sa place en long (m, depuis son milieu), `up` sa hauteur le long du panneau (m).
  const [trellisX, trellisBase, trellisZ] = [0, 0, 0]
  const onTrellis = (side: number, along: number, up: number): THREE.Vector3 => new THREE.Vector3(trellisX + side * 0.45 - up * Math.sin(side * 0.35), trellisBase + up * Math.cos(0.35), trellisZ + along)
  const beanStems = woodOf(faceted(0x4f8a3a, 0.9))
  const beanLeaves = tuftsOf([0x4f9a3f, 0x5cab48, 0x418436].map((color) => faceted(color, 0.9)))
  const pods = tuftsOf([0x8fbf5a, 0x7fb04e].map((color) => faceted(color, 0.8)))
  for (const side of [-1, 1]) {
    for (let stem = 0; stem < 8; stem += 1) {
      const lane = -1.05 + stem * 0.3 + (beanRand() - 0.5) * 0.1
      const reach = 1 + beanRand() * 0.3
      const at = (step: number): THREE.Vector3 => onTrellis(side, lane + Math.sin(step * 1.3 + stem) * 0.06, (step / 10) * reach)
      beanStems.limb(new THREE.Vector3(trellisX + side * 0.3, trellisBase - 0.06, trellisZ + lane), at(0), 0.006, 0.005)
      for (let step = 0; step < 10; step += 1) {
        beanStems.limb(at(step), at(step + 1), 0.005, 0.004)
        const size = 0.05 + beanRand() * 0.035
        beanLeaves.add(step % beanLeaves.tints, at(step + beanRand()).add(new THREE.Vector3((beanRand() - 0.5) * 0.08, 0, (beanRand() - 0.5) * 0.12)), [beanRand() * 3, beanRand() * 3, beanRand() * 3], [size, size * 0.5, size])
        if (step > 2 && beanRand() < 0.35) pods.add(step % pods.tints, at(step).add(new THREE.Vector3(-side * 0.04, -0.07, (beanRand() - 0.5) * 0.08)), [0, 0, (beanRand() - 0.5) * 0.4], [0.013, 0.07, 0.013])
      }
    }
  }
  beanStems.grow(group)
  beanLeaves.grow(group)
  for (const pod of pods.grow(group)) noShadow(pod)
  return group
})

/** Un pied de courgette qui remplit son bac : de grandes feuilles en gerbe, des fleurs jaunes et deux courgettes. Origine au milieu du dessus du bac. */
export const courgettePlant = lib((beanRand: () => number): THREE.Group => {
  const group = new THREE.Group()
  const heart = new THREE.Vector3(0, -0.07, 0)
  const squashStems = woodOf(faceted(0x5d9440, 0.9))
  const squashLeaves = tuftsOf([0x3f8436, 0x4a9340, 0x35752f].map((color) => faceted(color, 0.9)))
  const squashFlowers = tuftsOf([faceted(0xf2c531, 0.7)])
  for (let leaf = 0; leaf < 18; leaf += 1) {
    const turn = leaf * 2.4 + beanRand() * 0.5
    const far = 0.14 + beanRand() * 0.36
    const tip = heart.clone().add(new THREE.Vector3(Math.cos(turn) * far, 0.16 + beanRand() * 0.26, Math.sin(turn) * far))
    squashStems.limb(heart, tip, 0.012, 0.007)
    const size = 0.13 + beanRand() * 0.06
    squashLeaves.add(leaf % squashLeaves.tints, tip, [(beanRand() - 0.5) * 0.7, beanRand() * 3, (beanRand() - 0.5) * 0.7], [size, 0.02, size])
    if (leaf % 6 === 0) squashFlowers.add(0, heart.clone().add(new THREE.Vector3(Math.cos(turn + 1) * 0.18, 0.1, Math.sin(turn + 1) * 0.18)), [beanRand(), beanRand() * 3, beanRand()], [0.05, 0.035, 0.05])
  }
  squashStems.grow(group)
  squashLeaves.grow(group)
  for (const flower of squashFlowers.grow(group)) noShadow(flower)
  const zucchini = faceted(0x2f5f2c, 0.6)
  for (const [turn, far] of [[0.6, 0.22], [3.5, 0.26]]) {
    const fruit = cylinder(0.03, 0.035, 0.26, zucchini, heart.x + Math.cos(turn) * far, heart.y + 0.04, heart.z + Math.sin(turn) * far, 7)
    fruit.rotation.set(Math.PI / 2, 0, turn)
    group.add(fruit)
  }
  return group
})

/** Six pieds de tomate sur deux rangs, chacun le long d'un tuteur d'acier en spirale. Origine au milieu du dessus du bac. */
export const tomatoPlants = lib((beanRand: () => number): THREE.Group => {
  const group = new THREE.Group()
  const stakes = woodOf(faceted(0x9aa0a6, 0.4))
  const tomatoStems = woodOf(faceted(0x4f8a3a, 0.9))
  const tomatoLeaves = tuftsOf([0x3f7f38, 0x4a8f42, 0x356f31].map((color) => faceted(color, 0.9)))
  const tomatoes = tuftsOf([0xd23a2e, 0xc92f25, 0xe0542e, 0x7fae4a].map((color) => faceted(color, 0.5)), 1)
  for (let plant = 0; plant < 6; plant += 1) {
    const foot = new THREE.Vector3(((plant % 3) - 1) * 0.55, -0.07, plant < 3 ? -0.22 : 0.22)
    const spiral = (step: number): THREE.Vector3 => foot.clone().add(new THREE.Vector3(Math.cos(step * 0.9) * 0.035, (step / 28) * 1.6, Math.sin(step * 0.9) * 0.035))
    for (let step = 0; step < 28; step += 1) stakes.limb(spiral(step), spiral(step + 1), 0.004, 0.004)
    const tall = 1.15 + beanRand() * 0.35
    tomatoStems.limb(foot, foot.clone().setY(foot.y + tall), 0.009, 0.006)
    for (let leaf = 0; leaf < 13; leaf += 1) {
      const turn = leaf * 2.4 + beanRand()
      const size = 0.07 + beanRand() * 0.04
      const at = foot.clone().add(new THREE.Vector3(Math.cos(turn) * (0.09 + beanRand() * 0.08), 0.12 + (leaf / 13) * (tall - 0.1), Math.sin(turn) * (0.09 + beanRand() * 0.08)))
      tomatoLeaves.add(leaf % tomatoLeaves.tints, at, [beanRand() * 3, beanRand() * 3, beanRand() * 3], [size, size * 0.55, size])
      if (leaf % 3 === 1) tomatoes.add(Math.floor(beanRand() * tomatoes.tints), at.clone().add(new THREE.Vector3(Math.cos(turn) * 0.04, -0.07, Math.sin(turn) * 0.04)), [0, 0, 0], [0.032, 0.03, 0.032])
    }
  }
  stakes.grow(group)
  tomatoStems.grow(group)
  tomatoLeaves.grow(group)
  for (const tomato of tomatoes.grow(group)) noShadow(tomato)
  return group
})

/** Des fraisiers en touffes basses sur trois rangs, avec leurs fraises. Origine au milieu du dessus du bac. */
export const strawberryPlants = lib((beanRand: () => number): THREE.Group => {
  const group = new THREE.Group()
  const strawLeaves = tuftsOf([0x3f8436, 0x4c9442, 0x35752f].map((color) => faceted(color, 0.9)))
  const strawberries = tuftsOf([0xd62f3a, 0xc4242f].map((color) => faceted(color, 0.5)), 1)
  for (let plant = 0; plant < 18; plant += 1) {
    const at = new THREE.Vector3(((plant % 6) - 2.5) * 0.27 + (beanRand() - 0.5) * 0.06, -0.04, (Math.floor(plant / 6) - 1) * 0.27 + (beanRand() - 0.5) * 0.06)
    for (let leaf = 0; leaf < 4; leaf += 1) {
      const turn = leaf * 1.6 + beanRand()
      strawLeaves.add(leaf % strawLeaves.tints, at.clone().add(new THREE.Vector3(Math.cos(turn) * 0.06, beanRand() * 0.04, Math.sin(turn) * 0.06)), [beanRand() * 3, beanRand() * 3, beanRand() * 3], [0.06, 0.03, 0.06])
    }
    for (let fruit = 0; fruit < 2; fruit += 1) {
      const turn = beanRand() * Math.PI * 2
      strawberries.add(fruit % strawberries.tints, at.clone().add(new THREE.Vector3(Math.cos(turn) * 0.1, -0.01, Math.sin(turn) * 0.1)), [0, 0, 0], [0.017, 0.022, 0.017])
    }
  }
  strawLeaves.grow(group)
  for (const fruit of strawberries.grow(group)) noShadow(fruit)
  return group
})

/** Des salades en rosettes sur trois rangs, vertes et quelques rouges. Origine au milieu du dessus du bac. */
export const lettuces = lib((beanRand: () => number): THREE.Group => {
  const group = new THREE.Group()
  const saladLeaves = tuftsOf([0x9ccb52, 0x78b445, 0x5f9e3a, 0x8f3d3c].map((color) => faceted(color, 0.85)))
  for (let head = 0; head < 15; head += 1) {
    const at = new THREE.Vector3(((head % 5) - 2) * 0.34 + (beanRand() - 0.5) * 0.05, -0.05, (Math.floor(head / 5) - 1) * 0.3 + (beanRand() - 0.5) * 0.05)
    const tint = beanRand() < 0.2 ? 3 : Math.floor(beanRand() * 3)
    for (let leaf = 0; leaf < 11; leaf += 1) {
      const turn = leaf * 2.4 + beanRand() * 0.6
      const ring = leaf % 3
      const reach = 0.03 + ring * 0.035
      saladLeaves.add(tint, at.clone().add(new THREE.Vector3(Math.cos(turn) * reach, 0.02 + (2 - ring) * 0.025, Math.sin(turn) * reach)), [0, -turn, 0.9 - ring * 0.3], [0.085 + ring * 0.01, 0.03, 0.06])
    }
  }
  saladLeaves.grow(group)
  return group
})

/** La vigne qui court sur le claustra en équerre : un cep au coin, des feuilles sur les deux faces et des grappes. Origine au coin, au sol ; `crest` : la hauteur de son haut, `foot` : celle de son pied. */
export const cornerVine = lib((rand: () => number, { crest = 1.72, foot = 0 }: { crest?: number; foot?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const [cornerX, cornerZ, LOW] = [0, 0, -foot]
  const onScreen = (along: number): THREE.Vector3 => (along < 0 ? new THREE.Vector3(cornerX + along * 1.2, 0, cornerZ) : new THREE.Vector3(cornerX, 0, cornerZ - along * 2.2))
  const cep = woodOf(faceted(0x5a4a3a, 0.95))
  cep.limb(new THREE.Vector3(cornerX + 0.07, -LOW, cornerZ + 0.07), new THREE.Vector3(cornerX + 0.06, crest, cornerZ + 0.05), 0.022, 0.014)
  for (let piece = 0; piece < 16; piece += 1) {
    const [from, to] = [-1 + piece / 8, -1 + (piece + 1) / 8]
    cep.limb(onScreen(from).setY(crest + Math.sin(piece * 1.7) * 0.05), onScreen(to).setY(crest + Math.sin((piece + 1) * 1.7) * 0.05), 0.012, 0.01)
  }
  cep.grow(group)
  const vineLeaves = tuftsOf([0x4f8f3a, 0x5c9e42, 0x3f7a34].map((color) => faceted(color, 0.85)))
  for (let leaf = 0; leaf < 150; leaf += 1) {
    const at = onScreen(-1 + rand() * 2)
    const size = 0.07 + rand() * 0.06
    // Plus de feuilles en haut : la hauteur est tirée vers la crête.
    at.y = crest + 0.1 - rand() ** 2 * 1.5
    const off = (rand() < 0.5 ? -1 : 1) * (0.05 + rand() * 0.05)
    at.x += off
    at.z += off
    vineLeaves.add(leaf % vineLeaves.tints, at, [rand() * 3, rand() * 3, rand() * 3], [size, size * 0.6, size])
  }
  vineLeaves.grow(group)
  const grapes = tuftsOf([0x4a2a5e, 0x3a2350, 0x5b3470].map((color) => faceted(color, 0.5)), 1)
  for (let bunch = 0; bunch < 7; bunch += 1) {
    const top = onScreen(-1 + rand() * 2).setY(crest - 0.15 - rand() * 0.4).add(new THREE.Vector3(0.07, 0, 0.07))
    for (let grain = 0; grain < 9; grain += 1) {
      const down = rand() * 0.14
      const wide = (0.14 - down) * 0.22
      grapes.add(grain % grapes.tints, top.clone().add(new THREE.Vector3((rand() - 0.5) * wide * 2, -down, (rand() - 0.5) * wide * 2)), [0, 0, 0], [0.017, 0.017, 0.017])
    }
  }
  for (const mesh of grapes.grow(group)) noShadow(mesh)
  return group
})

/** Une vigne sur un panneau de treillis à béton : un cep à chaque bout, des feuilles, des grappes. Origine au pied du panneau, en son milieu. */
export const panelVine = lib((rand: () => number, { long = 3, tall = 1.8 }: { long?: number; tall?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const mesh = { long, tall, x: 0, z: 0 }
  const floor = 0
  const onMesh = (along: number, height: number): THREE.Vector3 => new THREE.Vector3(mesh.x + (along - 0.5) * mesh.long, floor + height, mesh.z)
  const meshCep = woodOf(faceted(0x5a4a3a, 0.95))
  for (const [foot, way] of [[0.08, 1], [0.92, -1]]) {
    for (let piece = 0; piece < 10; piece += 1) {
      const at = (step: number): THREE.Vector3 => onMesh(foot + way * step * 0.045, Math.min(mesh.tall - 0.1, step * 0.24)).add(new THREE.Vector3(0, 0, Math.sin(step * 1.9) * 0.03))
      meshCep.limb(at(piece), at(piece + 1), 0.018 - piece * 0.001, 0.017 - piece * 0.001)
    }
  }
  meshCep.grow(group)
  const meshLeaves = tuftsOf([0x4f8f3a, 0x5c9e42, 0x3f7a34].map((color) => faceted(color, 0.85)))
  for (let leaf = 0; leaf < 130; leaf += 1) {
    const size = 0.07 + rand() * 0.06
    const at = onMesh(rand(), mesh.tall + 0.08 - rand() ** 1.6 * 1.6).add(new THREE.Vector3(0, 0, (rand() - 0.5) * 0.16))
    meshLeaves.add(leaf % meshLeaves.tints, at, [rand() * 3, rand() * 3, rand() * 3], [size, size * 0.6, size])
  }
  meshLeaves.grow(group)
  const meshGrapes = tuftsOf([0x4a2a5e, 0x3a2350, 0x5b3470].map((color) => faceted(color, 0.5)), 1)
  for (let bunch = 0; bunch < 8; bunch += 1) {
    const top = onMesh(0.1 + rand() * 0.8, mesh.tall - 0.2 - rand() * 0.6).add(new THREE.Vector3(0, 0, 0.06))
    for (let grain = 0; grain < 9; grain += 1) {
      const down = rand() * 0.14
      const wide = (0.14 - down) * 0.22
      meshGrapes.add(grain % meshGrapes.tints, top.clone().add(new THREE.Vector3((rand() - 0.5) * wide * 2, -down, (rand() - 0.5) * wide * 2)), [0, 0, 0], [0.017, 0.017, 0.017])
    }
  }
  for (const grape of meshGrapes.grow(group)) noShadow(grape)
  return group
})

/** Une rangée de framboisiers : des cannes qui montent en s'arquant, des feuilles, des framboises. Origine au sol, au milieu de la rangée. */
export const raspberryCanes = lib((berryRand: () => number, { long = 3, wide = 0.3 }: { long?: number; wide?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const mesh = { long, x: 0 }
  const [floor, rowZ, rowWide] = [0, 0, wide]
  const canes = woodOf(faceted(0x5a4a3a, 0.95))
  const berryLeaves = tuftsOf([0x4f8f3a, 0x5c9e42, 0x3f7a34].map((color) => faceted(color, 0.85)))
  const berries = tuftsOf([faceted(0xc0263a, 0.6)], 1)
  for (let cane = 0; cane < 34; cane += 1) {
    const foot = new THREE.Vector3(mesh.x + (berryRand() - 0.5) * mesh.long, floor, rowZ + (berryRand() - 0.5) * rowWide * 0.6)
    const tall = 1.1 + berryRand() * 0.5
    const lean = new THREE.Vector3((berryRand() - 0.5) * 0.5, 0, (berryRand() - 0.5) * 0.4)
    // La canne monte, puis s'arque : elle penche de plus en plus en haut.
    const at = (step: number): THREE.Vector3 => foot.clone().add(lean.clone().multiplyScalar((step / 6) ** 2)).add(new THREE.Vector3(0, (tall * Math.sin((step / 6) * Math.PI * 0.45)) / Math.sin(Math.PI * 0.45), 0))
    for (let piece = 0; piece < 6; piece += 1) canes.limb(at(piece), at(piece + 1), 0.009, 0.007)
    for (let leaf = 0; leaf < 7; leaf += 1) {
      const size = 0.06 + berryRand() * 0.05
      const place = at(1.5 + berryRand() * 4.5).add(new THREE.Vector3((berryRand() - 0.5) * 0.14, 0, (berryRand() - 0.5) * 0.14))
      berryLeaves.add(leaf % berryLeaves.tints, place, [berryRand() * 3, berryRand() * 3, berryRand() * 3], [size, size * 0.6, size])
    }
    for (let berry = 0; berry < 3; berry += 1) {
      berries.add(berry % berries.tints, at(3 + berryRand() * 3).add(new THREE.Vector3((berryRand() - 0.5) * 0.1, -0.05, (berryRand() - 0.5) * 0.1)), [0, 0, 0], [0.012, 0.016, 0.012])
    }
  }
  canes.grow(group)
  berryLeaves.grow(group)
  for (const berry of berries.grow(group)) noShadow(berry)
  return group
})

/** Un tas de compost : un monticule brun, deux bosses, des débris clairs et verts. Origine au sol, au milieu. */
export const compostHeap = lib((rand: () => number, { wide = 0.6 }: { wide?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const [heapX, heapZ, heapWide, LOW] = [0, 0, wide, 0]
  const compost = faceted(0x3d2c1e, 1)
  for (const [dx, dz, size] of [[0, 0, 1], [0.45, 0.15, 0.6], [-0.4, -0.1, 0.55]]) {
    const lump = new THREE.Mesh(new THREE.IcosahedronGeometry(heapWide * size, 1), compost)
    lump.position.set(heapX + dx * heapWide * 1.4, -LOW, heapZ + dz * heapWide)
    lump.scale.set(1.3, 0.6, 1)
    lump.rotation.y = size * 2
    group.add(lump)
  }
  const scraps = tuftsOf([0xb9a070, 0x6f8f45, 0x8a6a45].map((color) => faceted(color, 1)))
  for (let scrap = 0; scrap < 28; scrap += 1) {
    const [turn, far] = [rand() * Math.PI * 2, Math.sqrt(rand()) * heapWide * 0.9]
    const size = 0.04 + rand() * 0.04
    const at = new THREE.Vector3(heapX + Math.cos(turn) * far * 1.3, -LOW + heapWide * 0.6 * Math.cos((far / heapWide) * 1.4) + 0.01, heapZ + Math.sin(turn) * far)
    scraps.add(scrap % scraps.tints, at, [rand() * 3, rand() * 3, rand() * 3], [size, size * 0.4, size])
  }
  for (const scrap of scraps.grow(group)) noShadow(scrap)
  return group
})

/** Une rose trémière : trois hampes, de grandes feuilles au pied, des fleurs roses étagées. Origine au sol. */
export const hollyhock = lib((rand: () => number): THREE.Group => {
  const group = new THREE.Group()
  const hollyAt = new THREE.Vector3()
  const stalks = woodOf(faceted(0x5d8a3e, 0.9))
  const hollyLeaves = tuftsOf([0x4f8f3a, 0x5c9e42].map((color) => faceted(color, 0.9)))
  const blooms = tuftsOf([0xe0608e, 0xd24a7c, 0xf08fb0].map((color) => faceted(color, 0.7)))
  for (const [stalk, tallOf] of [3, 2.6, 2.1].entries()) {
    const foot = hollyAt.clone().add(new THREE.Vector3((stalk - 1) * 0.09, 0, (stalk % 2) * 0.1 - 0.05))
    const top = foot.clone().add(new THREE.Vector3((rand() - 0.5) * 0.25, tallOf, (rand() - 0.5) * 0.25))
    stalks.limb(foot, top, 0.022, 0.008)
    for (let leaf = 0; leaf < 5; leaf += 1) {
      const turn = rand() * Math.PI * 2
      const at = foot.clone().lerp(top, 0.03 + leaf * 0.05).add(new THREE.Vector3(Math.cos(turn) * 0.16, 0, Math.sin(turn) * 0.16))
      hollyLeaves.add(leaf % hollyLeaves.tints, at, [(rand() - 0.5) * 0.6, rand() * 3, (rand() - 0.5) * 0.6], [0.15, 0.03, 0.15])
    }
    const flowers = Math.round(tallOf * 5)
    for (let flower = 0; flower < flowers; flower += 1) {
      const share = 0.35 + (flower / flowers) * 0.65
      const turn = flower * 2.4
      // Les fleurs rapetissent vers le haut ; les dernières sont des boutons.
      const size = 0.075 * (1.15 - share * 0.75)
      const at = foot.clone().lerp(top, share).add(new THREE.Vector3(Math.cos(turn) * 0.05, 0, Math.sin(turn) * 0.05))
      blooms.add(flower % blooms.tints, at, [Math.cos(turn) * 1.2, turn, Math.sin(turn) * 1.2], [size, size * 0.45, size])
    }
  }
  stalks.grow(group)
  hollyLeaves.grow(group)
  for (const bloom of blooms.grow(group)) noShadow(bloom)
  return group
})

/** Un claustra : deux poteaux et des lattes horizontales ajourées, d'un point à l'autre (le long de x ou de z), à partir de `floor`. */
export const slatScreen = lib((from: [number, number], to: [number, number], wood: THREE.Material = standard(woodTexture(0xcda878, 223), 0.85), floor = 0, tall = 1.8): THREE.Group => {
  const group = new THREE.Group()
  const [long, alongX] = [Math.hypot(to[0] - from[0], to[1] - from[1]), from[1] === to[1]]
  const [x, z] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
  for (const [postX, postZ] of [from, to]) group.add(box(0.07, tall, 0.07, wood, postX, floor + tall / 2, postZ))
  for (let y = 0.06; y < tall; y += 0.065) group.add(alongX ? box(long, 0.045, 0.02, wood, x, floor + y, z + 0.045) : box(0.02, 0.045, long, wood, x + 0.045, floor + y, z))
  return group
})

/** Le panneau de treillis rouillé de la vigne, debout, le long de x. */
export const rustPanel = lib(({ long = 3, tall = 1.8 }: { long?: number; tall?: number } = {}): THREE.Group => {
  const panel = wirePanel(long, tall, 0.15, 0.15, 0.007, standard(0x7a4a32, 0.8, 0.3))
  panel.rotation.y = Math.PI / 2
  return new THREE.Group().add(panel)
})
