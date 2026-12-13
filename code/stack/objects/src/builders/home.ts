import * as THREE from 'three'
import { darkSteel, decorMaterials, type DecorMaterials } from './materials'
import { box, cylinder, standard } from './primitives'
import { lib } from './tag'

// Les petits meubles et objets des pièces. Sauf mention, l'origine est au sol, au milieu, le devant vers +z.

/** Une serviette roulée et tassée, couchée le long de x : 32 cm de long, 15 cm de haut, 20 cm de profondeur. */
export const rolledTowel = lib(({ color = 0xeeeae0, long = 0.32 }: { color?: number; long?: number } = {}): THREE.Group => {
  const roll = cylinder(0.1, 0.1, long, standard(color, 1), 0, 0.075, 0, 16)
  roll.rotation.z = Math.PI / 2
  roll.scale.x = 0.75
  return new THREE.Group().add(roll)
})

/** La petite table de bistrot à pied en fonte, avec ses deux sets de table gris. */
export const bistroTable = lib((m: Pick<DecorMaterials, 'woodOld' | 'metal'> = decorMaterials()): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(0.72, 0.04, 0.72, m.woodOld, 0, 0.74, 0), cylinder(0.04, 0.05, 0.7, m.metal, 0, 0.37, 0))
  for (const angle of [0, 2.1, 4.2]) group.add(box(0.4, 0.04, 0.04, m.metal, Math.cos(angle) * 0.18, 0.03, Math.sin(angle) * 0.18).rotateY(-angle))
  for (const side of [-1, 1]) group.add(box(0.28, 0.004, 0.4, standard(0x8c9096, 0.9), side * 0.19, 0.762, 0))
  return group
})

/** Un bocal à couvercle d'inox. */
export const pantryJar = lib(({ tall = 0.18, radius = 0.045, color = 0xd9c9a0, lid }: { tall?: number; radius?: number; color?: number; lid?: THREE.Material | null } = {}): THREE.Group => {
  const group = new THREE.Group()
  group.add(cylinder(radius, radius, tall, standard(color, 0.6), 0, tall / 2, 0))
  if (lid !== null) group.add(cylinder(radius + 0.002, radius + 0.002, 0.015, lid ?? standard(0xb9bcc0, 0.4, 0.6), 0, tall + 0.0075, 0))
  return group
})

/** Une boîte de rangement du cellier. */
export const pantryBox = lib(({ tall = 0.2, color = 0xc98a4a }: { tall?: number; color?: number } = {}): THREE.Group => new THREE.Group().add(box(0.07, tall, 0.05, standard(color, 0.6), 0, tall / 2, 0)))

/** La rangée de pots à épices en inox, le long de x. */
export const spiceJars = lib(({ count = 17, gap = 0.055 }: { count?: number; gap?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const steel = standard(0xb9bcc0, 0.35, 0.7)
  for (let jar = 0; jar < count; jar += 1) group.add(cylinder(0.022, 0.022, 0.09, steel, (jar - (count - 1) / 2) * gap, 0.045, 0, 10))
  return group
})

/** Le meuble télé : une caisse de métal sombre sur quatre pieds en fer plat, un plateau de vieux bois et trois portes (deux carreaux, un panneau). */
export const tvStand = lib((m: Pick<DecorMaterials, 'metal' | 'woodOld' | 'woodDark' | 'glass' | 'wickerDark'> = decorMaterials()): THREE.Group => {
  const group = new THREE.Group()
  const stand = { width: 1.75, depth: 0.42, height: 0.5, legs: 0.1 }
  const front = stand.depth / 2
  const body = stand.height - stand.legs
  group.add(box(stand.width, body, stand.depth, m.metal, 0, stand.legs + body / 2, 0))
  group.add(box(stand.width - 0.06, 0.012, stand.depth - 0.06, m.woodOld, 0, stand.height + 0.006, 0))
  for (const side of [-1, 1]) for (const back of [-1, 1]) group.add(box(0.03, stand.legs, 0.08, m.metal, (stand.width / 2 - 0.1) * side, stand.legs / 2, (stand.depth / 2 - 0.06) * back))
  const leaf = (stand.width - 0.06) / 3
  for (const index of [-1, 0, 1]) {
    const x = index * leaf
    group.add(box(leaf - 0.08, 0.17, 0.008, m.woodDark, x, stand.legs + 0.125, front + 0.004))
    for (const pane of [-1, 1]) group.add(box((leaf - 0.1) / 2, 0.11, 0.008, m.glass, x + ((leaf - 0.08) / 4) * pane, stand.legs + 0.3, front + 0.004))
    for (const corner of [-1, 1]) for (const level of [0.06, 0.34]) group.add(box(0.03, 0.03, 0.01, m.wickerDark, x + (leaf / 2 - 0.03) * corner, stand.legs + level, front + 0.006))
  }
  return group
})

/** La télé au mur : son cadre noir et sa dalle (`children[1]`). Origine au milieu, contre le mur. */
export const television = lib(({ width = 1.25, frame = standard(0x15171a, 0.45, 0.3), screen = 0x101317 }: { width?: number; frame?: THREE.Material; screen?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  group.add(box(width, 0.72, 0.04, frame, 0, 0, 0.04), box(width - 0.03, 0.69, 0.005, new THREE.MeshBasicMaterial({ color: screen }), 0, 0, 0.065))
  return group
})

/** Le pouf tressé et sa bande sombre. */
export const pouf = lib((m: Pick<DecorMaterials, 'wicker' | 'wickerDark'> = decorMaterials()): THREE.Group => {
  const group = new THREE.Group()
  group.add(cylinder(0.26, 0.28, 0.34, m.wicker, 0, 0.17, 0), cylinder(0.275, 0.285, 0.09, m.wickerDark, 0, 0.13, 0))
  return group
})

/** La petite peluche jaune : un poisson rond à gros yeux, deux nageoires et une crête. */
export const plushFish = lib((m: Pick<DecorMaterials, 'white' | 'black'> = decorMaterials(), { color = 0xf2dc1e }: { color?: number } = {}): THREE.Group => {
  const yellow = standard(color, 0.95)
  const group = new THREE.Group()
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), yellow)
  body.scale.set(1.15, 0.85, 0.9)
  body.position.y = 0.04
  group.add(body)
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 10), m.white)
    eye.scale.z = 0.4
    eye.position.set(side * 0.024, 0.048, 0.04)
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), m.black)
    pupil.scale.z = 0.4
    pupil.position.set(side * 0.02, 0.044, 0.048)
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), yellow)
    fin.position.set(side * 0.062, 0.02, 0.01)
    group.add(eye, pupil, fin)
  }
  for (const lean of [-0.25, 0.2]) {
    const crest = cylinder(0.008, 0.01, 0.04, yellow, lean * 0.04, 0.095, -0.005)
    crest.rotation.z = -lean
    group.add(crest)
  }
  return group
})

export interface ClockOptions {
  /** Le cadran imprimé ; absent : un cadran blanc et ses douze repères. */
  face?: THREE.Material
  /** 1 : tournée vers +z ; -1 : vers -z (sans tourner le groupe : ses aiguilles tournent toujours autour de z). */
  front?: 1 | -1
}

/**
 * La pendule ronde : un cerclage de bois, un cadran blanc et deux aiguilles (les deux derniers enfants : l'heure puis la minute, des groupes posés
 * au centre). Origine au centre, contre le mur.
 */
export const wallClock = lib((m: { clock?: THREE.Material; wood?: THREE.Material; hands?: THREE.Material } = {}, { face, front = 1 }: ClockOptions = {}): THREE.Group => {
  const group = new THREE.Group()
  const hands = m.hands ?? darkSteel()
  const back = cylinder(0.19, 0.19, 0.03, m.clock ?? standard(0xf2ede0, 0.6), 0, 0, front * 0.02)
  back.rotation.x = Math.PI / 2
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.014, 8, 40), m.wood ?? decorMaterials().woodOld)
  rim.position.z = front * 0.03
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.182, 48), face ?? standard(0xfaf7ee, 0.6))
  dial.rotation.y = front === 1 ? 0 : Math.PI
  dial.position.z = front * 0.0355
  group.add(back, rim, dial)
  if (!face)
    for (let hour = 0; hour < 12; hour += 1) {
      const angle = (hour / 12) * Math.PI * 2
      const mark = box(0.006, 0.022, 0.002, hands, Math.sin(angle) * 0.155, Math.cos(angle) * 0.155, front * 0.037)
      mark.rotation.z = -angle
      group.add(mark)
    }
  // Au repos, 10 h 10.
  for (const [length, thick, turn] of [
    [0.11, 0.009, 305],
    [0.16, 0.006, 60],
  ]) {
    const hand = new THREE.Group()
    hand.position.z = front * 0.038
    hand.rotation.z = -front * THREE.MathUtils.degToRad(turn)
    hand.add(box(thick, length, 0.004, hands, 0, length / 2 - 0.015, 0))
    group.add(hand)
  }
  return group
})
