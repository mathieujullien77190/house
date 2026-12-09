import { ipeDeck } from '@house/objects/deck'
import * as THREE from 'three'
import { gardenTableSet, wheelieBin } from '@house/objects/garden'
import { heatPumpUnit } from '@house/objects/house'
import { spread } from '@/components/House3D/place'
import { UNITS_PER_METER } from '@/components/Lights/constants'
import { BASE, CAGE_CAMERA, GARDEN_CAMERA, INNER_CAGE_CAMERA, MAST, OUTER_WALL, REST, ROOM, SAS } from '@/components/House3D/constants'
import type { GardenMaterials } from '@/components/House3D/materials'
import { box, cylinder, standard, woodTexture } from '@/components/House3D/primitives'
import { reolink } from '@/components/House3D/reolink'
import { DECK, GRASS, HEDGE, LOT, LOW, PANEL, PATH_STRIP, TERRACE } from './constants'
import { SITE } from './layout'
import { markPerch } from './perches'
import { gardenX, gardenZ, planOf } from './plan'

/** Les quatre poubelles à roulettes (`wheelieBin`), sur le pavage : une grise à couvercle marron, deux grises à couvercle jaune, une vert sombre. */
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
  colors.forEach(([color, lidColor], index) => {
    const z = binEnd - index * 0.62
    // La jaune voisine de la verte est 20 cm plus basse que les autres.
    const tall = index === 2 ? 0.7 : 0.9
    spread(group, wheelieBin({ tall, color, lidColor, body: color === 0x7f8388 ? grey : undefined, wheel: iron }), binX, 0, z)
    // Les oiseaux se posent sur le couvercle.
    markPerch(group, new THREE.Vector3(binX + 0.02, 0.16 + tall, z - 0.2), new THREE.Vector3(binX + 0.02, 0.16 + tall, z + 0.2))
  })
}

/** Sur la pelouse, la table de jardin blanche et ses quatre chaises (`gardenTableSet`). */
export const gardenTable = (group: THREE.Group, toward: THREE.Vector3): void => {
  const { house } = SITE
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
  const set = gardenTableSet()
  set.position.set(tableX, 0, tableZ)
  set.rotation.y = Math.atan2(-radialZ, radialX)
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
  // Le caisson, ses plots et sa grille (`heatPumpUnit`) : un appareil de la maison (il n'a pas de WiFi à lui : sa puissance et sa température du dehors arrivent
  // par le module WiFi d'une clim).
  const unit = heatPumpUnit({ iron })
  unit.position.set(pumpX, 0.5, pumpZ)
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
  // Elle va du mur de la maison (le nu du soubassement, par-dessus la bande de béton) jusqu'à la haie du fond.
  const deckFrom = SITE.house[1] - BASE.setback + 0.005
  const deckEnd = gardenX(HEDGE.north) - HEDGE.thickness / 2 - 0.005
  const deckNear = cageZ1 - 0.4
  const deckFar = deckNear - DECK.long
  const deckTop = DECK.top
  // Au pied de la haie du fond, une bande de béton de 30 cm la longe, de la terrasse en ipé jusqu'à la haie de l'ouest : elle dépasse l'herbe de 5 cm.
  const stripWest = gardenZ(HEDGE.west) + HEDGE.thickness / 2
  group.add(box(0.3, 0.1, deckFar - stripWest, m.concrete, deckEnd + 0.005 - 0.15, GRASS, (deckFar + stripWest) / 2))
  // Une autre bande de béton, de 50 cm de large, traverse l'herbe du bout ouest de la bande derrière la maison (au pied du cerisier) jusqu'à celle de la haie du fond (voir `grassLevel` : pas d'herbe dessus).
  const [pathFrom, pathTo] = [stepLine + TERRACE + BASE.setback + 0.12, deckEnd + 0.005 - 0.3]
  group.add(box(pathTo - pathFrom, 0.1, PATH_STRIP.wide, m.concrete, (pathFrom + pathTo) / 2, GRASS, SITE.house[2] - TERRACE + PATH_STRIP.from + PATH_STRIP.wide / 2))
  const pot = 0.5
  // La terrasse (`ipeDeck`). Le petit coin entre elle, le devant de la cage et le carrelage de la pompe à chaleur est couvert lui aussi, jusqu'au bout de la dalle
  // de béton de la pompe à chaleur ; il touche le grand bac de la cage (les planches de rive, 2,5 cm, s'arrêtent contre eux, les lattes avant elles). La marche descend
  // vers la bande de béton de derrière la maison, sur toute la largeur de la bande.
  const boards = ipeDeck({
    from: deckFrom,
    to: deckEnd,
    far: deckFar,
    near: deckNear,
    nookNear: SAS.east + OUTER_WALL - BASE.setback - 0.025,
    nookTo: SITE.cageX1 - 0.025,
    hole: { x: treeX, z: treeZ, half: pot },
    stepTo: SITE.stepLine + TERRACE + BASE.setback,
    top: deckTop,
    ground: -LOW,
  })
  wood.add(...boards.children)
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
 * Une poubelle grise renversée dans le petit coin de terre derrière la cage, au fond : la même que les poubelles à roulettes (`wheelieBin`), sans son
 * couvercle et un cinquième plus grosse, retournée (son ouverture contre la terre, ses deux roulettes en l'air).
 */
export const upturnedBin = (group: THREE.Group, m: GardenMaterials, at: THREE.Vector3): void => {
  const bin = wheelieBin({ wide: 0.68, tall: 1.08, deep: 0.6, upturned: true, wheel: m.iron })
  bin.position.copy(at)
  group.add(bin)
}
