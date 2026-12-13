import { lib } from './tag'
import * as THREE from 'three'
import { livingMaterials } from './materials'
import type { LivingMaterials } from './materials'
import { box, cylinder, seeded, standard } from './primitives'

// Les meubles de la maison qui tiennent seuls. L'origine est au sol, au milieu du meuble ; il regarde vers +z. `m` : les matériaux de la scène, partagés
// d'un meuble à l'autre ; `color` change la teinte de l'objet seul.

/** Un canapé d'angle marron : le corps de 2,2 m (dossier, accoudoirs, deux assises), une méridienne, trois coussins de dossier, et trois coussins (deux orange, un rouge). */
export const sofa = lib((m: Pick<LivingMaterials, 'sofa' | 'orange' | 'red'> = livingMaterials(), { color }: { color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const cover = color === undefined ? m.sofa : standard(color, 0.95)
  const width = 2.2
  const depth = 0.88
  // La méridienne : sa largeur, et ce dont elle dépasse devant le canapé.
  const chaise = { width: 0.75, length: 0.9 }
  group.add(box(width, 0.42, depth, cover, 0, 0.21, 0))
  group.add(box(width, 0.45, 0.24, cover, 0, 0.64, -depth / 2 + 0.12))
  for (const side of [-1, 1]) group.add(box(0.2, 0.3, depth, cover, (width / 2 - 0.1) * side, 0.57, 0))
  // Deux places à gauche de la méridienne : chacune son coussin d'assise et son gros coussin de dossier, un peu penché en arrière.
  const chaiseX = width / 2 - chaise.width / 2
  const backCushion = (x: number, wide: number) => {
    const cushion = box(wide, 0.46, 0.2, cover, x, 0.78, -0.17)
    cushion.rotation.x = -0.18
    return cushion
  }
  // Les coussins marron se touchent bord à bord, d'un accoudoir à l'autre, et débordent un peu devant l'assise.
  const seats: [number, number][] = [
    [-0.595, 0.61],
    [0.02, 0.62],
  ]
  const chaiseSeat = { x: 0.68, width: 0.7 }
  for (const [x, wide] of seats) group.add(box(wide, 0.15, 0.72, cover, x, 0.495, 0.13), backCushion(x, wide))
  group.add(backCushion(chaiseSeat.x, chaiseSeat.width))
  // Les coussins : un orange contre l'accoudoir de gauche ; un orange et un rouge dans l'angle de la méridienne, appuyés au dossier.
  const pillow = (material: THREE.Material, x: number, z: number, turn: number) => {
    const holder = new THREE.Group()
    holder.position.set(x, 0.74, z)
    holder.rotation.y = turn
    const cushion = box(0.42, 0.42, 0.11, material, 0, 0, 0)
    cushion.rotation.x = -0.45
    holder.add(cushion)
    return holder
  }
  group.add(pillow(m.orange, -0.66, 0.12, 0.5), pillow(m.orange, chaiseX - 0.2, 0.02, -0.15), pillow(m.red, chaiseX + 0.1, 0.1, 0.2))
  // La méridienne : un bloc de plus devant, côté ouest (le côté +x de ce repère, tourné vers le nord).
  const chaiseZ = depth / 2 + chaise.length / 2
  group.add(box(chaise.width, 0.42, chaise.length, cover, chaiseX, 0.21, chaiseZ))
  group.add(box(chaiseSeat.width, 0.15, chaise.length + 0.52, cover, chaiseSeat.x, 0.495, chaiseZ - 0.19))
  return group
})

/** La table basse : un plateau de vieux bois dans un cadre d'acier, une étagère en bas, et dessus un ordinateur portable ouvert (l'écran côté +z). */
export const coffeeTable = lib((m: Pick<LivingMaterials, 'woodOld' | 'woodDark' | 'metal' | 'black'> = livingMaterials(), { laptopOn = true }: { laptopOn?: boolean } = {}): THREE.Group => {
  const group = new THREE.Group()
  // Le plateau : six planches de vieux bois dans le sens de la longueur, avec leurs nœuds sombres, serties dans un cadre d'acier.
  for (let plank = 0; plank < 6; plank += 1) group.add(box(1.24, 0.02, 0.088, m.woodOld, 0, 0.434, -0.225 + plank * 0.09))
  const knot = seeded(131)
  for (let spot = 0; spot < 14; spot += 1) {
    const mark = cylinder(0.008 + knot() * 0.014, 0.008 + knot() * 0.014, 0.001, m.woodDark, (knot() - 0.5) * 1.16, 0.4445, (knot() - 0.5) * 0.5, 9)
    mark.scale.x = 2 + knot() * 2
    group.add(mark)
  }
  for (const side of [-1, 1]) group.add(box(1.3, 0.04, 0.03, m.metal, 0, 0.427, side * 0.285), box(0.03, 0.04, 0.54, m.metal, side * 0.635, 0.427, 0))
  // À chaque coin, un pied en fer plat plié en U : la branche du coin, inclinée vers l'intérieur, son talon au sol et la branche droite.
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const slanted = box(0.014, 0.41, 0.06, m.metal, x * 0.62, 0.204, z * 0.27)
    slanted.rotation.z = -x * 0.07
    group.add(slanted, box(0.11, 0.014, 0.06, m.metal, x * 0.553, 0.007, z * 0.27), box(0.014, 0.41, 0.06, m.metal, x * 0.5, 0.205, z * 0.27))
  }
  // L'étagère du bas : un cadre de cornière et des lattes de bois sombre, à claire-voie.
  for (const side of [-1, 1]) group.add(box(1.2, 0.028, 0.016, m.metal, 0, 0.15, side * 0.248), box(0.016, 0.028, 0.48, m.metal, side * 0.49, 0.15, 0))
  for (let slat = 0; slat < 5; slat += 1) group.add(box(0.98, 0.016, 0.078, m.woodDark, 0, 0.154, -0.192 + slat * 0.096))
  if (!laptopOn) return group
  // Le portable ouvert : un socle plat gris (32 × 22 cm, son clavier sombre) et un écran incliné vers l'arrière, la dalle sombre tournée vers +z. Marqué `userData.laptop` (relié à la box par le WiFi) et `userData.solid` (blanc plein en vue Matrix).
  const laptop = new THREE.Group()
  laptop.userData.laptop = true
  laptop.userData.solid = true
  laptop.position.set(0.15, 0.445, 0)
  laptop.add(box(0.32, 0.014, 0.22, m.metal, 0, 0.007, 0), box(0.27, 0.002, 0.1, m.black, 0, 0.015, 0.02))
  const lid = new THREE.Group()
  lid.position.set(0, 0.014, -0.11)
  lid.rotation.x = -0.3
  lid.add(box(0.32, 0.21, 0.008, m.metal, 0, 0.105, 0), box(0.29, 0.18, 0.002, new THREE.MeshBasicMaterial({ color: 0x1b2a3c }), 0, 0.105, 0.005))
  laptop.add(lid)
  group.add(laptop)
  return group
})

/**
 * Le fauteuil colonial : un châssis bas en bois sombre sur patins, une assise et un dossier incliné en cuir brun patiné
 * (le dossier dans son cadre de bois), et deux accoudoirs cintrés qui partent du dossier et retombent en boucle jusqu'au patin.
 */
export const armchair = lib((m: Pick<LivingMaterials, 'leather' | 'woodDark'> = livingMaterials(), { color }: { color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const leather = color === undefined ? m.leather : standard(color, 0.5)
  // L'assise et son châssis : deux patins, une ceinture basse, le coussin de cuir.
  group.add(box(0.56, 0.1, 0.56, leather, 0, 0.36, 0.02), box(0.6, 0.05, 0.6, m.woodDark, 0, 0.28, 0), box(0.5, 0.04, 0.04, m.woodDark, 0, 0.14, 0.28))
  for (const post of [-0.12, 0, 0.12]) group.add(box(0.025, 0.1, 0.03, m.woodDark, post, 0.2, 0.28))
  // Le dossier, incliné vers l'arrière : un cadre de bois, le cuir dedans, la traverse haute.
  const back = new THREE.Group()
  back.position.set(0, 0.4, -0.26)
  back.rotation.x = -0.28
  back.add(box(0.6, 0.56, 0.04, m.woodDark, 0, 0.28, -0.03), box(0.5, 0.42, 0.05, leather, 0, 0.25, 0.01), box(0.6, 0.09, 0.05, m.woodDark, 0, 0.53, 0))
  group.add(back)
  for (const side of [-1, 1]) {
    const armX = 0.33 * side
    group.add(box(0.07, 0.06, 0.66, m.woodDark, armX, 0.03, 0))
    // L'accoudoir : une lame plate du dossier vers l'avant, puis la boucle qui redescend au patin.
    group.add(box(0.07, 0.035, 0.42, m.woodDark, armX, 0.6, -0.04), box(0.06, 0.5, 0.05, m.woodDark, armX, 0.31, -0.27))
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.025, 8, 20, Math.PI), m.woodDark)
    loop.scale.set(0.6, 1, 2.6)
    loop.rotation.set(0, Math.PI / 2, -Math.PI / 2)
    loop.position.set(armX, 0.33, 0.17)
    group.add(loop)
  }
  return group
})

/**
 * La chaise paillée de la cuisine, en bois foncé : assise en paille tressée (quatre triangles vers le centre) dans un cadre, pieds avant sabre,
 * montants arrière inclinés, traverse haute chantournée, trois barreaux en éventail, traverse basse et barreaux entre les pieds.
 */
export const strawChair = lib((m: Pick<LivingMaterials, 'woodDark'> = livingMaterials(), { color }: { color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const wood = color === undefined ? m.woodDark : standard(color, 0.6)
  const seatY = 0.45
  // Le cadre de l'assise et la paille, un peu bombée.
  for (const side of [-1, 1]) group.add(box(0.03, 0.045, 0.4, wood, side * 0.195, seatY - 0.02, 0), box(0.42, 0.045, 0.03, wood, 0, seatY - 0.02, side * 0.185))
  const straw = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.035, 4, 1), standard(0xc9a05a, 0.95))
  straw.rotation.y = Math.PI / 4
  straw.scale.set(1, 1, 0.95)
  straw.position.set(0, seatY + 0.012, 0)
  group.add(straw, box(0.37, 0.02, 0.35, standard(0xb98a45, 0.95), 0, seatY - 0.005, 0))
  // Quatre pieds droits, d'aplomb sous les coins de l'assise.
  for (const side of [-1, 1]) {
    const front = box(0.035, seatY, 0.035, wood, side * 0.195, seatY / 2, 0.185)
    // Le pied arrière, droit lui aussi ; le montant du dossier le prolonge, incliné vers l'arrière au-dessus de l'assise.
    const rear = box(0.035, seatY, 0.035, wood, side * 0.195, seatY / 2, -0.185)
    const post = box(0.035, 0.46, 0.03, wood, side * 0.19, seatY + 0.22, -0.225)
    post.rotation.x = -0.14
    group.add(front, rear, post)
    // Les deux barreaux de côté entre les pieds.
    for (const y of [0.2, 0.3]) group.add(box(0.016, 0.016, 0.37, wood, side * 0.195, y, 0))
  }
  group.add(box(0.37, 0.016, 0.016, wood, 0, 0.25, 0.19), box(0.37, 0.016, 0.016, wood, 0, 0.22, -0.2))
  // Le dossier : traverse haute à chapeau, traverse basse cintrée, trois barreaux en éventail.
  const topY = seatY + 0.42
  group.add(box(0.4, 0.07, 0.025, wood, 0, topY, -0.257), box(0.2, 0.03, 0.025, wood, 0, topY + 0.045, -0.262))
  group.add(box(0.36, 0.045, 0.022, wood, 0, seatY + 0.17, -0.222), box(0.14, 0.025, 0.022, wood, 0, seatY + 0.2, -0.226))
  for (const fan of [-1, 0, 1]) {
    const bar = box(0.022, 0.22, 0.014, wood, fan * 0.045, seatY + 0.295, -0.24)
    bar.rotation.set(-0.14, 0, -fan * 0.2)
    group.add(bar)
  }
  return group
})

/** Une chaise de salle à manger : coque rembourrée de tissu (assise épaisse, dossier enveloppant incliné), sur un fût et quatre pieds d'acier noir en étoile. `material` : son tissu. */
export const diningChair = lib((m: Pick<LivingMaterials, 'chairOrange' | 'black'> = livingMaterials(), { material = m.chairOrange, color }: { material?: THREE.Material; color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const fabric = color === undefined ? material : standard(color, 0.85)
  group.add(box(0.48, 0.09, 0.46, fabric, 0, 0.47, 0.01))
  const back = box(0.46, 0.42, 0.07, fabric, 0, 0.72, -0.23)
  back.rotation.x = -0.14
  group.add(back)
  // Les deux joues qui prolongent le dossier vers l'avant.
  for (const side of [-1, 1]) {
    const wing = box(0.06, 0.2, 0.2, fabric, side * 0.22, 0.6, -0.14)
    wing.rotation.x = -0.14
    group.add(wing)
  }
  group.add(cylinder(0.025, 0.025, 0.14, m.black, 0, 0.36, 0))
  for (let leg = 0; leg < 4; leg += 1) {
    const pivot = new THREE.Group()
    pivot.position.set(0, 0.3, 0)
    pivot.rotation.y = Math.PI / 4 + (leg * Math.PI) / 2
    const bar = box(0.02, 0.44, 0.03, m.black, 0.14, -0.15, 0)
    bar.rotation.z = 0.75
    pivot.add(bar)
    group.add(pivot)
  }
  return group
})

/**
 * Le frigo noir, sa façade (vers -x) couverte d'aimants colorés. Sur une prise connectée : marqué (`userData.fridge`, blanc en vue Matrix, trait WiFi de la box).
 * `magnets` : leur nombre ; `seed` : leur tirage.
 */
export const fridge = lib((m: Pick<LivingMaterials, 'black' | 'metal'> = livingMaterials(), { magnets = 18, seed = 44 }: { magnets?: number; seed?: number } = {}): THREE.Group => {
  const body = new THREE.Group()
  body.userData.fridge = true
  body.userData.solid = true
  body.add(box(0.6, 1.85, 0.65, m.black, 0, 0.925, 0))
  body.add(box(0.6, 0.015, 0.64, m.metal, 0, 0.62, 0))
  const draw = seeded(seed)
  for (let index = 0; index < magnets; index += 1) {
    const color = [0xe0a23c, 0xc23b2f, 0x2f7ac2, 0xf2ede0][Math.floor(draw() * 4)]
    body.add(box(0.005, 0.06 + draw() * 0.04, 0.06 + draw() * 0.04, standard(color, 0.7), -0.303, 0.8 + draw() * 0.95, -0.24 + draw() * 0.48))
  }
  return body
})
