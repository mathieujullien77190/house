import { lib } from './tag'
import * as THREE from 'three'
import { bedroomMaterials, darkSteel, decorMaterials, oldBrass, type BedroomMaterials, type DecorMaterials } from './materials'
import { box, bulbBall, cylinder, fixtureBulb, standard } from './primitives'

// Les luminaires. Les suspensions et les plafonniers ont leur origine au sol sous eux (`ceiling` : la hauteur du plafond), le plafonnier à pétales à son attache ;
// les lampes posées, au pied. `name` : la lampe de la maison que l'ampoule suit dans la scène.

/**
 * Un plafonnier à pétales : une rosace noire, de grands pétales cerclés de noir qui partent du centre et retombent vers l'extérieur en se chevauchant
 * (un sur deux un peu plus bas), l'ampoule au milieu. Les pétales sont pleins, en cannage (salon), ou `wire` : vides, tendus de rayons d'acier (bureau).
 */
export const petalLamp = lib((m: Pick<DecorMaterials, 'black' | 'wicker'> = decorMaterials(), wire = false, name?: string, size = 1, petals = 8): THREE.Group => {
  const group = new THREE.Group()
  const flower = new THREE.Group()
  flower.position.y = -0.14
  flower.scale.setScalar(size)
  for (let petal = 0; petal < petals; petal += 1) {
    const holder = new THREE.Group()
    holder.rotation.y = (petal / petals) * Math.PI * 2
    const leaf = new THREE.Group()
    leaf.scale.set(1, 1.6, 1)
    leaf.rotation.x = Math.PI / 2 + 0.22
    leaf.position.set(0, -(petal % 2) * 0.04, 0.42)
    leaf.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.008, 6, 28), m.black))
    if (wire) {
      // Les rayons : de la pointe du pétale (côté centre) vers son pourtour.
      for (let spoke = -5; spoke <= 5; spoke += 1) {
        const angle = (spoke / 5) * 2.4
        const acrossX = 0.3 * Math.sin(angle)
        const acrossY = 0.3 * Math.cos(angle) + 0.3
        const rod = box(0.004, Math.hypot(acrossX, acrossY), 0.004, m.black, acrossX / 2, acrossY / 2 - 0.3, 0)
        rod.rotation.z = Math.atan2(-acrossX, acrossY)
        leaf.add(rod)
      }
    } else {
      leaf.add(new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), m.wicker))
    }
    holder.add(leaf)
    flower.add(holder)
  }
  flower.add(fixtureBulb(bulbBall(0.055, 0, -0.12, 0), name))
  group.add(flower, cylinder(0.07, 0.07, 0.025, m.black, 0, -0.012, 0), box(0.012, 0.12, 0.012, m.black, 0, -0.08, 0))
  return group
})

/** La suspension en verre du coin repas, avec son capuchon en bois, l'ampoule à 1,90 m. */
export const glassPendant = lib((m: Pick<DecorMaterials, 'glass' | 'woodLight' | 'black'> = decorMaterials(), { ceiling = 2.36, name }: { ceiling?: number; name?: string } = {}): THREE.Group => {
  const group = new THREE.Group()
  const glass = cylinder(0.1, 0.1, 0.28, m.glass, 0, 1.9, 0)
  group.add(fixtureBulb(bulbBall(0.05, 0, 1.9, 0), name))
  group.add(glass, cylinder(0.05, 0.05, 0.08, m.woodLight, 0, 2.1, 0), box(0.01, ceiling - 2.14, 0.01, m.black, 0, 2.14 + (ceiling - 2.14) / 2, 0))
  return group
})

/** Rien qu'une ampoule ronde au bout de son fil, sous une douille de laiton ; `at` : la hauteur de l'ampoule. */
export const barePendant = lib((m: Pick<DecorMaterials, 'black' | 'bulb'> = decorMaterials(), { ceiling = 2.36, at = 1.74, name }: { ceiling?: number; at?: number; name?: string } = {}): THREE.Group => {
  const group = new THREE.Group()
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), m.bulb)
  globe.position.set(0, at, 0)
  group.add(box(0.006, ceiling - at - 0.1, 0.006, m.black, 0, (ceiling + at + 0.1) / 2, 0), cylinder(0.02, 0.022, 0.05, oldBrass(), 0, at + 0.075, 0), fixtureBulb(globe, name))
  return group
})

/** La suspension en cloche : une rosace, un fil, un abat-jour (crème par défaut) et son ampoule. */
export const bellPendant = lib((m: Pick<BedroomMaterials, 'black'> = bedroomMaterials(), { ceiling = 2.36, color = 0xe9e4d8, name }: { ceiling?: number; color?: number; name?: string } = {}): THREE.Group => {
  const group = new THREE.Group()
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 28, 1, true), new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide }))
  shade.position.set(0, ceiling - 0.48, 0)
  group.add(cylinder(0.05, 0.05, 0.02, m.black, 0, ceiling - 0.01, 0), box(0.006, 0.4, 0.006, m.black, 0, ceiling - 0.22, 0), shade, fixtureBulb(bulbBall(0.045, 0, ceiling - 0.52, 0), name))
  return group
})

/** Le plafonnier en raphia : un cône noir au plafond, un fil, une corolle ondulée et l'ampoule. */
export const raffiaPendant = lib((m: Pick<BedroomMaterials, 'black' | 'wicker'> = bedroomMaterials(), { ceiling = 2.36, name }: { ceiling?: number; name?: string } = {}): THREE.Group => {
  const group = new THREE.Group()
  group.add(cylinder(0.02, 0.06, 0.07, m.black, 0, ceiling - 0.035, 0), box(0.008, 0.2, 0.008, m.black, 0, ceiling - 0.17, 0))
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.12, 12, 1, true), m.wicker)
  shade.position.set(0, ceiling - 0.31, 0)
  group.add(shade, fixtureBulb(bulbBall(0.045, 0, ceiling - 0.33, 0), name))
  return group
})

/** La petite suspension noire de chevet, l'ampoule à 1,25 m. */
export const bedsidePendant = lib((m: Pick<BedroomMaterials, 'black' | 'bulb'> = bedroomMaterials(), { ceiling = 2.36 }: { ceiling?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), m.bulb)
  globe.position.set(0, 1.25, 0)
  group.add(cylinder(0.05, 0.05, 0.02, m.black, 0, ceiling - 0.01, 0), box(0.006, ceiling - 1.36, 0.006, m.black, 0, (ceiling + 1.36) / 2, 0))
  group.add(cylinder(0.03, 0.03, 0.09, m.black, 0, 1.31, 0, 12), globe)
  return group
})

/** La lampe rouge du bureau : un pied, une tige, un abat-jour, et l'ampoule qui dépasse dessous. Origine au niveau du plateau. */
export const redDeskLamp = lib((m: Pick<DecorMaterials, 'red'> = decorMaterials(), { name }: { name?: string } = {}): THREE.Group => {
  const group = new THREE.Group()
  group.add(cylinder(0.07, 0.08, 0.02, m.red, 0, 0.01, 0), cylinder(0.012, 0.012, 0.07, m.red, 0, 0.055, 0), cylinder(0.06, 0.1, 0.12, m.red, 0, 0.15, 0))
  group.add(fixtureBulb(bulbBall(0.04, 0, 0.11, 0), name))
  return group
})

/** La suspension en demi-globe au-dessus du passage de la cuisine, son ampoule et son câble. */
export const domePendant = lib((m: { lamp?: THREE.Material } = {}, { ceiling = 2.36, name }: { ceiling?: number; name?: string } = {}): THREE.Group => {
  const lamp = m.lamp ?? darkSteel()
  const group = new THREE.Group()
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.26, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lamp)
  dome.position.set(0, 1.85, 0)
  group.add(dome, fixtureBulb(bulbBall(0.07, 0, 1.9, 0), name), box(0.01, ceiling - 2.1, 0.01, lamp, 0, 2.1 + (ceiling - 2.1) / 2, 0))
  return group
})

/** Le plafonnier à coupole d'osier : une rosace, une courte tige, la coupole ouverte vers le bas et son ampoule. */
export const wickerCeilingLamp = lib((m: { lamp?: THREE.Material; shade?: THREE.Material } = {}, { ceiling = 2.36, name }: { ceiling?: number; name?: string } = {}): THREE.Group => {
  const lamp = m.lamp ?? darkSteel()
  const group = new THREE.Group()
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.1, 28, 1, true), m.shade ?? standard(0xcaa46a, 0.9, 0, THREE.DoubleSide))
  shade.position.set(0, ceiling - 0.2, 0)
  group.add(cylinder(0.06, 0.06, 0.02, lamp, 0, ceiling - 0.01, 0, 20), box(0.012, 0.13, 0.012, lamp, 0, ceiling - 0.085, 0), shade, fixtureBulb(bulbBall(0.045, 0, ceiling - 0.23, 0), name))
  return group
})

/** Une ampoule nue au plafond : une rosace, une courte tige, l'ampoule. */
export const ceilingBulb = lib((m: { lamp?: THREE.Material } = {}, { ceiling = 2.36, name }: { ceiling?: number; name?: string } = {}): THREE.Group => {
  const lamp = m.lamp ?? darkSteel()
  const group = new THREE.Group()
  group.add(cylinder(0.05, 0.05, 0.02, lamp, 0, ceiling - 0.01, 0, 20), box(0.012, 0.2, 0.012, lamp, 0, ceiling - 0.12, 0), fixtureBulb(bulbBall(0.05, 0, ceiling - 0.27, 0), name))
  return group
})

/** La suspension de l'entrée : un grand abat-jour de raphia, sa douille noire, son fil et son ampoule. */
export const coneShadePendant = lib((m: { wicker?: THREE.Material; black?: THREE.Material } = {}, { ceiling = 2.36, name }: { ceiling?: number; name?: string } = {}): THREE.Group => {
  const black = m.black ?? darkSteel()
  const group = new THREE.Group()
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.12, 28, 1, true), m.wicker ?? standard(0xcaa46a, 0.9, 0, THREE.DoubleSide))
  shade.position.set(0, 1.98, 0)
  group.add(shade, cylinder(0.05, 0.05, 0.02, black, 0, ceiling - 0.01, 0), cylinder(0.015, 0.05, 0.08, black, 0, 2.08, 0))
  group.add(box(0.01, ceiling - 2.12, 0.01, black, 0, 2.12 + (ceiling - 2.12) / 2, 0), fixtureBulb(bulbBall(0.05, 0, 1.98, 0), name))
  return group
})

/** La petite applique sous plafond : une platine et son ampoule. Origine sur la surface qui la porte. */
export const underLamp = lib((m: { lamp?: THREE.Material } = {}, { name }: { name?: string } = {}): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.1, 0.015, 0.1, m.lamp ?? darkSteel(), 0, -0.008, 0), fixtureBulb(bulbBall(0.035, 0, -0.05, 0), name))
  return group
})

/** La boule d'osier posée par terre, son ampoule au milieu (la lampe des perruches). */
export const wickerBallLamp = lib(({ name, color = 0xb98a4e }: { name?: string; color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const wicker = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshStandardMaterial({ color, roughness: 0.9, wireframe: true }))
  wicker.position.y = 0.16
  wicker.userData.noShadow = true
  group.add(wicker, fixtureBulb(bulbBall(0.05, 0, 0.16, 0), name))
  return group
})

/** Une applique à cage de jute : une rosace noire, un bras, la cage et son ampoule. Origine sur le mur, qui est du côté +x : l'applique s'avance vers −x. */
export const juteSconce = lib((m: { black?: THREE.Material } = {}, { name }: { name?: string } = {}): THREE.Group => {
  const black = m.black ?? darkSteel()
  const group = new THREE.Group()
  const plate = cylinder(0.06, 0.06, 0.02, black, -0.01, 0, 0)
  plate.rotation.z = Math.PI / 2
  const cage = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshStandardMaterial({ color: 0xb08a55, roughness: 0.9, wireframe: true }))
  cage.position.set(-0.26, -0.08, 0)
  group.add(plate, box(0.26, 0.012, 0.012, black, -0.14, 0.05, 0), cage, fixtureBulb(bulbBall(0.035, -0.26, -0.08, 0), name))
  return group
})
