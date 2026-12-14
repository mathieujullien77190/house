import { lib } from './tag'
import * as THREE from 'three'
import { box, cylinder, standard } from './primitives'

// Les appareils connectés de la maison, à leur vraie taille (m). Sauf mention, l'origine est au milieu de la base, le devant vers +z.

const WHITE = 0xf2f2ee
const BLACK = 0x15171a
const BLUE = 0x3aa0ff

const glow = (color: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color })

const ring = (radius: number, thick: number, color: number, y: number): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, thick, 8, 32), glow(color))
  mesh.rotation.x = Math.PI / 2
  mesh.position.y = y
  return mesh
}

/** Le détecteur d'ouverture : le boîtier, son aimant à côté (`magnet` : de quel côté) et sa LED ; dans le plan z = 0, tourné vers +z, centré sur le boîtier. */
export const contactSensor = lib(({ magnet = 1, color = 0xd4d7da }: { magnet?: 1 | -1; color?: number } = {}): THREE.Group => {
  const shell = standard(color, 0.5)
  const group = new THREE.Group()
  group.add(box(0.024, 0.085, 0.016, shell, 0, 0, 0.008), box(0.014, 0.05, 0.013, shell, magnet * 0.028, 0, 0.0065), box(0.007, 0.007, 0.003, standard(0x2f6fbf, 0.4), 0, 0.028, 0.0175))
  return group
})

export type BulbShape = 'e27' | 'gu10' | 'candle'

/**
 * Un spot Hue plat, encastré au plafond : une collerette et son disque de verre dépoli, sans ampoule apparente. Origine sur le plafond, le spot regarde en bas.
 * Le disque est le second enfant (la maison en fait sa lampe).
 */
export const hueSpot = lib(({ radius = 0.055, color = 0xffd9a0, on = true, ring }: { radius?: number; color?: number; on?: boolean; ring?: THREE.Material } = {}): THREE.Group => {
  const group = new THREE.Group()
  const glass = on ? new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4 }) : standard(0xdedbd2, 0.3)
  group.add(cylinder(radius, radius, 0.012, ring ?? standard(WHITE, 0.4), 0, -0.006, 0, 28), cylinder(radius * 0.76, radius * 0.76, 0.004, glass, 0, -0.014, 0, 28))
  return group
})

/** Une ampoule Hue, culot en bas : son verre prend la couleur de la lumière quand elle est allumée. */
export const hueBulb = lib(({ shape = 'e27', color = 0xffd9a0, on = true }: { shape?: BulbShape; color?: number; on?: boolean } = {}): THREE.Group => {
  const group = new THREE.Group()
  const glass = on ? new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4 }) : standard(0xdedbd2, 0.3)
  const metal = standard(0xb9bcc0, 0.35, 0.8)
  const white = standard(WHITE, 0.4)
  if (shape === 'gu10') {
    for (const side of [-1, 1]) group.add(cylinder(0.003, 0.003, 0.012, metal, side * 0.005, 0.006, 0))
    group.add(cylinder(0.025, 0.017, 0.038, white, 0, 0.031, 0), cylinder(0.022, 0.022, 0.004, glass, 0, 0.052, 0))
    return group
  }
  group.add(cylinder(0.0135, 0.0135, 0.026, metal, 0, 0.013, 0), cylinder(0.0145, 0.0145, 0.003, metal, 0, 0.011, 0), cylinder(0.0145, 0.0145, 0.003, metal, 0, 0.019, 0))
  if (shape === 'candle') {
    group.add(cylinder(0.018, 0.015, 0.03, white, 0, 0.041, 0))
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.019, 20, 16), glass)
    flame.scale.y = 1.9
    flame.position.y = 0.09
    group.add(flame)
    return group
  }
  group.add(cylinder(0.026, 0.015, 0.032, white, 0, 0.042, 0))
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 18), glass)
  globe.position.y = 0.078
  group.add(globe)
  return group
})

/** La clé Zigbee SONOFF (ZBDongle-P) : boîtier sombre, antenne droite et prise USB. */
export const zigbeeKey = lib((): THREE.Group => {
  const shell = standard(0x2a2d31, 0.4, 0.5)
  const group = new THREE.Group()
  group.add(box(0.028, 0.016, 0.085, shell, 0, 0.008, 0), box(0.012, 0.0045, 0.012, standard(0xc7cace, 0.3, 0.9), 0, 0.008, 0.048), cylinder(0.006, 0.006, 0.12, shell, 0, 0.072, -0.048, 10))
  return group
})

/** Le pont Hue : le carré blanc et son anneau bleu. */
export const hueBridge = lib((): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.09, 0.026, 0.09, standard(WHITE, 0.5), 0, 0.013, 0), ring(0.016, 0.003, BLUE, 0.027))
  return group
})

/** La box : un boîtier blanc rond et plat, un trait noir sur le dessus et un voyant vert. */
export const freebox = lib((): THREE.Group => {
  const group = new THREE.Group()
  group.add(cylinder(0.1, 0.1, 0.045, standard(WHITE, 0.5), 0, 0.0225, 0, 36), box(0.14, 0.002, 0.012, standard(BLACK, 0.4), 0, 0.046, 0.068), box(0.03, 0.006, 0.004, glow(0x35d06a), 0, 0.022, 0.101))
  return group
})

/** La box de la télé (Freebox Player) : un boîtier noir plat et son voyant. */
export const tvPlayer = lib((): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.19, 0.045, 0.19, standard(BLACK, 0.35, 0.3), 0, 0.0225, 0), box(0.02, 0.004, 0.002, glow(0xffffff), 0.06, 0.02, 0.096))
  return group
})

/** Le mini PC : un petit cube noir et son voyant bleu. */
export const miniPc = lib((): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.128, 0.05, 0.128, standard(BLACK, 0.4, 0.3), 0, 0.025, 0), box(0.005, 0.005, 0.003, glow(BLUE), -0.04, 0.025, 0.0655))
  return group
})

/** Un switch PoE : un boîtier de métal bas et ses huit prises ; `long` : sa largeur, `leds` : ses voyants (la maison pose les siens, qui suivent les ports). */
export const poeSwitch = lib(({ long = 0.21, leds = true }: { long?: number; leds?: boolean } = {}): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(long, 0.027, 0.1, standard(0x23262b, 0.5, 0.6), 0, 0.0135, 0))
  const hole = standard(0x050506, 1)
  for (let port = 0; port < 8; port += 1) {
    const x = (port - 3.5) * 0.018
    group.add(box(0.012, 0.008, 0.002, hole, x, 0.01, 0.0495))
    if (leds) group.add(box(0.004, 0.003, 0.002, glow(0x35d06a), x, 0.022, 0.051))
  }
  return group
})

/** Une carte ESP32 : la plaquette noire, son blindage métal, sa prise USB et ses deux rangées de broches. */
export const espBoard = lib(({ antenna = true }: { antenna?: boolean } = {}): THREE.Group => {
  const group = new THREE.Group()
  const gold = standard(0xc9a227, 0.35, 0.9)
  const steel = standard(0xc7cace, 0.3, 0.9)
  group.add(box(0.055, 0.0016, 0.028, standard(BLACK, 0.5), 0, 0.0068, 0), box(0.018, 0.003, 0.016, steel, -0.01, 0.009, 0), box(0.008, 0.003, 0.008, steel, 0.025, 0.009, 0))
  for (const side of [-1, 1]) for (let pin = 0; pin < 15; pin += 1) group.add(box(0.0012, 0.006, 0.0012, gold, -0.024 + pin * 0.0034, 0.003, side * 0.012))
  if (antenna) group.add(cylinder(0.0015, 0.0015, 0.06, standard(0x8a5a35, 0.6), -0.026, 0.037, -0.01, 8))
  return group
})

/** La caméra du salon : la carte ESP32 à caméra, avec son objectif. */
export const espCamera = lib((): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.027, 0.04, 0.005, standard(BLACK, 0.5), 0, 0.02, 0), box(0.009, 0.009, 0.006, standard(0x2a2d31, 0.4), 0, 0.028, 0.0055))
  const lens = cylinder(0.003, 0.003, 0.004, standard(0x0b0c0e, 0.1, 0.6), 0, 0.028, 0.01, 16)
  lens.rotation.x = Math.PI / 2
  group.add(lens)
  return group
})

/** L'enceinte Google Home Mini : un galet de tissu sur son socle, quatre points de lumière sur le dessus. */
export const googleMini = lib(({ color = 0x9a9da1 }: { color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.049, 32, 20), standard(color, 0.95))
  dome.scale.y = 0.42
  dome.position.y = 0.022
  group.add(cylinder(0.044, 0.04, 0.012, standard(WHITE, 0.6), 0, 0.006, 0, 32), dome)
  for (let dot = 0; dot < 4; dot += 1) group.add(box(0.004, 0.001, 0.004, glow(0xffffff), (dot - 1.5) * 0.012, 0.0428, 0))
  return group
})

/** Une prise connectée Tapo P110, face vers +z. */
export const smartPlug = lib((): THREE.Group => {
  const group = new THREE.Group()
  const white = standard(WHITE, 0.45)
  const face = cylinder(0.022, 0.022, 0.004, standard(0xdfe1e3, 0.5), 0, 0.03, 0.042, 32)
  face.rotation.x = Math.PI / 2
  group.add(box(0.058, 0.06, 0.04, white, 0, 0.03, 0.02), face, box(0.004, 0.004, 0.002, glow(BLUE), 0, 0.054, 0.041))
  const hole = standard(BLACK, 1)
  for (const side of [-1, 1]) group.add(box(0.005, 0.005, 0.002, hole, side * 0.0095, 0.03, 0.045))
  return group
})

/**
 * L'unité intérieure d'une pompe à chaleur (clim) : le bloc, sa barre et son voyant en bas (`children[2]`, qui garde son matériau : sa couleur dit
 * si elle marche). Origine au milieu du dessous du bloc.
 */
export const acUnit = lib(({ body = standard(WHITE, 0.4), bar = standard(0xc7cace, 0.35, 0.8) }: { body?: THREE.Material; bar?: THREE.Material } = {}): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.95, 0.3, 0.22, body, 0, 0.15, 0), box(0.8, 0.02, 0.02, bar, 0, 0.05, 0.12), box(0.03, 0.015, 0.006, new THREE.MeshBasicMaterial({ color: 0x8a8f96 }), 0.445, 0.04, 0.113))
  return group
})

/** Un téléphone posé à plat, écran allumé. */
export const smartphone = lib((): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.07, 0.008, 0.15, standard(BLACK, 0.3, 0.4), 0, 0.004, 0), box(0.062, 0.001, 0.138, glow(0x1b2a3c), 0, 0.0085, 0))
  return group
})

/** La tour d'un PC fixe (23 × 45 × 47 cm), posée au sol. */
export const pcTower = lib(({ body = standard(BLACK, 0.5, 0.3) }: { body?: THREE.Material } = {}): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.23, 0.47, 0.45, body, 0, 0.235, 0))
  return group
})

/** Un écran sans pied : le cadre noir et la dalle (`children[1]`, à son propre matériau : la maison y montre une caméra), tournée vers −z. Origine sous le milieu, 13 cm sous le cadre. */
export const monitor = lib(({ frame = standard(BLACK, 0.4), screen = 0x06070a }: { frame?: THREE.Material; screen?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.58, 0.34, 0.025, frame, 0, 0.3, 0.02), box(0.55, 0.31, 0.005, glow(screen), 0, 0.3, 0.005))
  return group
})

/** Un ordinateur portable ouvert : le socle (32 × 22 cm), son clavier sombre et l'écran incliné vers l'arrière, la dalle vers +z. */
export const laptop = lib(({ shell = standard(0x9a9da1, 0.4, 0.7), keys = standard(BLACK, 0.5) }: { shell?: THREE.Material; keys?: THREE.Material } = {}): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.32, 0.014, 0.22, shell, 0, 0.007, 0), box(0.27, 0.002, 0.1, keys, 0, 0.015, 0.02))
  const lid = new THREE.Group()
  lid.position.set(0, 0.014, -0.11)
  lid.rotation.x = -0.3
  lid.add(box(0.32, 0.21, 0.008, shell, 0, 0.105, 0), box(0.29, 0.18, 0.002, glow(0x1b2a3c), 0, 0.105, 0.005))
  group.add(lid)
  return group
})

/** La Chromecast : un galet noir et son bout de câble HDMI qui remonte ; contre un mur, face vers +z, centrée sur le galet. */
export const chromecast = lib((): THREE.Group => {
  const group = new THREE.Group()
  const black = standard(BLACK, 0.35, 0.3)
  const puck = cylinder(0.026, 0.026, 0.012, black, 0, 0, 0.006, 32)
  puck.rotation.x = Math.PI / 2
  group.add(puck, box(0.008, 0.05, 0.005, black, 0, 0.045, 0.004), box(0.004, 0.004, 0.002, glow(0xffffff), 0, -0.012, 0.013))
  return group
})
