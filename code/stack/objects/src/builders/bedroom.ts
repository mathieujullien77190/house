import { lib } from './tag'
import * as THREE from 'three'
import { bedroomMaterials, mirrorGlass, type BedroomMaterials } from './materials'
import { box, cylinder, standard } from './primitives'

// Les meubles des chambres. Origine au sol : au pied de la tête de lit (le lit s'étend vers −x), sinon au milieu du meuble.

/** Le lit double de la chambre d'invité, à tête ajourée : cadre d'acacia sur pieds, drap bleu nuit, couette et deux oreillers (bordeaux par défaut). */
export const slattedBed = lib((m: Pick<BedroomMaterials, 'acacia' | 'navy' | 'black' | 'burgundy'> = bedroomMaterials(), { color }: { color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const duvet = color === undefined ? m.burgundy : standard(color, 0.95)
  group.add(box(2.1, 0.3, 1.72, m.acacia, -1.05, 0.2, 0), box(2.0, 0.2, 1.6, m.navy, -1.05, 0.45, 0))
  for (const side of [-1, 1]) for (const end of [0.05, 2.05]) group.add(box(0.07, 0.1, 0.07, m.acacia, -end, 0.05, side * 0.8))
  group.add(box(0.05, 1.05, 1.72, m.acacia, 0, 0.525, 0))
  for (let slat = 0; slat < 6; slat += 1) group.add(box(0.012, 0.012, 1.6, m.black, -0.028, 0.6 + slat * 0.075, 0))
  // La couette, bien tirée sur tout le lit (elle retombe un peu sur les côtés et au pied), et les deux oreillers à la tête.
  group.add(box(1.62, 0.07, 1.68, duvet, -1.26, 0.585, 0), box(1.62, 0.2, 0.02, duvet, -1.26, 0.5, -0.84), box(1.62, 0.2, 0.02, duvet, -1.26, 0.5, 0.84))
  group.add(box(0.02, 0.2, 1.68, duvet, -2.07, 0.5, 0))
  for (const side of [-1, 1]) group.add(box(0.42, 0.12, 0.66, duvet, -0.28, 0.61, side * 0.4))
  return group
})

/** Le lit double de la chambre de Matou (1,40 × 2 m), à tête pleine : drap blanc, couette (vert sauge par défaut) qui retombe, deux oreillers. */
export const plainBed = lib((m: Pick<BedroomMaterials, 'acacia' | 'white'> = bedroomMaterials(), { color = 0x7d9478 }: { color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const bed = { wide: 1.4, long: 2.0 }
  const middle = -bed.long / 2
  const duvet = standard(color, 0.95)
  group.add(box(bed.long + 0.04, 0.28, bed.wide + 0.08, m.acacia, middle - 0.01, 0.14, 0))
  group.add(box(0.05, 1.0, bed.wide + 0.08, m.acacia, -0.005, 0.5, 0))
  group.add(box(bed.long, 0.2, bed.wide, m.white, middle - 0.02, 0.38, 0))
  group.add(box(bed.long * 0.72, 0.06, bed.wide + 0.02, duvet, middle - bed.long * 0.15, 0.5, 0))
  // La couette retombe sur les deux côtés et au pied.
  for (const side of [-1, 1]) group.add(box(bed.long * 0.72, 0.22, 0.02, duvet, middle - bed.long * 0.15, 0.4, side * (bed.wide / 2 + 0.01)))
  group.add(box(0.02, 0.22, bed.wide + 0.02, duvet, middle - bed.long / 2 - 0.03, 0.4, 0))
  for (const side of [-1, 1]) group.add(box(0.4, 0.12, 0.55, m.white, -0.28, 0.54, side * 0.33))
  return group
})

/** La table de chevet ronde, sur trois pieds noirs. */
export const roundNightstand = lib((m: Pick<BedroomMaterials, 'acacia' | 'black'> = bedroomMaterials()): THREE.Group => {
  const group = new THREE.Group()
  group.add(cylinder(0.2, 0.2, 0.03, m.acacia, 0, 0.5, 0))
  for (const turn of [0, 2.1, 4.2]) group.add(box(0.012, 0.5, 0.012, m.black, Math.cos(turn) * 0.12, 0.25, Math.sin(turn) * 0.12))
  return group
})

/** La table de chevet carrée et sa petite lampe (pied noir, abat-jour clair). */
export const boxNightstand = lib((m: Pick<BedroomMaterials, 'acacia' | 'black' | 'white'> = bedroomMaterials()): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.36, 0.5, 0.42, m.acacia, 0, 0.25, 0))
  group.add(cylinder(0.05, 0.06, 0.03, m.black, 0, 0.515, 0), box(0.012, 0.22, 0.012, m.black, 0, 0.64, 0))
  group.add(cylinder(0.08, 0.11, 0.14, m.white, 0, 0.78, 0))
  return group
})

/** La commode à trois tiroirs et sa petite télé, la façade vers +x. */
export const chestWithTv = lib((m: Pick<BedroomMaterials, 'acacia' | 'black'> = bedroomMaterials()): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.45, 0.72, 0.95, m.acacia, 0, 0.48, 0), box(0.48, 0.03, 0.99, m.acacia, 0, 0.855, 0))
  for (const z of [-0.43, 0.43]) for (const x of [-0.19, 0.19]) group.add(box(0.04, 0.12, 0.04, m.acacia, x, 0.06, z))
  for (let drawer = 0; drawer < 3; drawer += 1) group.add(box(0.006, 0.012, 0.5, m.black, 0.227, 0.74 - drawer * 0.22, 0))
  group.add(box(0.03, 0.36, 0.62, m.black, -0.05, 1.08, 0), box(0.12, 0.02, 0.22, m.black, -0.05, 0.88, 0))
  return group
})

/** Le miroir sur pied, la glace vers +x ; la pièce le tourne et le penche. */
export const standingMirror = lib((m: Pick<BedroomMaterials, 'acacia'> = bedroomMaterials()): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.04, 1.6, 0.5, m.acacia, 0, 0.85, 0), box(0.006, 1.48, 0.4, mirrorGlass(), 0.023, 0.85, 0))
  return group
})

/** Le bureau de la chambre de Matou, dos au mur (−z) : un plateau d'acacia de 1,40 × 0,60 m sur quatre pieds noirs, une lampe d'architecte noire et la chaise, tournée vers lui. */
export const writingDesk = lib((m: Pick<BedroomMaterials, 'acacia' | 'black' | 'metal'> = bedroomMaterials()): THREE.Group => {
  const group = new THREE.Group()
  const desk = { long: 1.4, deep: 0.6, top: 0.74 }
  const wall = -desk.deep / 2 - 0.002
  group.add(box(desk.long, 0.03, desk.deep, m.acacia, 0, desk.top - 0.015, 0))
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) group.add(box(0.035, desk.top - 0.03, 0.035, m.black, dx * (desk.long / 2 - 0.05), (desk.top - 0.03) / 2, dz * (desk.deep / 2 - 0.05)))
  const lampX = desk.long / 2 - 0.18
  group.add(cylinder(0.07, 0.07, 0.02, m.black, lampX, desk.top + 0.01, wall + 0.12))
  group.add(box(0.012, 0.38, 0.012, m.black, lampX, desk.top + 0.2, wall + 0.12).rotateX(0.35), box(0.012, 0.3, 0.012, m.black, lampX, desk.top + 0.42, wall + 0.25).rotateX(-0.9))
  group.add(cylinder(0.03, 0.07, 0.1, m.black, lampX, desk.top + 0.44, wall + 0.38))
  const chair = new THREE.Group()
  chair.position.set(0, 0, desk.deep / 2 + 0.12)
  chair.add(cylinder(0.22, 0.22, 0.06, m.black, 0, 0.47, 0), box(0.42, 0.42, 0.05, m.black, 0, 0.72, 0.2), cylinder(0.025, 0.025, 0.42, m.metal, 0, 0.23, 0))
  group.add(chair)
  return group
})
