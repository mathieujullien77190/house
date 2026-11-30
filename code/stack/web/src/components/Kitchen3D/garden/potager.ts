import { named, plantAt } from '@/components/Kitchen3D/legend'
import * as THREE from 'three'
import { PLAN_GARAGE_CORNERS } from '@/components/Lights/constants'
import { BASE, POTAGER_CAMERA } from '@/components/Kitchen3D/constants'
import { faceted } from '@/components/Kitchen3D/materials'
import { box, cylinder, noShadow, seeded, standard, woodTexture } from '@/components/Kitchen3D/primitives'
import { reolink } from '@/components/Kitchen3D/reolink'
import { GRASS, HEDGE, LOT, LOW, POTAGER_SHIFT, TERRACE } from './constants'
import { SITE } from './layout'
import { LIGHT_WELL } from './lightWellPlace'
import { gardenX, gardenZ, planOf } from './plan'
import { peachTree } from './trees'
import { roundLaurel } from './laurel'
import { tuftsOf, woodOf } from './branches'

/** Un bac du potager : son milieu (m, comptés depuis le coin nord-ouest de la maison : `north` vers le nord, `west` vers l'ouest), ses côtés, sa hauteur, et la couleur de sa bâche. */
interface Bed {
  north: number
  west: number
  alongX: number
  alongZ: number
  tall: number
  dark?: boolean
  /** Un des deux grands bacs contre la haie : planches croisées aux angles, bâche jusqu'à la terre, restée basse. */
  big?: boolean
}

/** Le milieu des deux grands bacs du nord (m au nord de la maison) : leur face touche celle de la haie du nord. Ils ont la même longueur et la même hauteur, et 20 cm les séparent. */
const AGAINST_HEDGE = gardenX(HEDGE.north) - HEDGE.thickness / 2 - SITE.house[1] - 0.45

/**
 * Les bacs du potager, d'après photos, entre le cerisier du fond et la haie : cinq bacs bas (45 cm) et, contre le grillage du nord, deux bacs hauts.
 * Le second de la liste porte le treillis de fers à béton.
 */
/** Le milieu du rang des trois bacs pareils (m au nord de la maison). */
const ROW = AGAINST_HEDGE - 0.45 - 0.4 - 1 - 0.3 - 1
const BEDS: Bed[] = [
  // Trois bacs de même taille, côte à côte dans le même sens (leur longueur va vers la haie du nord), longs de 1,80 m (raccourcis de 20 cm du côté du bac du treillis : 50 cm les en séparent), espacés de 65 cm pour que le rang aille du bout du bac du treillis (côté cerisier) au bord du bac carré (côté rue).
  { north: ROW - 0.1, west: 3.8, alongX: 1.8, alongZ: 1, tall: 0.45, dark: true },
  // Le bac du treillis : à 40 cm des deux grands bacs du nord ; il va du bord (côté cerisier) du premier bac du rang de devant au bord (côté rue) de celui du milieu.
  { north: AGAINST_HEDGE - 0.45 - 0.4 - 0.5, west: 4.625, alongX: 1, alongZ: 2.65, tall: 0.4 },
  { north: ROW - 0.1, west: 5.45, alongX: 1.8, alongZ: 1, tall: 0.45 },
  { north: ROW - 0.1, west: 7.1, alongX: 1.8, alongZ: 1, tall: 0.45 },
  // Le bac carré : dans le rang du bac du treillis (mêmes bords nord et sud), et son bord ouest au droit de celui du grand bac de gauche.
  { north: AGAINST_HEDGE - 0.45 - 0.4 - 0.5, west: 7.1, alongX: 1, alongZ: 1, tall: 0.45 },
  { north: AGAINST_HEDGE, west: 6.6, alongX: 0.9, alongZ: 2, tall: 0.85, dark: true, big: true },
  { north: AGAINST_HEDGE, west: 4.4, alongX: 0.9, alongZ: 2, tall: 0.85, dark: true, big: true },
]
/** L'épaisseur des planches d'un bac, leur hauteur, et la largeur du plat qui le coiffe (m). */
const BOARD = { thick: 0.045, tall: 0.095, cap: 0.14 }

/**
 * Un bac : des planches empilées sur ses quatre côtés, un large plat de bois grisé par le temps qui le coiffe (il déborde un peu), une bâche (grise ou blanche) qui dépasse en haut, et la terre dedans.
 * Un grand bac (`big`, d'après photos) : ses planches se croisent aux angles (un rang sur deux s'arrête avant l'angle et laisse voir le montant sombre), deux teintes de bois alternent, son plat est du même
 * bois que lui, et sa bâche grise descend le long des parois jusqu'à la terre, 12 cm sous le bord.
 */
const bed = (group: THREE.Group, { north, west, alongX, alongZ, tall, dark, big }: Bed, wood: THREE.Material, top_: THREE.Material, soil: THREE.Material, floor: number): void => {
  const [x, z] = [SITE.house[1] + north, SITE.house[2] - west + POTAGER_SHIFT]
  const { thick, cap } = BOARD
  const rows = Math.round(tall / BOARD.tall)
  const row = tall / rows
  const other = big ? standard(woodTexture(0xb98c58, 213), 0.85) : wood
  for (let index = 0; index < rows; index += 1) {
    const y = floor + row * (index + 0.5)
    const short = big && index % 2 === 1 ? thick * 2 : 0
    const plank = index % 3 === 1 ? other : wood
    for (const side of [-1, 1]) {
      group.add(box(thick, row - 0.004, alongZ - short, plank, x + side * (alongX / 2 - thick / 2), y, z), box(alongX - thick * 2, row - 0.004, thick, plank, x, y, z + side * (alongZ / 2 - thick / 2)))
    }
  }
  const top = floor + tall
  const liner = standard(dark ? 0x3a3d42 : 0xe6e2d8, 0.9)
  if (big) {
    const post = standard(0x2b2019, 0.95)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) group.add(box(thick - 0.006, tall - 0.01, thick - 0.006, post, x + sx * (alongX / 2 - thick / 2), floor + tall / 2, z + sz * (alongZ / 2 - thick / 2)))
  }
  // Où la bâche tombe (au nu du plat pour un grand bac, sinon contre les planches), de combien, et la terre.
  const inset = big ? cap - 0.025 + 0.003 : thick + 0.002
  const sunk = big ? 0.12 : 0.08
  const [linerTall, linerMid] = big ? [sunk + 0.036, top + 0.036 - (sunk + 0.036) / 2] : [0.09, top - 0.04]
  for (const side of [-1, 1]) {
    group.add(box(cap, 0.03, alongZ + 0.05, top_, x + side * (alongX / 2 + 0.025 - cap / 2), top + 0.015, z), box(alongX + 0.05 - cap * 2, 0.03, cap, top_, x, top + 0.015, z + side * (alongZ / 2 + 0.025 - cap / 2)))
    group.add(box(0.004, linerTall, alongZ - inset * 2, liner, x + side * (alongX / 2 - inset), linerMid, z), box(alongX - inset * 2, linerTall, 0.004, liner, x, linerMid, z + side * (alongZ / 2 - inset)))
  }
  group.add(box(alongX - inset * 2 - 0.006, 0.02, alongZ - inset * 2 - 0.006, soil, x, top - sunk, z))
}

/** Un panneau de grillage : des fils en long et en travers, debout dans le plan y-z, son bas à l'origine du groupe rendu (on le penche ensuite). */
const wirePanel = (long: number, tall: number, pitchLong: number, pitchTall: number, thick: number, material: THREE.Material): THREE.Group => {
  const panel = new THREE.Group()
  for (let y = 0; y <= tall + 0.001; y += pitchTall) panel.add(box(thick, thick, long, material, 0, y, 0))
  for (let z = -long / 2; z <= long / 2 + 0.001; z += pitchLong) panel.add(box(thick, tall, thick, material, 0, tall / 2, z))
  return panel
}

/** Un claustra : deux poteaux et des lattes horizontales ajourées, d'un point à l'autre (le long de x ou de z), haut de 1,80 m (ou de `tall`). */
const screen = (group: THREE.Group, from: [number, number], to: [number, number], wood: THREE.Material, floor: number = GRASS, tall = 1.8): void => {
  const [long, alongX] = [Math.hypot(to[0] - from[0], to[1] - from[1]), from[1] === to[1]]
  const [x, z] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
  for (const [postX, postZ] of [from, to]) group.add(box(0.07, tall, 0.07, wood, postX, floor + tall / 2, postZ))
  for (let y = 0.06; y < tall; y += 0.065) group.add(alongX ? box(long, 0.045, 0.02, wood, x, floor + y, z + 0.045) : box(0.02, 0.045, long, wood, x + 0.045, floor + y, z))
}

/** Une palette de bois, longue d'un mètre le long de z et large de `wide` le long de x (1 m par défaut), haute de `tall` : trois semelles en bas, trois rangs de dés, et un plancher de cinq planches ajourées. */
const pallet = (group: THREE.Group, x: number, z: number, floor: number, tall: number, wide = 1): void => {
  const wood = standard(woodTexture(0xc2a070, 227), 0.9)
  for (const row of [-1, 0, 1]) {
    group.add(box(wide, 0.02, 0.1, wood, x, floor + 0.01, z + row * 0.45))
    for (const block of [-1, 0, 1]) group.add(box(0.12, tall - 0.04, 0.1, wood, x + block * (wide / 2 - 0.06), floor + tall / 2, z + row * 0.45))
  }
  for (let plank = 0; plank < 5; plank += 1) group.add(box(0.14, 0.02, 1, wood, x - wide / 2 + 0.07 + plank * ((wide - 0.14) / 4), floor + tall - 0.01, z))
}

/** Une cuve à eau cubique de 1 m (un cubitainer) : une palette de bois qui la tient 14 cm au-dessus de l'herbe, une cuve de plastique blanc laiteux dans une cage de tubes d'acier, un bouchon noir au milieu du dessus (pas d'ouverture en bas). */
const waterTank = (group: THREE.Group, x: number, z: number, floor: number): void => {
  const plastic = standard(0xe8edf0, 0.35)
  const steel = standard(0x8d9298, 0.5, 0.6)
  const black = standard(0x17181a, 0.6)
  pallet(group, x, z, floor, 0.14)
  group.add(box(0.94, 0.84, 0.94, plastic, x, floor + 0.56, z))
  // La cage : quatre montants aux coins, et des tubes qui ceinturent la cuve à quatre hauteurs.
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) group.add(box(0.02, 0.86, 0.02, steel, x + sx * 0.49, floor + 0.57, z + sz * 0.49))
  for (const height of [0.26, 0.5, 0.74, 0.99]) {
    for (const side of [-1, 1]) group.add(box(0.98, 0.014, 0.014, steel, x, floor + height, z + side * 0.49), box(0.014, 0.014, 0.98, steel, x + side * 0.49, floor + height, z))
  }
  group.add(cylinder(0.08, 0.08, 0.05, black, x, floor + 1.025, z, 16))
}

/** L'emprise du potager, sans touffes d'herbe (m, axes de la scène) : le local des cuves au sud, les bacs et le paillis, jusqu'à 20 cm du cerisier à l'est. */
export const potagerZone = (): { x0: number; x1: number; z0: number; z1: number } => {
  const { house } = SITE
  return { x0: house[1] - 0.15 - 1.3, x1: house[1] + 6.5, z0: house[2] - 9.3 + POTAGER_SHIFT - 0.15, z1: house[2] - 3.4 + POTAGER_SHIFT + 0.2 }
}

/** Le coin du claustra des cuves (m, axes de la scène) : cuves, palettes, vigne et caméra en dépendent. Avancé de 1 m vers les bacs et de 50 cm vers la maison. */
const tankCorner = (): [number, number] => [SITE.house[1] - 0.15 + 1, SITE.house[2] - 7.3 + POTAGER_SHIFT + 1.5 + 0.5]

/** La place de la caméra du potager, en haut du coin du claustra (repère du jardin). */
export const potagerCameraPlace = (): THREE.Vector3 => {
  const [cornerX, cornerZ] = tankCorner()
  return new THREE.Vector3(cornerX + 0.06, SITE.raised + 1.85, cornerZ + 0.02)
}

/**
 * Le potager, dans le coin nord-ouest du jardin (la partie basse), entre le cerisier et la haie : un sol de paillis d'écorce, sept bacs de bois,
 * un treillis de fers à béton en chapelle sur le long bac du milieu, et le local des cuves à eau (un claustra en équerre et deux cuves cubiques d'un mètre).
 */
export const potager = (group: THREE.Group): void => {
  const { house } = SITE
  const wood = standard(woodTexture(0xc9a273, 211), 0.85)
  const soil = standard(0x3b2a20, 1)
  // Rien n'est surélevé : chaque chose est posée sur la pelouse de son côté du muret de soutènement (`SITE.stepLine`). Les bacs sont du côté bas (`GRASS`), les cuves du côté haut.
  const floor = GRASS
  const weathered = standard(woodTexture(0xd9d4c8, 229), 0.9)
  const zOf = (west: number): number => house[2] - west + POTAGER_SHIFT
  // Le paillis d'écorce, entre les bacs seulement (du rang de devant jusqu'aux grands bacs du fond), bordé à l'ouest par une bordure de rondins.
  // (Paillis et bordure partent de la face nord du muret de la bande de béton : ils ne passent pas par-dessus.)
  const mulch = { x0: SITE.stepLine + TERRACE + BASE.setback + 0.12, x1: house[1] + AGAINST_HEDGE + 0.45, z0: zOf(8.05), z1: zOf(2.95) }
  group.add(box(mulch.x1 - mulch.x0, 0.02, mulch.z1 - mulch.z0, standard(0x4a3324, 1), (mulch.x0 + mulch.x1) / 2, floor + 0.004, (mulch.z0 + mulch.z1) / 2))
  const log = standard(woodTexture(0x9c7a52, 233), 0.9)
  for (let at = mulch.x0 + 0.03; at < mulch.x1 - 0.3; at += 0.055) group.add(cylinder(0.026, 0.026, 0.16, log, at, floor + 0.05, mulch.z0 - 0.026, 6))
  for (const item of BEDS) bed(group, item, wood, item.big ? wood : weathered, soil, floor)
  // Les deux grands bacs contre la haie (d'après photos) : dans chacun, deux poteaux plantés aux coins du côté de la haie ; chaque poteau porte deux bras (une paire de lames qui le prend en sandwich)
  // qui avancent vers le sud au-dessus du bac, chacun soutenu par une jambe de force ; des fers à béton gris vont d'un bras à l'autre du même bac (pas d'un bac à l'autre). Des concombres y grimpent.
  const frame = standard(woodTexture(0xa9773f, 251), 0.8)
  const rebar = standard(0x8c9196, 0.5, 0.6)
  const cucumberStems = woodOf(faceted(0x5d8f3c, 0.9))
  const cucumberLeaves = tuftsOf([0x3d7a34, 0x4a8a3c, 0x33692d].map((color) => faceted(color, 0.9)))
  const cucumberFlowers = tuftsOf([faceted(0xf2c42e, 0.6)], 1)
  const cucumbers = tuftsOf([0x2f5e2a, 0x3c7333].map((color) => faceted(color, 0.6)), 1)
  const cucumberRand = seeded(283)
  const postInset = BOARD.cap - 0.025 + 0.055
  const postX = house[1] + AGAINST_HEDGE + 0.45 - postInset
  const levels = [floor + 1.4, floor + 1.93]
  const outs = [0.3, 0.62]
  for (const { west, alongZ, tall } of BEDS.filter((item) => item.big)) {
    const soilTop = floor + tall - 0.12
    const [zA, zB] = [zOf(west) - (alongZ / 2 - postInset), zOf(west) + (alongZ / 2 - postInset)]
    for (const z of [zA, zB]) {
      group.add(box(0.09, floor + 2.04 - soilTop, 0.09, frame, postX, (floor + 2.04 + soilTop) / 2, z))
      for (const y of levels) {
        for (const lame of [-1, 1]) group.add(box(0.72, 0.07, 0.025, frame, postX - 0.3, y, z + lame * 0.058))
        const brace = box(0.54, 0.07, 0.045, frame, postX - 0.045 - 0.1775, y - 0.035 - 0.2025, z)
        brace.rotation.z = Math.atan2(0.405, -0.355)
        group.add(brace)
      }
    }
    for (const y of levels) for (const out of outs) group.add(noShadow(box(0.012, 0.012, zB - zA + 0.1, rebar, postX - out, y + 0.011, (zA + zB) / 2)))
    // Les concombres : des pieds plantés dans la terre du bac, dont la tige monte jusqu'au fer du bas, le suit un peu puis gagne celui du haut ; de grandes feuilles tout du long, des fleurs jaunes, des concombres qui pendent.
    for (let plant = 0; plant < 4; plant += 1) {
      const out = outs[plant % 2]
      const z = zA + 0.15 + (plant + 0.5) * ((zB - zA - 0.3) / 4)
      const root = new THREE.Vector3(postX - out + (cucumberRand() - 0.5) * 0.1, soilTop + 0.01, z + (cucumberRand() - 0.5) * 0.08)
      const low = new THREE.Vector3(postX - out, levels[0] + 0.05, z + (cucumberRand() - 0.5) * 0.15)
      const along = low.clone().setZ(Math.min(zB, Math.max(zA, low.z + (cucumberRand() - 0.5) * 0.4)))
      const high = new THREE.Vector3(postX - out, levels[1] + 0.05, along.z + (cucumberRand() - 0.5) * 0.2)
      const path = [root, low, along, high]
      for (let leg = 0; leg < path.length - 1; leg += 1) {
        const [from, to] = [path[leg], path[leg + 1]]
        cucumberStems.limb(from, to, 0.008, 0.006)
        const steps = Math.max(2, Math.round(from.distanceTo(to) / 0.13))
        for (let step = 1; step <= steps; step += 1) {
          const at = from.clone().lerp(to, step / steps)
          const turn = cucumberRand() * Math.PI * 2
          const leaf = at.clone().add(new THREE.Vector3(Math.cos(turn) * 0.07, (cucumberRand() - 0.3) * 0.05, Math.sin(turn) * 0.07))
          const size = 0.07 + cucumberRand() * 0.04
          cucumberLeaves.add(Math.floor(cucumberRand() * cucumberLeaves.tints), leaf, [cucumberRand() * 3, cucumberRand() * 3, cucumberRand() * 3], [size, size * 0.35, size])
          if (cucumberRand() < 0.25) cucumberFlowers.add(0, at.clone().add(new THREE.Vector3(0, 0.03, 0)), [0, 0, 0], [0.018, 0.012, 0.018])
          if (at.y > soilTop + 0.4 && cucumberRand() < 0.22) cucumbers.add(Math.floor(cucumberRand() * cucumbers.tints), at.clone().add(new THREE.Vector3(Math.cos(turn) * 0.03, -0.09, Math.sin(turn) * 0.03)), [(cucumberRand() - 0.5) * 0.4, 0, (cucumberRand() - 0.5) * 0.4], [0.022, 0.09, 0.022])
        }
      }
    }
  }
  cucumberStems.grow(group)
  for (const { west } of BEDS.filter((item) => item.big)) plantAt(group, 'Concombres', new THREE.Vector3(postX - 0.45, floor + 2.2, zOf(west)))
  cucumberLeaves.grow(group)
  for (const flower of cucumberFlowers.grow(group)) noShadow(flower)
  for (const fruit of cucumbers.grow(group)) noShadow(fruit)
  // Dans le prolongement de la bordure de rondins, vers le sud : un muret de béton coupe le chemin de terre, du muret de la bande de béton à celui des cuves (15 cm plus haut que le premier).
  const crossTall = GRASS + 0.04 + LOW + 0.15
  group.add(box(mulch.x0 - 0.12 - SITE.stepLine - 0.005, crossTall, 0.12, standard(0xcbc7bd, 0.95), (mulch.x0 - 0.12 + SITE.stepLine + 0.005) / 2, -LOW + crossTall / 2, mulch.z0 - 0.026))
  // Le treillis : deux panneaux de fers rouillés penchés l'un vers l'autre, au-dessus du long bac.
  const trellis = BEDS[1]
  const rust = standard(0x7a4a32, 0.8, 0.3)
  for (const side of [-1, 1]) {
    const panel = wirePanel(2.4, 1.3, 0.15, 0.15, 0.007, rust)
    panel.position.set(house[1] + trellis.north + side * 0.45, floor + trellis.tall, house[2] - trellis.west + POTAGER_SHIFT)
    panel.rotation.z = side * 0.35
    group.add(panel)
  }
  // Des haricots grimpants sur ce treillis : sur chaque panneau, des tiges qui montent de la terre en serpentant, des feuilles tout du long, et des gousses qui pendent.
  const beanRand = seeded(271)
  const [trellisX, trellisBase, trellisZ] = [house[1] + trellis.north, floor + trellis.tall, zOf(trellis.west)]
  // Un point d'un panneau : `side` le panneau, `along` sa place en long (m, depuis son milieu), `up` sa hauteur le long du panneau (m).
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
  plantAt(group, 'Haricots', new THREE.Vector3(house[1] + trellis.north, floor + trellis.tall + 1.5, zOf(trellis.west)))
  // Dans le bac carré : un pied de courgette qui le remplit (de grandes feuilles au bout de leurs tiges, en gerbe depuis le cœur, quelques fleurs jaunes, deux courgettes couchées sur la terre).
  const square = BEDS[4]
  const heart = new THREE.Vector3(house[1] + square.north, floor + square.tall - 0.07, zOf(square.west))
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
  plantAt(group, 'Courgette', new THREE.Vector3(house[1] + square.north, floor + square.tall + 0.6, zOf(square.west)))
  const zucchini = faceted(0x2f5f2c, 0.6)
  for (const [turn, far] of [[0.6, 0.22], [3.5, 0.26]]) {
    const fruit = cylinder(0.03, 0.035, 0.26, zucchini, heart.x + Math.cos(turn) * far, heart.y + 0.04, heart.z + Math.sin(turn) * far, 7)
    fruit.rotation.set(Math.PI / 2, 0, turn)
    group.add(fruit)
  }
  // Dans le bac du rang de devant le plus près de la rue (entre la courgette et les cuves) : six pieds de tomate, sur deux rangs, chacun le long d'un tuteur d'acier en spirale de 1,60 m ;
  // une tige, des feuilles tout du long, et des tomates rouges (quelques vertes).
  const tomatoBed = BEDS[3]
  const stakes = woodOf(faceted(0x9aa0a6, 0.4))
  const tomatoStems = woodOf(faceted(0x4f8a3a, 0.9))
  const tomatoLeaves = tuftsOf([0x3f7f38, 0x4a8f42, 0x356f31].map((color) => faceted(color, 0.9)))
  const tomatoes = tuftsOf([0xd23a2e, 0xc92f25, 0xe0542e, 0x7fae4a].map((color) => faceted(color, 0.5)), 1)
  for (let plant = 0; plant < 6; plant += 1) {
    const foot = new THREE.Vector3(house[1] + tomatoBed.north + ((plant % 3) - 1) * 0.55, floor + tomatoBed.tall - 0.07, zOf(tomatoBed.west) + (plant < 3 ? -0.22 : 0.22))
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
  plantAt(group, 'Tomates', new THREE.Vector3(house[1] + tomatoBed.north, floor + tomatoBed.tall + 1.75, zOf(tomatoBed.west)))
  tomatoLeaves.grow(group)
  for (const tomato of tomatoes.grow(group)) noShadow(tomato)
  // Dans le bac du milieu du rang de devant (à droite des tomates) : des fraisiers, en touffes basses sur trois rangs, avec leurs fraises.
  const strawberryBed = BEDS[2]
  const strawLeaves = tuftsOf([0x3f8436, 0x4c9442, 0x35752f].map((color) => faceted(color, 0.9)))
  const strawberries = tuftsOf([0xd62f3a, 0xc4242f].map((color) => faceted(color, 0.5)), 1)
  for (let plant = 0; plant < 18; plant += 1) {
    const at = new THREE.Vector3(house[1] + strawberryBed.north + ((plant % 6) - 2.5) * 0.27 + (beanRand() - 0.5) * 0.06, floor + strawberryBed.tall - 0.04, zOf(strawberryBed.west) + (Math.floor(plant / 6) - 1) * 0.27 + (beanRand() - 0.5) * 0.06)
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
  plantAt(group, 'Fraisiers', new THREE.Vector3(house[1] + strawberryBed.north, floor + strawberryBed.tall + 0.25, zOf(strawberryBed.west)))
  for (const fruit of strawberries.grow(group)) noShadow(fruit)
  // Dans le bac à côté des fraisiers (celui du rang de devant le plus près du cerisier) : des salades, en rosettes de feuilles larges et froncées, sur trois rangs ; vertes (laitues claires, plus foncées), quelques-unes rouges.
  const saladBed = BEDS[0]
  const saladLeaves = tuftsOf([0x9ccb52, 0x78b445, 0x5f9e3a, 0x8f3d3c].map((color) => faceted(color, 0.85)))
  for (let head = 0; head < 15; head += 1) {
    const at = new THREE.Vector3(house[1] + saladBed.north + ((head % 5) - 2) * 0.34 + (beanRand() - 0.5) * 0.05, floor + saladBed.tall - 0.05, zOf(saladBed.west) + (Math.floor(head / 5) - 1) * 0.3 + (beanRand() - 0.5) * 0.05)
    const tint = beanRand() < 0.2 ? 3 : Math.floor(beanRand() * 3)
    for (let leaf = 0; leaf < 11; leaf += 1) {
      const turn = leaf * 2.4 + beanRand() * 0.6
      const ring = leaf % 3
      const reach = 0.03 + ring * 0.035
      saladLeaves.add(tint, at.clone().add(new THREE.Vector3(Math.cos(turn) * reach, 0.02 + (2 - ring) * 0.025, Math.sin(turn) * reach)), [0, -turn, 0.9 - ring * 0.3], [0.085 + ring * 0.01, 0.03, 0.06])
    }
  }
  saladLeaves.grow(group)
  plantAt(group, 'Salades', new THREE.Vector3(house[1] + saladBed.north, floor + saladBed.tall + 0.3, zOf(saladBed.west)))
  // Le local des cuves à eau : un claustra en équerre (un grand pan le long de z, un retour le long de x), décalé de 1,5 m vers le cerisier (l'est) et de 1 m vers le garage (le sud) ; dans l'équerre, deux cuves
  // cubiques d'un mètre côte à côte. Le coin de l'équerre est (`cornerX`, `cornerZ`) ; les cuves sont dans le quart qui va vers la maison et vers le portail.
  // (Le local est avancé de 1 m vers les bacs, à la même hauteur : des palettes empilées le portent, voir plus bas.)
  // (Et de 50 cm vers la maison, à l'est : cuves, palettes, claustra, vigne et caméra suivent ce coin.)
  const [cornerX, cornerZ] = tankCorner()
  const slats = standard(woodTexture(0xcda878, 223), 0.85)
  // Le local est du côté haut du muret, sur une bande de pelouse remontée à la hauteur des carreaux de la terrasse (`SITE.raised`) : toute l'herbe entre le muret de soutènement (au nord, remonté avec elle),
  // le mur de l'allée du garage (au sud), la terrasse (à l'est) et la haie de l'arc (à l'ouest, jusqu'à son axe). Pas d'autre muret : au sud, c'est le mur de l'allée qui la borde.
  const high = SITE.raised
  const hedgeAt = (x: number): number => gardenZ(LOT.centerX - Math.sqrt(HEDGE.radius ** 2 - (planOf(x, 0)[1] - LOT.centerY) ** 2))
  const [rim, tall] = [0.12, high + LOW]
  const [south, north] = [gardenX(PLAN_GARAGE_CORNERS[0][1]) + 0.1, SITE.stepLine - rim]
  // À l'ouest, la bande s'arrête avant la haie : il y a là une fosse au niveau du trottoir (`SITE.pit`). Un mur tient la terre de la bande (à l'est de la fosse), un autre est sous la haie (à l'ouest) ;
  // le mur de l'allée est ouvert sur sa largeur (voir `ground.ts`).
  const { pit } = SITE
  const [pitWest, pitEast, pitNorth, pitSouth] = [gardenZ(pit.west), gardenZ(pit.east), gardenX(pit.north), gardenX(pit.south)]
  const turf = standard(0x6f9a4a, 1)
  const concrete = standard(0xcbc7bd, 0.95)
  group.add(box(north - south, tall, SITE.terraceWest - pitEast - rim, turf, (north + south) / 2, (high - LOW) / 2, (SITE.terraceWest + pitEast + rim) / 2))
  // (Ce mur va jusqu'au bout du mur qui ferme la fosse au nord : pas de carré d'herbe à leur angle.)
  // Sur cette pelouse, dans son coin (côté haie et côté allée, contre la fosse) : un second pêcher, qui penche vers le sud et retombe un peu sur la descente du garage.
  // (Son tronc est plus court que celui du coin ; il est tourné vers l'allée et un peu vers la maison, pour ne pas dépasser sur la rue.)
  const slopePeach = named(peachTree(67, 1.4), 'Pêcher')
  slopePeach.name = 'tree'
  slopePeach.position.set(south + 0.55, high, pitEast + rim + 0.7)
  slopePeach.rotation.y = -0.95
  group.add(slopePeach)
  // Juste derrière les cuves, entre elles et ce pêcher : un arbuste touffu, feuillu dès le sol, qui monte à 2,60 m.
  const shrub = named(roundLaurel(173, 0.75, 2.6, undefined, false, 210), 'Arbuste 6')
  shrub.name = 'tree'
  shrub.position.set(SITE.stepLine - 0.85, high, tankCorner()[1] - 1.5)
  group.add(shrub)
  // Au bord de cette pelouse, contre le mur de l'allée : un arbuste ras, à petites feuilles, dont les branches passent par-dessus le mur et retombent jusqu'au sol de l'allée, en dessous.
  const weepRand = seeded(277)
  const weepAt = new THREE.Vector3(south + 0.35, high, (pitEast + SITE.terraceWest) / 2)
  const wallFace = gardenX(PLAN_GARAGE_CORNERS[0][1]) - 0.04
  const twigs = woodOf(faceted(0x4a3b30, 0.95))
  const smallLeaves = tuftsOf([0x3f7a3a, 0x4a8a44, 0x356b33].map((color) => faceted(color, 0.9)))
  const sprinkle = (at: THREE.Vector3): void => {
    const size = 0.045 + weepRand() * 0.035
    smallLeaves.add(Math.floor(weepRand() * smallLeaves.tints), at, [weepRand() * 3, weepRand() * 3, weepRand() * 3], [size, size * 0.6, size])
  }
  // Le pied : un coussin bas et large.
  for (let leaf = 0; leaf < 90; leaf += 1) {
    const [turn, far] = [weepRand() * Math.PI * 2, Math.sqrt(weepRand()) * 0.75]
    sprinkle(weepAt.clone().add(new THREE.Vector3(Math.cos(turn) * far * 0.6, 0.05 + (1 - far / 0.75) * 0.3 * weepRand() + 0.03, Math.sin(turn) * far * 1.4)))
  }
  // Les branches qui retombent : elles partent du pied, passent le mur, et pendent le long de sa face. Rien de régulier : leurs écarts, leurs longueurs (de 30 cm à 1,70 m) et leurs détours diffèrent,
  // et certaines se divisent en route.
  const hang = (from: THREE.Vector3, drop: number, steps: number, thick: number): void => {
    let at = from
    let drift = (weepRand() - 0.5) * 0.12
    for (let step = 1; step <= steps; step += 1) {
      drift += (weepRand() - 0.5) * 0.07
      const to = new THREE.Vector3(wallFace - 0.02 - weepRand() * 0.14, at.y - (drop / steps) * (0.6 + weepRand() * 0.8), at.z + drift)
      twigs.limb(at, to, thick, thick * 0.8)
      sprinkle(to)
      if (weepRand() < 0.7) sprinkle(at.clone().lerp(to, weepRand()).add(new THREE.Vector3(-0.03, 0, (weepRand() - 0.5) * 0.12)))
      if (step < steps - 1 && weepRand() < 0.18) hang(to, drop * 0.4, 3, thick * 0.7)
      at = to
    }
  }
  for (let branch = 0; branch < 13; branch += 1) {
    const along = weepAt.z + (weepRand() - 0.5) * 2.1
    const root = weepAt.clone().add(new THREE.Vector3((weepRand() - 0.5) * 0.2, 0.05 + weepRand() * 0.08, (along - weepAt.z) * (0.3 + weepRand() * 0.4)))
    const over = new THREE.Vector3(wallFace + 0.08 + weepRand() * 0.1, high + 0.06 + weepRand() * 0.12, along)
    twigs.limb(root, over, 0.012, 0.009)
    sprinkle(over)
    hang(over, 0.3 + weepRand() ** 1.5 * 1.4, 3 + Math.floor(weepRand() * 5), 0.008)
  }
  // Quelques branches montent aussi, de travers, au-dessus du coussin.
  for (let branch = 0; branch < 7; branch += 1) {
    const turn = weepRand() * Math.PI * 2
    const elbow = weepAt.clone().add(new THREE.Vector3(Math.cos(turn) * 0.2, 0.25 + weepRand() * 0.2, Math.sin(turn) * 0.35))
    const tip = elbow.clone().add(new THREE.Vector3(Math.cos(turn + weepRand() - 0.5) * 0.3, 0.25 + weepRand() * 0.45, Math.sin(turn + weepRand() - 0.5) * 0.4))
    twigs.limb(weepAt.clone().setY(high + 0.05), elbow, 0.011, 0.008)
    twigs.limb(elbow, tip, 0.008, 0.005)
    for (let leaf = 0; leaf < 5; leaf += 1) sprinkle(elbow.clone().lerp(tip, weepRand()).add(new THREE.Vector3((weepRand() - 0.5) * 0.1, (weepRand() - 0.3) * 0.08, (weepRand() - 0.5) * 0.1)))
    sprinkle(tip)
  }
  twigs.grow(group)
  smallLeaves.grow(group)
  // Au milieu de cette pelouse, entre l'arbuste qui retombe et le buisson de la terrasse : un petit arbuste rond de 1,50 m, aux touffes de feuilles petites (35 %) et au bois fin (40 %).
  const smallShrub = named(roundLaurel(179, 0.5, 1.5, undefined, false, 110, 0.35, 0.4), 'Arbuste 7')
  smallShrub.name = 'tree'
  // (20 cm plus près de la descente du garage, au sud, que le milieu de la pelouse.)
  smallShrub.position.set((north + south) / 2 - 0.2, high, (weepAt.z + SITE.terraceWest) / 2)
  group.add(smallShrub)
  // Au bord de la terrasse carrelée, sur cette pelouse : un petit buisson en forme de rectangle, de 60 cm de haut et 30 cm de large, du mur de l'allée au muret.
  // (Des boules de feuilles serrées, qui remplissent ce volume rectangulaire.)
  const hedgeRand = seeded(263)
  const balls = tuftsOf([0x2f6b3a, 0x3a7a42, 0x285c33].map((color) => faceted(color, 0.9)))
  const hedgeLong = north - south - 0.1
  for (let ball = 0; ball < Math.round(hedgeLong * 34); ball += 1) {
    const size = 0.11 + hedgeRand() * 0.05
    const at = new THREE.Vector3(south + 0.05 + size + hedgeRand() * (hedgeLong - size * 2), high + size * 0.8 + hedgeRand() * (0.6 - size * 1.6), SITE.terraceWest - 0.17 + (hedgeRand() - 0.5) * (0.3 - size * 1.4))
    balls.add(ball % balls.tints, at, [hedgeRand() * 3, hedgeRand() * 3, hedgeRand() * 3], [size, size, size])
  }
  balls.grow(group)
  group.add(box(pitNorth + rim - pitSouth, high - pit.floor, rim, concrete, (pitNorth + rim + pitSouth) / 2, (high + pit.floor) / 2, pitEast + rim / 2))
  // Sous la haie : un mur plein, de la fosse jusque sous la haie (pas d'herbe entre les deux). Il s'arrête dans l'épaisseur de la haie : il ne dépasse pas dans la rue.
  const street = hedgeAt(pitSouth) - 0.15
  group.add(box(pitNorth - pitSouth, -0.02 - pit.floor, pitWest - street, concrete, (pitNorth + pitSouth) / 2, (-0.02 + pit.floor) / 2, (pitWest + street) / 2))
  // Au nord, la fosse s'arrête 60 cm avant le muret : un mur la ferme, et la pelouse remontée reprend derrière lui, jusqu'au muret.
  group.add(box(rim, high - pit.floor, pitEast - pitWest, concrete, pitNorth + rim / 2, (high + pit.floor) / 2, (pitEast + pitWest) / 2))
  group.add(box(north - pitNorth - rim, tall, pitEast + rim - pitWest, turf, (north + pitNorth + rim) / 2, (high - LOW) / 2, (pitEast + rim + pitWest) / 2))
  // Le fond de la fosse va jusqu'à l'allée, par l'ouverture de son mur (20 cm d'épaisseur).
  group.add(box(pitNorth - pitSouth + 0.2, 0.02, pitEast - pitWest, standard(0xb9b8b2, 0.95), (pitNorth + pitSouth - 0.2) / 2, pit.floor - 0.01, (pitEast + pitWest) / 2))
  const hedgeZ = hedgeAt(SITE.stepLine)
  // (Il recouvre la marche de soutènement, au même endroit : 1 cm plus épais qu'elle et 1 cm plus bas, pour que leurs faces ne se confondent pas.)
  group.add(box(rim + 0.01, tall + 0.03, SITE.terraceWest - hedgeZ, concrete, SITE.stepLine - rim / 2 + 0.005, (high - LOW - 0.03) / 2, (SITE.terraceWest + hedgeZ) / 2))
  // De l'autre côté de ce muret, jusqu'au muret suivant (celui de la bande de béton derrière la maison, prolongé jusqu'à la haie) : pas d'herbe, de la terre, au niveau de la bande de béton (plus bas que l'herbe), du bout de cette bande jusqu'à la haie.
  const earthNorth = SITE.stepLine + TERRACE + BASE.setback
  const [earthWest, earthEast] = [hedgeAt((SITE.stepLine + earthNorth) / 2), house[2] - TERRACE]
  group.add(box(earthNorth - SITE.stepLine - 0.005, 0.02, earthEast - earthWest, standard(0x4a2e22, 1), (SITE.stepLine + 0.005 + earthNorth) / 2, -LOW - 0.009, (earthEast + earthWest) / 2))
  // Le claustra part de la terre, comme les palettes : ses lattes descendent jusqu'en bas, et son dessus reste à 1,80 m au-dessus de la pelouse remontée.
  screen(group, [cornerX, cornerZ - 2.2], [cornerX, cornerZ], slats, -LOW, 1.8 + tall)
  screen(group, [cornerX - 1.2, cornerZ], [cornerX, cornerZ], slats, -LOW, 1.8 + tall)
  // Une vigne court sur le claustra : un cep monte au coin et file en haut des deux pans, des feuilles en touffes sur leurs deux faces (plus serrées en haut), et quelques grappes.
  const rand = seeded(251)
  const crest = high + 1.72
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
  plantAt(group, 'Vigne', new THREE.Vector3(cornerX, SITE.raised + 2.05, cornerZ))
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
  // Entre les cuves et le pêcher, le long de la bordure de rondins (côté rue) : un panneau de treillis à béton rouillé, debout, de 3 m sur 1,80 m, où pousse une vigne (un cep à chaque bout, des feuilles, des grappes).
  // (À 75 cm de la face de la haie de l'arc, là où elle est le plus près de lui.)
  const meshX = house[1] + 3.3
  const mesh = { long: 3, tall: 1.8, x: meshX, z: hedgeAt(meshX - 1.5) + HEDGE.thickness / 2 + 0.75 }
  const meshPanel = wirePanel(mesh.long, mesh.tall, 0.15, 0.15, 0.007, rust)
  meshPanel.position.set(mesh.x, floor, mesh.z)
  meshPanel.rotation.y = Math.PI / 2
  group.add(meshPanel)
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
  plantAt(group, 'Vigne', new THREE.Vector3(mesh.x, floor + mesh.tall + 0.25, mesh.z))
  // Entre le panneau de la vigne et la bordure de rondins, tout près des rondins (à 15 cm), sur toute la longueur du panneau : une rangée de framboisiers (des cannes qui montent en s'arquant, des feuilles, des framboises).
  const berryRand = seeded(263)
  const border = mulch.z0 - 0.052
  const [rowZ, rowWide] = [border + Math.sign(mesh.z - border) * 0.15, 0.3]
  // (Les cannes et les feuilles prennent le bois et les verts de la vigne : pas de matériau en plus.)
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
  plantAt(group, 'Framboisiers', new THREE.Vector3(mesh.x, floor + 1.6, rowZ))
  // Entre les cuves et la haie, sur la terre : un tas de compost (un monticule brun, deux bosses plus petites, et des débris clairs et verts dessus).
  const heapX = cornerX - 0.35
  const [heapFrom, heapTo] = [hedgeAt(heapX) + HEDGE.thickness / 2 + 0.1, cornerZ - 2.3]
  const heapWide = Math.max(0.35, Math.min(0.75, (heapTo - heapFrom) / 2))
  const heapZ = (heapFrom + heapTo) / 2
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
  // Entre le bac carré et le bac du treillis, sur le paillis : une rose trémière de 3 m (trois hampes, de grandes feuilles au pied, des fleurs roses étagées sur les deux tiers du haut, des boutons au bout).
  const hollyAt = new THREE.Vector3(house[1] + BEDS[1].north - 0.7, floor, zOf((BEDS[1].west + BEDS[1].alongZ / 2 + BEDS[4].west - BEDS[4].alongZ / 2) / 2))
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
  plantAt(group, 'Rose trémière', hollyAt.clone().setY(floor + 3.05))
  // Dans le coin du jardin (nord-ouest), derrière la bordure de rondins : un pêcher qui penche sur les bacs.
  const peach = named(peachTree(61), 'Pêcher')
  peach.name = 'tree'
  // (Tout au coin ; il penche vers le bac carré, sur lequel ses branches retombent.)
  // (Son pied est dans la haie, à 10 cm en dedans de ses deux faces : la haie du nord et celle de l'ouest.)
  peach.position.set(gardenX(HEDGE.north) - HEDGE.thickness / 2 + 0.1, floor, gardenZ(HEDGE.west) + HEDGE.thickness / 2 - 0.1)
  peach.rotation.y = -0.65
  group.add(peach)
  // La caméra du potager : en haut du coin du claustra, tournée vers les bacs (le milieu du potager).
  group.add(reolink(potagerCameraPlace(), new THREE.Vector3(house[1] + ROW + 1.2, floor + 0.3, zOf(5.4)), POTAGER_CAMERA))
  // Le local est au nord du muret, où le sol est plus bas : sous chaque cuve, trois palettes empilées montent de la terre jusqu'à la hauteur de la pelouse remontée (la cuve a la sienne par-dessus).
  const step = tall / 3
  // (Les palettes empilées s'arrêtent 5 mm avant le béton du muret de soutènement (1 cm au-delà de `SITE.stepLine`) : elles ne rentrent pas dans le béton, qui clignotait avec elles. La cuve, 2 mm au-dessus du dessus du muret, déborde sur lui.)
  const [stackFrom, stackTo] = [SITE.stepLine + 0.015, cornerX - 0.05]
  for (const side of [0, 1]) {
    const tankZ = cornerZ - 0.6 - side * 1.05
    for (let level = 0; level < 3; level += 1) pallet(group, (stackFrom + stackTo) / 2, tankZ, -LOW + step * level, step, stackTo - stackFrom)
    waterTank(group, cornerX - 0.55, tankZ, high + 0.002)
  }
}

/**
 * La fenêtre enterrée de la cave, sous la chambre d'invité, dans la façade nord (celle de la fenêtre de la salle de bain), d'après photo : une cour anglaise creusée d'1 m sous la bande de béton
 * (`LIGHT_WELL`, le sol y est percé), aux parois de béton tachées de vert, au fond clair mouillé par endroits, bordée en haut sur trois côtés d'une bordure épaisse ; au fond, contre le mur,
 * la fenêtre au volet roulant blanc baissé, entre des tableaux peints en blanc.
 */
export const lightWell = (group: THREE.Group): void => {
  const { face, z, wide, deep, wall, ground, floor } = LIGHT_WELL
  const rimTop = ground + 0.12
  const concrete = standard(0xb5b2a7, 0.95)
  const mossy = standard(0x8e9182, 0.95)
  const white = standard(0xf1efe8, 0.6)
  // Les parois : devant et sur les côtés, du fond jusqu'au-dessus du sol (la bordure) ; au fond, contre la maison, du fond jusqu'au sol (le soubassement continue sous terre).
  const tall = rimTop - floor
  group.add(box(wall, tall, wide + wall * 2, concrete, face + deep + wall / 2, floor + tall / 2, z))
  for (const side of [-1, 1]) group.add(box(deep + 0.12, tall, wall, concrete, face + deep / 2 - 0.06, floor + tall / 2, z + side * (wide / 2 + wall / 2)))
  group.add(box(0.12, ground - floor, wide, concrete, face - 0.06, floor + (ground - floor) / 2, z))
  // Leurs faces intérieures, tachées de vert, et le fond clair avec une flaque sombre.
  group.add(box(0.004, tall - 0.02, wide, mossy, face + deep - 0.002, floor + tall / 2, z))
  for (const side of [-1, 1]) group.add(box(deep, tall - 0.02, 0.004, mossy, face + deep / 2, floor + tall / 2, z + side * (wide / 2 - 0.002)))
  group.add(box(deep, 0.02, wide, standard(0xd6d2c8, 0.9), face + deep / 2, floor + 0.01, z), box(0.22, 0.007, 0.5, standard(0x77786c, 0.5), face + deep - 0.15, floor + 0.022, z + 0.3))
  // La fenêtre, au fond de la cour, qui monte au-dessus du puits jusque sous l'isolation extérieure (le crépi, au haut du soubassement) : ses tableaux blancs, son linteau, son appui, et le volet roulant baissé (des lames blanches serrées).
  const win = { wide: 1.05, tall: BASE.rise - 0.05 - (floor + 0.3), bottom: floor + 0.3 }
  for (const side of [-1, 1]) group.add(box(0.07, win.tall + 0.04, 0.05, white, face + 0.035, win.bottom + win.tall / 2, z + side * (win.wide / 2 + 0.025)))
  group.add(box(0.07, 0.04, win.wide + 0.1, white, face + 0.035, win.bottom + win.tall + 0.02, z), box(0.09, 0.025, win.wide + 0.1, white, face + 0.045, win.bottom - 0.0125, z))
  const slat = standard(0xe4e2dc, 0.55)
  for (let at = 0; at < win.tall - 0.01; at += 0.024) group.add(box(0.012, 0.02, win.wide, slat, face + 0.02, win.bottom + 0.012 + at, z))
}
