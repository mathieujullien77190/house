import * as THREE from 'three'
import { UNITS_PER_METER } from '@/components/Lights/constants'
import { BASE, CAGE_CAMERA, GARDEN_CAMERA, INNER_CAGE_CAMERA, MAST, OUTER_WALL, REST, ROOM, SAS } from '@/components/House3D/constants'
import type { GardenMaterials } from '@/components/House3D/materials'
import { box, cylinder, standard, woodTexture } from '@/components/House3D/primitives'
import { reolink } from '@/components/House3D/reolink'
import { DECK, GRASS, HEDGE, LOT, LOW, PANEL, PATH_STRIP, TERRACE } from './constants'
import { SITE } from './layout'
import { markPerch } from './perches'
import { gardenX, gardenZ, planOf } from './plan'

/** Les quatre poubelles à roulettes, sur le pavage : une grise à couvercle marron, deux grises à couvercle jaune, une vert sombre. */
export const bins = (group: THREE.Group, m: GardenMaterials): void => {
  const { iron } = m
  const { binX, binEnd } = SITE
  const grey = standard(0x7f8388, 0.7)
  const colors: [number, number][] = [
    [0x7f8388, 0x7a5540],
    [0x7f8388, 0xe6cf3a],
    [0x7f8388, 0xe6cf3a],
    [0x2c3a33, 0x2c3a33],
  ]
  // En rang d'ouest en est, le dos au bord sud du pavage, poussées contre la haie de l'est.
  colors.forEach(([body, lid], index) => {
    const z = binEnd - index * 0.62
    // La jaune voisine de la verte est 20 cm plus basse que les autres.
    const tall = index === 2 ? 0.7 : 0.9
    group.add(box(0.56, tall, 0.5, body === 0x7f8388 ? grey : standard(body, 0.7), binX, 0.1 + tall / 2, z), box(0.62, 0.06, 0.54, standard(lid, 0.6), binX + 0.02, 0.13 + tall, z))
    // Les oiseaux se posent sur le couvercle.
    markPerch(group, new THREE.Vector3(binX + 0.02, 0.16 + tall, z - 0.2), new THREE.Vector3(binX + 0.02, 0.16 + tall, z + 0.2))
    for (const side of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 14), iron)
      wheel.rotation.x = Math.PI / 2
      wheel.position.set(binX - 0.22, 0.09, z + side * 0.23)
      group.add(wheel)
    }
  })
}

/** Sur la pelouse, la table de jardin blanche et ses quatre chaises. */
export const gardenTable = (group: THREE.Group, toward: THREE.Vector3): void => {
  const { house } = SITE
  const plastic = standard(0xf2f2ee, 0.6)
  // Décalée d'1,50 m vers le prunus (vers l'est, un rien vers la maison).
  // Puis d'un mètre vers le cerisier (vers le nord et l'ouest : 65 cm et 76 cm).
  const baseX = house[0] - TERRACE - 4 + 0.35 + 0.65
  const baseZ = REST.west + 1.5 + 1.45 - 0.76
  // Puis rapprochée de la haie de l'arc d'un mètre (en s'éloignant du centre du terrain).
  const [basePlanX, basePlanY] = planOf(baseX, baseZ)
  const away = Math.hypot(basePlanX - LOT.centerX, basePlanY - LOT.centerY)
  const reach = (away + UNITS_PER_METER) / away
  const hedgeX = gardenX(LOT.centerY + (basePlanY - LOT.centerY) * reach)
  const hedgeZ = gardenZ(LOT.centerX + (basePlanX - LOT.centerX) * reach)
  // Puis un peu (70 cm) vers le conifère vert foncé (`toward`).
  const gap = Math.hypot(toward.x - hedgeX, toward.z - hedgeZ)
  const tableX = hedgeX + ((toward.x - hedgeX) / gap) * 0.7
  const tableZ = hedgeZ + ((toward.z - hedgeZ) / gap) * 0.7
  // Alignée sur la haie : son grand axe suit la haie (la perpendiculaire du rayon du terrain), ce qui la tourne d'environ 45°.
  const radialX = -(basePlanY - LOT.centerY) / UNITS_PER_METER
  const radialZ = (basePlanX - LOT.centerX) / UNITS_PER_METER
  const set = new THREE.Group()
  set.position.set(tableX, 0, tableZ)
  set.rotation.y = Math.atan2(-radialZ, radialX)
  const top = cylinder(0.55, 0.55, 0.04, plastic, 0, 0.72, 0, 28)
  top.scale.z = 1.5
  set.add(top)
  // Les oiseaux se posent sur le plateau (dans sa longueur, et en travers).
  markPerch(set, new THREE.Vector3(0, 0.74, -0.65), new THREE.Vector3(0, 0.74, 0.65), 0, false, 'table')
  markPerch(set, new THREE.Vector3(-0.42, 0.74, 0.25), new THREE.Vector3(0.42, 0.74, 0.25), 0, false, 'table')
  for (const [dx, dz] of [
    [-0.3, -0.5],
    [0.3, -0.5],
    [-0.3, 0.5],
    [0.3, 0.5],
  ])
    set.add(box(0.04, 0.7, 0.04, plastic, dx, 0.35, dz))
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
  group.add(set)
}

/**
 * Le groupe extérieur de la pompe à chaleur : un caisson blanc sur deux plots noirs, sa grille ronde en façade, posé sur une dalle de
 * béton dans l'angle que font le sas et le mur de l'escalier.
 */
export const heatPump = (group: THREE.Group, m: GardenMaterials): void => {
  const { concrete, iron } = m
  const { house } = SITE
  const pumpX = SAS.north + OUTER_WALL + 1.25
  const pumpZ = ROOM.zMax + OUTER_WALL + 0.3
  // La dalle court le long de la façade, du mur du sas jusqu'au bout de la maison.
  const slabFrom = SAS.north + OUTER_WALL - 0.05
  // Elle ne dépasse pas de la maison : elle s'arrête au nu des murets de soubassement (en retrait des murs), au nord comme à l'est.
  const slabNorth = house[1] - BASE.setback
  const slabWest = house[3] - BASE.setback - 0.03
  const slabEast = SAS.east + OUTER_WALL - BASE.setback
  group.add(box(slabNorth - slabFrom, 0.14, slabEast - slabWest, concrete, (slabNorth + slabFrom) / 2, 0.05, (slabEast + slabWest) / 2))
  // Le caisson, ses plots et sa grille : un appareil de la maison. `userData.solid` : blanc plein en vue Matrix ; `userData.heatPump` : la box y tire un trait
  // (il n'a pas de WiFi à lui : sa puissance et sa température du dehors arrivent par le module WiFi d'une clim) ; `userData.temperatureId` : l'étiquette du dehors.
  const unit = new THREE.Group()
  unit.position.set(pumpX, 0.5, pumpZ)
  unit.userData.solid = true
  unit.userData.heatPump = true
  unit.userData.temperatureId = 'outside'
  unit.add(box(0.85, 0.6, 0.33, standard(0xf2f2ee, 0.5), 0, 0, 0))
  for (const side of [-1, 1]) unit.add(box(0.1, 0.08, 0.4, iron, side * 0.28, -0.34, 0))
  const grille = cylinder(0.24, 0.24, 0.012, standard(0x9da1a6, 0.5, 0.4), -0.1, 0, 0.17, 28)
  grille.rotation.x = Math.PI / 2
  unit.add(grille)
  group.add(unit)
}

/**
 * Devant le long bac, une terrasse en ipé (un brun moyen, uni), surélevée : des rangées de 4 m (`DECK.long`) de lattes de 3 m aux joints décalés d'un tiers, en travers du sens des bacs, à 1 cm
 * l'une de l'autre, et une planche de rive qui en fait le tour. Elle contourne le pied du laurier : un
 * carré y est laissé ouvert, bordé de bois plus haut que les lattes, comme un bac où l'arbre serait planté.
 * `wood` : où poser le bois (le groupe des projets, qu'on peut cacher) ; la bande de béton et le chemin restent dans `group`.
 */
export const deck = (group: THREE.Group, m: GardenMaterials, wood: THREE.Object3D = group): void => {
  const { post, soil } = m
  const { stepLine, cageZ1, treeX, treeZ } = SITE
  const slat = { long: DECK.long, wide: 0.14, gap: 0.01, thick: DECK.thick }
  // L'ipé est assez uni : un brun moyen, sans veinage.
  const ipeWood = standard(0x9a714f, 0.7)
  // Elle va du mur de la maison (le nu du soubassement, par-dessus la bande de béton) jusqu'à la haie du fond.
  const deckFrom = SITE.house[1] - BASE.setback + 0.005
  const deckEnd = gardenX(HEDGE.north) - HEDGE.thickness / 2 - 0.005
  const deckNear = cageZ1 - 0.4
  const deckFar = deckNear - slat.long
  const deckTop = DECK.top
  // Au pied de la haie du fond, une bande de béton de 30 cm la longe, de la terrasse en ipé jusqu'à la haie de l'ouest : elle dépasse l'herbe de 5 cm.
  const stripWest = gardenZ(HEDGE.west) + HEDGE.thickness / 2
  group.add(box(0.3, 0.1, deckFar - stripWest, m.concrete, deckEnd + 0.005 - 0.15, GRASS, (deckFar + stripWest) / 2))
  // Une autre bande de béton, de 50 cm de large, traverse l'herbe du bout ouest de la bande derrière la maison (au pied du cerisier) jusqu'à celle de la haie du fond (voir `grassLevel` : pas d'herbe dessus).
  const [pathFrom, pathTo] = [stepLine + TERRACE + BASE.setback + 0.12, deckEnd + 0.005 - 0.3]
  group.add(box(pathTo - pathFrom, 0.1, PATH_STRIP.wide, m.concrete, (pathFrom + pathTo) / 2, GRASS, SITE.house[2] - TERRACE + PATH_STRIP.from + PATH_STRIP.wide / 2))
  const pot = 0.5
  const count = Math.round((deckEnd - deckFrom + slat.gap) / (slat.wide + slat.gap))
  // Les lattes sont ajustées pour que la dernière touche la haie.
  slat.wide = (deckEnd - deckFrom + slat.gap) / count - slat.gap
  const deckTo = deckFrom + count * (slat.wide + slat.gap) - slat.gap
  // Le petit coin entre la terrasse, le devant de la cage et le carrelage de la pompe à chaleur est couvert lui aussi : les rangées qui passent devant la cage (jusqu'au grand bac)
  // continuent tout droit, au-delà du bord de la terrasse, jusqu'au bout de la dalle de béton de la pompe à chaleur (par-dessus le début du carrelage).
  // (La planche de rive, 2,5 cm d'épaisseur, s'arrête pile au bout de la dalle : les lattes s'arrêtent avant elle.)
  const nookNear = SAS.east + OUTER_WALL - BASE.setback - 0.025
  // Le coin touche le grand bac de la cage, et la terrasse touche le devant des bacs sans les chevaucher : les planches de rive (2,5 cm) s'arrêtent contre eux, les lattes avant elles.
  const nookTo = SITE.cageX1 - 0.025
  const edgeNear = deckNear - 0.025
  const nookRows = Math.floor((nookTo - deckFrom + slat.gap) / (slat.wide + slat.gap))
  // Chaque rangée : d'un bout à l'autre, ou en deux morceaux de part et d'autre du carré de l'arbre. Elle est faite de lattes de 3 m bout à bout, dont les joints
  // se décalent d'un tiers de latte d'une rangée à la suivante (0, 1 m, 2 m, puis de nouveau 0) ; 4 mm de jour à chaque joint.
  const board = 3
  const pieces: [number, number, number][] = []
  const lay = (x: number, row: number, from: number, to: number): void => {
    const shift = (row % 3) * (board / 3)
    const joints: number[] = []
    // (Un joint à moins de 4 mm du début de la rangée est sauté : pas de bout de latte plus court que le jour.)
    for (let joint = deckNear - shift + board; joint > to; joint -= board) if (joint < from - 0.004) joints.push(joint)
    let start = from
    for (const joint of joints) {
      pieces.push([x, start, joint + 0.002])
      start = joint - 0.002
    }
    pieces.push([x, start, to])
  }
  for (let index = 0; index < count; index += 1) {
    const x = deckFrom + slat.wide / 2 + index * (slat.wide + slat.gap)
    const near = index < nookRows ? nookNear : edgeNear
    if (Math.abs(x - treeX) < pot + slat.wide / 2) {
      lay(x, index, near, treeZ + pot)
      lay(x, index, treeZ - pot, deckFar)
    } else lay(x, index, near, deckFar)
  }
  const ipe = new THREE.InstancedMesh(new THREE.BoxGeometry(slat.wide, slat.thick, 1), ipeWood, pieces.length)
  const placed = new THREE.Object3D()
  pieces.forEach(([x, from, to], index) => {
    placed.position.set(x, deckTop - slat.thick / 2, (from + to) / 2)
    placed.scale.set(1, 1, from - to)
    placed.updateMatrix()
    ipe.setMatrixAt(index, placed.matrix)
  })
  wood.add(ipe)
  // La planche de rive, du sol au dessus des lattes, tout autour (elle descend jusqu'au béton bas de derrière la maison) : elle suit aussi le coin de devant la cage.
  const rimTall = deckTop + LOW
  const rimY = deckTop - rimTall / 2
  const rim = (fromX: number, toX: number, fromZ: number, toZ: number): void => {
    wood.add(
      fromX === toX
        ? box(0.025, rimTall, Math.abs(toZ - fromZ), ipeWood, fromX, rimY, (fromZ + toZ) / 2)
        : box(Math.abs(toX - fromX), rimTall, 0.025, ipeWood, (fromX + toX) / 2, rimY, fromZ),
    )
  }
  rim(deckFrom - 0.025, deckTo + 0.025, deckFar - 0.0125, deckFar - 0.0125)
  rim(nookTo, deckTo + 0.025, edgeNear + 0.0125, edgeNear + 0.0125)
  rim(deckFrom - 0.025, nookTo + 0.025, nookNear + 0.0125, nookNear + 0.0125)
  rim(deckFrom - 0.0125, deckFrom - 0.0125, deckFar, nookNear)
  rim(deckTo + 0.0125, deckTo + 0.0125, deckFar, edgeNear)
  rim(nookTo + 0.0125, nookTo + 0.0125, edgeNear, nookNear)
  // Sur le dessus, une planche de 14 cm fait tout le tour de la terrasse (coin compris), coupée en onglet aux angles (en diagonale) ; 3 mm plus haute que les lattes, dont elle cache les bouts.
  const outline: [number, number][] = [
    [deckFrom, deckFar],
    [deckTo, deckFar],
    [deckTo, edgeNear],
    [nookTo, edgeNear],
    [nookTo, nookNear],
    [deckFrom, nookNear],
  ]
  const frameWide = 0.14
  // Le bord intérieur : chaque côté décalé de la largeur de la planche vers l'intérieur, et chaque angle là où deux côtés décalés se croisent (la coupe d'onglet).
  const inward = (index: number): [number, number, number, number] => {
    const [[x1, z1], [x2, z2]] = [outline[index], outline[(index + 1) % outline.length]]
    const long = Math.hypot(x2 - x1, z2 - z1)
    const [dx, dz] = [(x2 - x1) / long, (z2 - z1) / long]
    // Le contour tourne dans le sens direct (x puis z croissants) : l'intérieur est à gauche de chaque côté.
    const [nx, nz] = [-dz, dx]
    return [x1 + nx * frameWide, z1 + nz * frameWide, dx, dz]
  }
  const inner = outline.map((_, index) => {
    const [ax, az, adx, adz] = inward((index + outline.length - 1) % outline.length)
    const [bx, bz, bdx, bdz] = inward(index)
    const t = ((bx - ax) * bdz - (bz - az) * bdx) / (adx * bdz - adz * bdx)
    return [ax + adx * t, az + adz * t] as [number, number]
  })
  outline.forEach((corner, index) => {
    const next = (index + 1) % outline.length
    const shape = new THREE.Shape([corner, outline[next], inner[next], inner[index]].map(([x, z]) => new THREE.Vector2(x, z)))
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: slat.thick + 0.003, bevelEnabled: false })
    // Le plan de la forme (x, z) est couché à plat : son épaisseur descend du dessus.
    geometry.rotateX(Math.PI / 2)
    geometry.translate(0, deckTop + 0.003, 0)
    wood.add(new THREE.Mesh(geometry, ipeWood))
  })
  // Une marche de bois descend de la terrasse vers la bande de béton de derrière la maison (vers la fenêtre de la cave), sur toute la largeur de la bande :
  // 30 cm de giron, son dessus à mi-hauteur entre le béton et la terrasse, trois lattes posées dans le même sens que le bord.
  const step = { from: deckFrom, to: SITE.stepLine + TERRACE + BASE.setback, tread: 0.3, top: (deckTop - LOW) / 2 }
  const stepZ = deckFar - 0.025 - step.tread / 2
  wood.add(box(step.to - step.from, step.top + LOW - slat.thick, step.tread, ipeWood, (step.from + step.to) / 2, (step.top - slat.thick - LOW) / 2, stepZ))
  const stepBoard = (step.tread - 2 * slat.gap) / 3
  for (let board = 0; board < 3; board += 1)
    wood.add(
      box(
        step.to - step.from,
        slat.thick,
        stepBoard,
        ipeWood,
        (step.from + step.to) / 2,
        step.top - slat.thick / 2,
        deckFar - 0.025 - stepBoard / 2 - board * (stepBoard + slat.gap),
      ),
    )
  // Le bac de l'arbre : quatre planches de douglas (le bois clair de la cage) autour du carré, aussi hautes que le long bac des fougères de la cage (`GRASS + 0.225`), et de la terre dedans, au même niveau que la sienne.
  const potTop = GRASS + 0.225
  const potTall = potTop + LOW
  const potY = potTop - potTall / 2
  for (const side of [-1, 1])
    wood.add(box(pot * 2 + 0.06, potTall, 0.03, post, treeX, potY, treeZ + side * (pot + 0.015)), box(0.03, potTall, pot * 2, post, treeX + side * (pot + 0.015), potY, treeZ))
  wood.add(box(pot * 2, 0.02, pot * 2, soil, treeX, GRASS + 0.205 - 0.01, treeZ))
}

/**
 * La ligne électrique : un poteau de bois dans la rue (au-delà de l'arc de la haie, vers le portillon), et le câble qui en part, pend un
 * peu, et arrive au sommet du poteau d'acier du sas.
 */
export const powerLine = (group: THREE.Group): void => {
  // Sur le trottoir (à 50 cm de son bord intérieur, au niveau du portillon : 51 cm sous le terrain) : un point de l'arc, à la même direction qu'avant.
  const direction = Math.atan2(880 - LOT.centerY, 600 - LOT.centerX)
  const radius = HEDGE.radius + 8 + 0.4 + 0.5 * UNITS_PER_METER
  const pole = { x: gardenX(LOT.centerY + Math.sin(direction) * radius), z: gardenZ(LOT.centerX + Math.cos(direction) * radius), tall: 7.5, base: -0.008 - 0.51 }
  const wood = standard(woodTexture(0x6b4f3a, 173), 0.95)
  group.add(cylinder(0.09, 0.13, pole.tall, wood, pole.x, pole.base + pole.tall / 2, pole.z, 10), box(0.08, 0.08, 1, wood, pole.x, pole.base + pole.tall - 0.35, pole.z))
  const from = new THREE.Vector3(pole.x, pole.base + pole.tall - 0.3, pole.z)
  // Le sommet du poteau d'acier, dans le repère du jardin (plus bas que le sol de la maison).
  const to = new THREE.Vector3(MAST.x, MAST.from + MAST.tall + BASE.rise, MAST.z)
  const sag = 0.9
  const points = Array.from({ length: 17 }, (_, index) => {
    const share = index / 16
    return from
      .clone()
      .lerp(to, share)
      .setY(from.y + (to.y - from.y) * share - sag * 4 * share * (1 - share))
  })
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 32, 0.012, 5), standard(0x1c1d20, 0.8)))
  // Les oiseaux se posent sur le câble, d'un bout à l'autre.
  points.slice(1).forEach((point, index) => markPerch(group, points[index], point, 0.012, true))
}

/**
 * Les caméras de la cage, à son coin du fond du côté du grand arbre (le bout nord du grand côté grillagé), dehors, à 1 m du sol, une
 * Reolink regarde le jardin (la terrasse en ipé, la pelouse) ; juste derrière elle, dans la cage (à 50 cm du sol), une autre regarde vers les poubelles, à
 * travers la cage.
 */
export const gardenCamera = (group: THREE.Group): void => {
  const { cageX2, cageZ1, treeX, binX, binEnd } = SITE
  group.add(reolink(new THREE.Vector3(cageX2 - 0.08, GRASS + 1, cageZ1 - 0.06), new THREE.Vector3(treeX - 1, GRASS + 0.4, cageZ1 - 5), GARDEN_CAMERA))
  group.add(reolink(new THREE.Vector3(cageX2 - 0.2, 0.5, cageZ1 + 0.14 + PANEL), new THREE.Vector3(binX, 0.6, binEnd - 1), CAGE_CAMERA))
  // Dans la cage, sur le pan de bois plein à côté de la porte intérieure, à 70 cm du sol : elle regarde droit devant elle, vers le fond de la cage.
  group.add(reolink(new THREE.Vector3(SITE.backX + 0.08, 0.7, SITE.cageZ2 - PANEL / 2), new THREE.Vector3(cageX2, 0.7, SITE.cageZ2 - PANEL / 2), INNER_CAGE_CAMERA))
}

/**
 * Une poubelle grise renversée dans le petit coin de terre derrière la cage, au fond : la même que les poubelles à roulettes, sans son
 * couvercle et un cinquième plus grosse, retournée (son ouverture contre la terre, ses deux roulettes en l'air).
 */
export const upturnedBin = (group: THREE.Group, m: GardenMaterials, at: THREE.Vector3): void => {
  const bin = new THREE.Group()
  const [wide, tall, deep] = [0.68, 1.08, 0.6]
  bin.add(box(wide, tall, deep, standard(0x7f8388, 0.7), 0, tall / 2, 0))
  for (const side of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.045, 14), m.iron)
    wheel.rotation.x = Math.PI / 2
    wheel.position.set(wide / 2 - 0.05, tall - 0.1, side * (deep / 2 - 0.05))
    bin.add(wheel)
  }
  bin.position.copy(at)
  group.add(bin)
}
