import { lib } from './tag'
import * as THREE from 'three'
import { box, fused, seeded, standard, woodTexture } from './primitives'

// Ce qui est posé sur le plan de travail de la cuisine. L'origine de chaque objet est sur le plan (y = 0), au milieu de l'objet ; son devant regarde vers -x.

/** Le chrome et le noir, qu'un grille-pain et une bouilloire se partagent. */
export const chromeMaterial = (): THREE.MeshStandardMaterial => standard(0xd5d8dc, 0.15, 0.9)
export const darkPlastic = (): THREE.MeshStandardMaterial => standard(0x17181b, 0.5)

/** Le four à micro-ondes : porte vitrée sombre et bandeau de commandes. */
export const microwave = lib(({ color = 0xf1f1ee }: { color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const ovenWhite = standard(color, 0.45)
  group.add(box(0.36, 0.28, 0.48, ovenWhite, 0, 0.15, 0))
  group.add(box(0.006, 0.2, 0.3, standard(0x1c1e21, 0.15, 0.3), -0.183, 0.15, -0.06))
  group.add(box(0.006, 0.03, 0.07, standard(0x2a2d31, 0.4), -0.183, 0.23, 0.17))
  group.add(box(0.012, 0.05, 0.05, standard(0xc9cbcc, 0.4, 0.3), -0.186, 0.1, 0.17))
  return group
})

/**
 * Le répéteur WiFi TP-Link : un petit boîtier blanc, ses deux antennes et un voyant vert. Marqué `userData.wifiExtender` (la box y tire un trait WiFi en vue Matrix)
 * et `userData.solid` (blanc plein en vue Matrix). L'origine est le dessous du boîtier.
 */
export const wifiExtender = lib((): THREE.Group => {
  const extender = new THREE.Group()
  extender.userData.wifiExtender = true
  extender.userData.solid = true
  const white = standard(0xf6f6f3, 0.4)
  // Le boîtier et ses antennes en un seul maillage (un appel de dessin), posé au milieu du boîtier : les barres de signal partent de là.
  const body = fused([box(0.06, 0.12, 0.08, white, 0, 0, 0), ...[-1, 1].map((side) => box(0.012, 0.09, 0.016, white, 0, 0.1, side * 0.03))], white)
  body.position.set(0, 0.06, 0)
  extender.add(body)
  extender.add(box(0.003, 0.006, 0.02, new THREE.MeshBasicMaterial({ color: 0x35d06a }), -0.032, 0.08, 0))
  return extender
})

/** Le grille-pain chromé : deux fentes, sa grille relevée. `color` : la teinte de sa carrosserie (au lieu du chrome donné). */
export const toaster = lib(({ color, chrome = chromeMaterial(), dark = darkPlastic() }: { color?: number; chrome?: THREE.Material; dark?: THREE.Material } = {}): THREE.Group => {
  const group = new THREE.Group()
  const shell = color === undefined ? chrome : standard(color, 0.15, 0.9)
  group.add(box(0.26, 0.17, 0.16, shell, 0, 0.095, 0), box(0.24, 0.01, 0.14, dark, 0, 0.005, 0))
  for (const slot of [-1, 1]) group.add(box(0.2, 0.004, 0.028, dark, 0, 0.181, slot * 0.035))
  for (const side of [-1, 1]) group.add(box(0.004, 0.07, 0.004, shell, side * 0.09, 0.215, 0))
  group.add(box(0.19, 0.004, 0.09, shell, 0, 0.25, 0), box(0.012, 0.03, 0.03, dark, -0.135, 0.12, 0))
  return group
})

/** La bouilloire en poire (rouge) sur son socle noir, couvercle chromé, bouton et bec. Son anse est à part (`kettleHandle`). */
export const kettle = lib(({ color = 0xa8202b, chrome = chromeMaterial(), dark = darkPlastic() }: { color?: number; chrome?: THREE.Material; dark?: THREE.Material } = {}): THREE.Group => {
  const group = new THREE.Group()
  const red = standard(color, 0.3, 0.3)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.085, 0.17, 24), red)
  body.position.set(0, 0.105, 0)
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 24), dark)
  base.position.set(0, 0.01, 0)
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.047, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), chrome)
  lid.position.set(0, 0.19, 0)
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), dark)
  knob.position.set(0, 0.245, 0)
  const spout = box(0.05, 0.02, 0.025, red, 0.075, 0.16, 0)
  spout.rotation.z = 0.5
  group.add(body, base, lid, knob, spout)
  return group
})

/** L'anse de la bouilloire : un arc noir du haut au bas du corps. */
export const kettleHandle = lib(({ dark = darkPlastic() }: { dark?: THREE.Material } = {}): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.012, 0.13, 0.018, dark, -0.115, 0.11, 0), box(0.06, 0.012, 0.018, dark, -0.085, 0.175, 0), box(0.04, 0.012, 0.018, dark, -0.097, 0.045, 0))
  return group
})

/** La grande planche à découper en bois clair, à rigole. */
export const cuttingBoard = lib(({ color = 0xd9b98a }: { color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const boardWood = standard(woodTexture(color, 67), 0.75)
  group.add(box(0.46, 0.018, 0.4, boardWood, 0, 0.009, 0))
  const groove = standard(0xb89766, 0.85)
  for (const side of [-1, 1]) group.add(box(0.008, 0.002, 0.33, groove, side * 0.2, 0.0185, 0), box(0.4, 0.002, 0.008, groove, 0, 0.0185, side * 0.165))
  return group
})

/** Le plateau de bois carré qui porte la lavande dans son pot gris et un panier d'osier aux bananes. `seed` : le tirage des brins de lavande. */
export const cornerTray = lib(({ seed = 91 }: { seed?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const trayWood = standard(woodTexture(0xa87040, 83), 0.6)
  const osier = standard(0xc9a56b, 0.9)
  // Le fond est en retrait des rebords, et les rebords ne se chevauchent pas aux angles : deux faces au même endroit scintilleraient.
  group.add(box(0.36, 0.012, 0.36, trayWood, 0, 0.007, 0))
  for (const side of [-1, 1]) group.add(box(0.38, 0.05, 0.012, trayWood, 0, 0.0255, side * 0.184), box(0.012, 0.048, 0.356, trayWood, side * 0.184, 0.0245, 0))
  const lavenderX = 0.1
  const lavenderZ = -0.1
  const lavenderPot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.1, 20), standard(0x6f747b, 0.8))
  lavenderPot.position.set(lavenderX, 0.062, lavenderZ)
  group.add(lavenderPot)
  const leafGreen = standard(0x3d6b3a, 0.8)
  const lavender = standard(0x8a6fc9, 0.8)
  const sprig = seeded(seed)
  for (let stem = 0; stem < 9; stem += 1) {
    const turn = sprig() * Math.PI * 2
    const lean = 0.1 + sprig() * 0.35
    const tall = 0.14 + sprig() * 0.1
    const holder = new THREE.Group()
    holder.position.set(lavenderX, 0.11, lavenderZ)
    holder.rotation.set(Math.cos(turn) * lean, 0, Math.sin(turn) * lean)
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, tall, 5), leafGreen)
    stalk.position.y = tall / 2
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.02, tall * 0.7, 5), leafGreen)
    leaf.position.y = tall * 0.35
    const flower = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.07, 7), lavender)
    flower.position.y = tall + 0.03
    holder.add(stalk, leaf, flower)
    group.add(holder)
  }
  const basketX = -0.06
  const basketZ = 0.06
  group.add(box(0.2, 0.012, 0.18, osier, basketX, 0.022, basketZ))
  for (const side of [-1, 1]) group.add(box(0.232, 0.07, 0.012, osier, basketX, 0.055, basketZ + side * 0.1), box(0.012, 0.068, 0.186, osier, basketX + side * 0.11, 0.054, basketZ))
  const banana = standard(0xe8c63a, 0.6)
  for (const [turn, dz] of [[0.3, -0.02], [-0.2, 0.03]]) {
    const fruit = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.12, 4, 8), banana)
    fruit.rotation.set(0, turn, Math.PI / 2)
    fruit.position.set(basketX, 0.05, basketZ + dz)
    group.add(fruit)
  }
  return group
})

/**
 * Le coin du plan de travail : le bloc à couteaux en bambou (cinq manches d'inox), le présentoir incliné de douze pots à épices sur son tapis noir, le rouleau
 * d'essuie-tout debout dans son plateau vert, et le pot carré en bambou des ustensiles (fouet, spatule grise, écumoire). L'origine est le coin des deux murs.
 */
export const barCorner = lib(({ dark = darkPlastic() }: { dark?: THREE.Material } = {}): THREE.Group => {
  const group = new THREE.Group()
  const bamboo = standard(woodTexture(0xc9995a, 71), 0.6)
  const inox = standard(0xb9bcc0, 0.3, 0.8)
  group.add(box(0.3, 0.003, 0.42, dark, 0.19, 0.0015, 0.27))
  const block = box(0.1, 0.2, 0.16, bamboo, 0.1, 0.1, 0.11)
  block.rotation.z = 0.22
  group.add(block)
  for (let knife = 0; knife < 5; knife += 1) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.11 - knife * 0.01, 10), inox)
    handle.position.set(0.07, 0.245 - knife * 0.008, 0.05 + knife * 0.03)
    handle.rotation.z = 0.22
    group.add(handle)
  }
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.09, 12), inox)
      jar.rotation.z = Math.PI / 2 + 0.35
      jar.position.set(0.166 - row * 0.018, 0.04 + row * 0.052, 0.2 + column * 0.052)
      group.add(jar)
    }
  }
  const trayGreen = standard(0x6f8f1e, 0.6)
  const towelZ = 0.62
  group.add(box(0.2, 0.012, 0.26, trayGreen, 0.14, 0.006, towelZ))
  for (const side of [-1, 1]) group.add(box(0.2, 0.04, 0.01, trayGreen, 0.14, 0.02, towelZ + side * 0.125), box(0.01, 0.04, 0.26, trayGreen, 0.14 + side * 0.095, 0.02, towelZ))
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.23, 24), standard(0xf4f4f1, 0.95))
  roll.position.set(0.14, 0.127, towelZ)
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.232, 12), standard(0xb8946a, 0.9))
  core.position.copy(roll.position)
  group.add(roll, core)
  const potX = 0.5
  const potZ = 0.11
  group.add(box(0.11, 0.14, 0.11, bamboo, potX, 0.07, potZ))
  const whisk = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc4c7cb, metalness: 0.8, roughness: 0.3, wireframe: true }))
  whisk.scale.y = 1.9
  whisk.position.set(potX - 0.025, 0.26, potZ - 0.01)
  group.add(whisk, box(0.012, 0.12, 0.012, inox, potX - 0.025, 0.16, potZ - 0.01))
  group.add(box(0.05, 0.07, 0.006, standard(0x4a5560, 0.6), potX + 0.025, 0.24, potZ), box(0.006, 0.1, 0.006, inox, potX + 0.025, 0.17, potZ))
  const skimmer = box(0.006, 0.2, 0.006, inox, potX + 0.07, 0.2, potZ + 0.01)
  skimmer.rotation.z = -0.6
  group.add(skimmer)
  return group
})
