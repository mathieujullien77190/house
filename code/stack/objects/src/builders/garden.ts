import { lib } from './tag'
import * as THREE from 'three'
import { woodOf } from './branches'
import { box, cylinder, fused, seeded, standard, woodTexture } from './primitives'

// Les objets du jardin. L'origine est au sol, au milieu de l'objet.

/** La taille et les teintes d'une poubelle à roulettes (m). `upturned` : retournée, sans couvercle, ses deux roulettes en l'air. */
export interface WheelieBinOptions {
  wide?: number
  tall?: number
  deep?: number
  color?: number
  lidColor?: number
  upturned?: boolean
  /** Les matériaux de la scène, quand plusieurs poubelles les partagent. */
  body?: THREE.Material
  wheel?: THREE.Material
}

/** La poubelle à roulettes, le seul modèle de toutes les poubelles de la maison : un bac, son couvercle qui déborde et deux roulettes. */
export const wheelieBin = lib(({ wide = 0.56, tall = 0.9, deep = 0.5, color = 0x7f8388, lidColor = 0x7a5540, upturned = false, body, wheel }: WheelieBinOptions = {}): THREE.Group => {
  const bin = new THREE.Group()
  const shell = body ?? standard(color, 0.7)
  const iron = wheel ?? standard(0x2a2d31, 0.6, 0.4)
  // Debout, le bac est porté 10 cm au-dessus du sol ; retourné, son ouverture est contre la terre.
  const lift = upturned ? 0 : 0.1
  bin.add(box(wide, tall, deep, shell, 0, lift + tall / 2, 0))
  if (!upturned) bin.add(box(wide + 0.06, 0.06, deep + 0.04, standard(lidColor, 0.6), 0.02, 0.13 + tall, 0))
  const [radius, thick] = upturned ? [0.1, 0.045] : [0.09, 0.04]
  const [x, y, z] = upturned ? [wide / 2 - 0.05, tall - 0.1, deep / 2 - 0.05] : [-(wide / 2 - 0.06), 0.09, deep / 2 - 0.02]
  for (const side of [-1, 1]) {
    const round = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, thick, 14), iron)
    round.rotation.x = Math.PI / 2
    round.position.set(x, y, side * z)
    bin.add(round)
  }
  return bin
})

/** Une palette de bois, longue d'un mètre le long de z et large de `wide` le long de x, haute de `tall` : trois semelles en bas, trois rangs de dés, et un plancher de cinq planches ajourées. */
export const pallet = lib(({ tall = 0.14, wide = 1, color = 0xc2a070 }: { tall?: number; wide?: number; color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const wood = standard(woodTexture(color, 227), 0.9)
  for (const row of [-1, 0, 1]) {
    group.add(box(wide, 0.02, 0.1, wood, 0, 0.01, row * 0.45))
    for (const block of [-1, 0, 1]) group.add(box(0.12, tall - 0.04, 0.1, wood, block * (wide / 2 - 0.06), tall / 2, row * 0.45))
  }
  for (let plank = 0; plank < 5; plank += 1) group.add(box(0.14, 0.02, 1, wood, -wide / 2 + 0.07 + plank * ((wide - 0.14) / 4), tall - 0.01, 0))
  return group
})

/** Une cuve à eau cubique de 1 m (un cubitainer) : une palette de bois qui la tient 14 cm au-dessus de l'herbe, une cuve de plastique blanc laiteux dans une cage de tubes d'acier, un bouchon noir au milieu du dessus. */
export const waterTank = lib(({ color = 0xe8edf0 }: { color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const plastic = standard(color, 0.35)
  const steel = standard(0x8d9298, 0.5, 0.6)
  const black = standard(0x17181a, 0.6)
  group.add(...pallet().children)
  group.add(box(0.94, 0.84, 0.94, plastic, 0, 0.56, 0))
  // La cage : quatre montants aux coins, et des tubes qui ceinturent la cuve à quatre hauteurs.
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) group.add(box(0.02, 0.86, 0.02, steel, sx * 0.49, 0.57, sz * 0.49))
  for (const height of [0.26, 0.5, 0.74, 0.99]) {
    for (const side of [-1, 1]) group.add(box(0.98, 0.014, 0.014, steel, 0, height, side * 0.49), box(0.014, 0.014, 0.98, steel, side * 0.49, height, 0))
  }
  group.add(cylinder(0.08, 0.08, 0.05, black, 0, 1.025, 0, 16))
  return group
})

/** La table de jardin blanche ovale et ses quatre chaises. */
export const gardenTableSet = lib(({ color = 0xf2f2ee, chairs = true }: { color?: number; chairs?: boolean } = {}): THREE.Group => {
  const set = new THREE.Group()
  const plastic = standard(color, 0.6)
  const top = cylinder(0.55, 0.55, 0.04, plastic, 0, 0.72, 0, 28)
  top.scale.z = 1.5
  set.add(top)
  for (const [dx, dz] of [
    [-0.3, -0.5],
    [0.3, -0.5],
    [-0.3, 0.5],
    [0.3, 0.5],
  ])
    set.add(box(0.04, 0.7, 0.04, plastic, dx, 0.35, dz))
  if (!chairs) return set
  for (const [dx, dz, turn] of [
    [0, -1.2, 0],
    [0, 1.2, Math.PI],
    [-0.9, 0, Math.PI / 2],
    [0.9, 0, -Math.PI / 2],
  ]) {
    const chair = new THREE.Group()
    chair.position.set(dx, 0, dz)
    chair.rotation.y = turn
    chair.add(box(0.48, 0.04, 0.46, plastic, 0, 0.42, 0), box(0.48, 0.5, 0.04, plastic, 0, 0.68, -0.23))
    for (const side of [-1, 1])
      chair.add(
        box(0.04, 0.42, 0.04, plastic, side * 0.21, 0.21, 0.2),
        box(0.04, 0.42, 0.04, plastic, side * 0.21, 0.21, -0.2),
        box(0.04, 0.03, 0.44, plastic, side * 0.24, 0.6, 0),
      )
    set.add(chair)
  }
  return set
})

/** La mangeoire des pinsons (projet CNC « mangeoire-pinson ») : un plateau carré de 28 cm à rebord de 3 cm, sa boîte de 5,6 cm dessous (le manche y entre) et son cadre de 9,6 cm. */
const FEEDER = { side: 0.28, rim: 0.03, wall: 0.006, box: 0.056, boxTall: 0.063, frame: 0.096 }

/**
 * Une bêche-fourche plantée dans la pelouse, la mangeoire des pinsons posée sur son manche : quatre dents et une douille noires, un manche en bois (le haut à 1,30 m).
 * `color` : la teinte de la mangeoire. Le fond du plateau est marqué pour les oiseaux (`userData.feederTray`).
 */
export const forkFeeder = lib(({ color = 0xf2f2ee }: { color?: number } = {}): THREE.Group => {
  const fork = new THREE.Group()
  const [metal, wood, feeder] = [standard(0x2a2c2f, 0.5, 0.5), standard(0xc9a77a, 0.85), standard(color, 0.5)]
  // Les dents s'enfoncent à moitié dans le terrain, sous la traverse.
  const tines = [-0.075, -0.025, 0.025, 0.075].map((x) => cylinder(0.005, 0.004, 0.14, metal, x, -0.01, 0, 8))
  fork.add(fused([...tines, box(0.17, 0.02, 0.015, metal, 0, 0.07, 0), cylinder(0.012, 0.016, 0.18, metal, 0, 0.17, 0, 10)], metal), cylinder(0.016, 0.016, 1.04, wood, 0, 0.78, 0, 12))
  const top = 1.3
  const { side, rim, wall, box: inner, boxTall, frame } = FEEDER
  const pieces = [box(inner, boxTall, inner, feeder, 0, top - boxTall / 2, 0), box(frame, wall, frame, feeder, 0, top - wall / 2, 0), box(side, wall, side, feeder, 0, top + wall / 2, 0)]
  for (const sign of [1, -1]) {
    pieces.push(box(side, rim, wall, feeder, 0, top + rim / 2 - wall, (sign * (side - wall)) / 2), box(wall, rim, side - 2 * wall, feeder, (sign * (side - wall)) / 2, top + rim / 2 - wall, 0))
  }
  fork.add(fused(pieces, feeder))
  // Dans le plateau : des graines éparses sur tout le fond, blondes (millet) et noires (tournesol), couchées à plat, chacune tournée au hasard.
  const [blond, dark] = [wood, standard(0x5b4632, 0.95)]
  const scatter = seeded(311)
  const spread = side - 2 * wall - 0.02
  const grains = (count: number, material: THREE.Material, size: [number, number]): THREE.Mesh =>
    fused(
      Array.from({ length: count }, () => {
        const grain = box(size[0], 0.003, size[1], material, (scatter() - 0.5) * spread, top + wall + 0.0015, (scatter() - 0.5) * spread)
        grain.rotation.y = scatter() * Math.PI
        return grain
      }),
      material,
    )
  fork.add(grains(40, blond, [0.006, 0.004]), grains(22, dark, [0.012, 0.006]))
  // Le fond du plateau, marqué pour les oiseaux (le côté du plateau, la hauteur et l'épaisseur de son rebord, sa hauteur au-dessus du sol) : son pied repère aussi le sol où picorent les moineaux.
  const tray = new THREE.Object3D()
  tray.position.set(0, top + wall, 0)
  tray.userData.feederTray = { side, rim: rim - 2 * wall, wall, above: top + wall }
  fork.add(tray)
  return fork
})

/** La souche : un tronc coupé de 20 cm de diamètre, à 10 cm du sol ; son écorce et le bois clair du dessus, avec deux cernes. */
export const stump = lib((): THREE.Group => {
  const souche = new THREE.Group()
  const [bark, wood] = [standard(0x5b4632, 0.95), standard(0xc9a77a, 0.85)]
  const ring = bark
  // (Le tronc descend 5 cm sous le terrain : penché, son pied ne se décolle pas.)
  // Chaque cerne : un disque sombre, puis un disque clair un peu plus petit juste au-dessus (l'écorce et le bois clair sont chacun fondus en un objet).
  const disc = (radius: number, at: number, material: THREE.Material): THREE.Mesh => cylinder(radius, radius, 0.001, material, 0, 0.1 + at, 0, 14)
  souche.add(
    fused([cylinder(0.1, 0.11, 0.15, bark, 0, 0.025, 0, 14), disc(0.07, 0.0045, ring), disc(0.038, 0.0055, ring)], bark),
    fused([cylinder(0.094, 0.094, 0.004, wood, 0, 0.102, 0, 14), disc(0.062, 0.005, wood), disc(0.031, 0.006, wood)], wood),
  )
  return souche
})

/** Les matières du salon de jardin : le métal crème de l'ossature, la corde beige foncé, les lattes claires de la table, les coussins. */
export const loungeMaterials = () => ({ metal: standard(0xd8d3c4, 0.6, 0.2), rope: standard(0x9b7c5e, 0.95), slat: standard(0xb99b74, 0.8), cushion: standard(0xdccfb4, 0.95) })

export type LoungeMaterials = ReturnType<typeof loungeMaterials>

/** La hauteur de l'assise, du bout des accoudoirs (devant) et du dossier (m). */
const SEAT = { level: 0.3, arm: 0.5, back: 0.72, deep: 0.72, corner: 0.2 }

/**
 * Un siège du salon de jardin (d'après photo), de tant de places : une ossature de métal crème (quatre pieds ronds, une assise à lattes), et
 * autour un arceau gainé de corde qui part du haut des pieds de devant, monte le long des côtés et fait le dossier, les coins arrondis ; des
 * brins de corde serrés le relient à l'assise. Dessus, des coussins : un d'assise et un de dossier par place. Il regarde vers +z.
 * `color` : la teinte des coussins.
 */
export const loungeSeat = lib((places = 1, m: LoungeMaterials = loungeMaterials(), { color }: { color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const cushions = color === undefined ? m.cushion : standard(color, 0.95)
  const place = 0.6
  const wide = places * place + 0.16
  const { level, arm, back, deep, corner } = SEAT
  const [halfWide, halfDeep] = [wide / 2, deep / 2]
  group.add(box(wide - 0.04, 0.025, deep - 0.04, m.metal, 0, level - 0.0125, 0))
  for (const side of [-1, 1]) {
    group.add(cylinder(0.02, 0.02, arm, m.metal, side * halfWide, arm / 2, halfDeep, 12), cylinder(0.02, 0.02, level, m.metal, side * (halfWide - 0.05), level / 2, -halfDeep + 0.05, 12))
  }
  // L'arceau, vu de dessus : le côté gauche de l'avant vers l'arrière, un quart de rond, le dos, un quart de rond, le côté droit. Il monte le
  // long des côtés, de la hauteur des accoudoirs à celle du dossier.
  const path: THREE.Vector3[] = []
  const sideLong = deep - corner
  const rise = (share: number): number => arm + (back - arm) * Math.min(1, share) ** 0.8
  const steps = { side: Math.ceil(sideLong / 0.05), corner: 6, back: Math.ceil((wide - corner * 2) / 0.05) }
  for (let index = 0; index < steps.side; index += 1) path.push(new THREE.Vector3(-halfWide, rise(index / steps.side), halfDeep - (index / steps.side) * sideLong))
  for (let index = 0; index < steps.corner; index += 1) {
    const turn = (index / steps.corner) * (Math.PI / 2)
    path.push(new THREE.Vector3(-halfWide + corner - Math.cos(turn) * corner, back, -halfDeep + corner - Math.sin(turn) * corner))
  }
  for (let index = 0; index <= steps.back; index += 1) path.push(new THREE.Vector3(-halfWide + corner + (index / steps.back) * (wide - corner * 2), back, -halfDeep))
  // L'autre moitié : le miroir de la première.
  const mirrored = path.slice(0, steps.side + steps.corner).reverse().map((point) => new THREE.Vector3(-point.x, point.y, point.z))
  path.push(...mirrored)
  const cord = woodOf(m.rope)
  path.slice(1).forEach((point, index) => {
    cord.limb(path[index], point, 0.022, 0.022)
    // Un brin de corde descend de l'arceau au bord de l'assise, un peu en dedans.
    cord.limb(point, new THREE.Vector3(point.x * 0.96, level, point.z * 0.96), 0.004, 0.004)
  })
  cord.grow(group)
  for (let index = 0; index < places; index += 1) {
    const x = -((places - 1) * place) / 2 + index * place
    const pillow = box(place - 0.04, 0.36, 0.12, cushions, x, level + 0.3, -halfDeep + 0.16)
    pillow.rotation.x = -0.14
    group.add(box(place - 0.03, 0.1, deep - 0.12, cushions, x, level + 0.05, 0.03), pillow)
  }
  return group
})

/** La table basse du salon de jardin (d'après photo) : un plateau de lattes claires en travers, dans un cadre, sur quatre pieds ronds de métal crème posés aux coins, qui dépassent un peu du plateau. */
export const loungeTable = lib((m: LoungeMaterials = loungeMaterials()): THREE.Group => {
  const group = new THREE.Group()
  const top = { long: 1.1, wide: 0.6, tall: 0.4, slats: 16 }
  group.add(box(top.long, 0.02, top.wide, m.slat, 0, top.tall - 0.02, 0))
  const pitch = (top.long - 0.06) / top.slats
  for (let slat = 0; slat < top.slats; slat += 1) group.add(box(pitch - 0.007, 0.012, top.wide - 0.06, m.slat, -top.long / 2 + 0.03 + pitch * (slat + 0.5), top.tall - 0.004, 0))
  // Le cadre : un jonc autour des lattes.
  for (const side of [-1, 1]) {
    group.add(box(top.long, 0.014, 0.025, m.slat, 0, top.tall - 0.003, side * (top.wide / 2 - 0.0125)), box(0.025, 0.014, top.wide, m.slat, side * (top.long / 2 - 0.0125), top.tall - 0.003, 0))
    for (const end of [-1, 1]) group.add(cylinder(0.022, 0.022, top.tall + 0.03, m.metal, end * (top.long / 2 + 0.012), (top.tall + 0.03) / 2, side * (top.wide / 2 + 0.012), 12))
  }
  return group
})
