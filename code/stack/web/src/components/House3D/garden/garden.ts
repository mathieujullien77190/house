import { named } from '@/components/House3D/legend'
import * as THREE from 'three'
import { UNITS_PER_METER } from '@/components/Lights/constants'
import { APPLE_BACK_CAMERA, APPLE_CAMERA, BASE, BATH_WINDOW, GATE_CAMERA, PATIO_DOOR, REST } from '@/components/House3D/constants'
import { box, cylinder, fused, seeded, standard } from '@/components/House3D/primitives'
import { reolink } from '@/components/House3D/reolink'
import { gardenMaterials } from '@/components/House3D/materials'
import { cageComfort, cageFrame, cagePanels, cageRoof, cageSensors, cageTools, cageWire, planters } from './aviary'
import { binWalls, hedges, northFence, pathAndGates } from './borders'
import { CAGE_HEIGHT, GRASS, HEDGE, LOT, PATCH_BUSH, PATH_STRIP, PAVING, TERRACE } from './constants'
import { bins, deck, gardenCamera, gardenTable, heatPump, powerLine, upturnedBin } from './equipment'
import { grassTufts, lawnFlowers, tuftsAround } from './grass'
import { groundTerrace, lawns, paving, raisedTerrace, retainingWalls } from './ground'
import { laurelBush, roundLaurel } from './laurel'
import { SITE } from './layout'
import { lounge } from './lounge'
import { buildPergola, PERGOLA, PERGOLA_FRONT } from './pergola'
import { gardenX, gardenZ } from './plan'
import { lightWell, potager, potagerCameraPlace } from './potager'
import { boxwood, bush, choisya, flowerPatch, paleTree, passionflower, rosemary, vineArch, wildConifer, wisteria } from './plants'
import { cherryTree, cherryTrunk, clippedTree, medlarTree, prunusTree } from './trees'

/** Autour de l'objectif de la caméra du potager, le cerisier du fond est taillé (m). */
const CAMERA_CLEARANCE = 0.9

/** La place du cerisier du fond (repère du jardin) : 40 cm plus loin de la maison, et 30 cm plus près de la cage à perruches que le bord de la terrasse. Le champ de la caméra du salon de jardin s'y arrête. */
export const backCherryPlace = (): THREE.Vector3 => new THREE.Vector3(SITE.house[1] + 2.4, GRASS, SITE.house[2] - TERRACE + 0.3)

/** Le cerisier, au coin de la maison côté chambre d’invité (le coin nord-ouest), dans la partie basse du jardin : son tronc est aligné sur le bord de la terrasse. */
const backCherry = (group: THREE.Group): void => {
  const { house } = SITE
  const place = backCherryPlace()
  // Il est taillé devant la caméra du potager : rien de lui à moins de 90 cm de son objectif (une branche lui bouchait la vue).
  const lens = potagerCameraPlace().sub(place)
  const cherry = named(cherryTree(7, false, (at) => at.distanceTo(lens) < CAMERA_CLEARANCE), 'Cerisier')
  cherry.name = 'tree'
  cherry.position.copy(place)
  group.add(cherry)
  // Sous lui, des fleurs fuchsia éparses, dans l'herbe seulement : ni sur la bande de béton derrière la maison, ni sur celle qui va à la haie, ni sur le paillis du potager.
  const onGrass = (x: number, z: number): boolean => {
    const [worldX, worldZ] = [place.x + x, place.z + z - (house[2] - TERRACE)]
    return worldX > house[1] + 1.7 && worldZ > 0.1 && (worldZ < PATH_STRIP.from - 0.1 || worldZ > PATH_STRIP.from + PATH_STRIP.wide + 0.1)
  }
  const patch = named(flowerPatch(127, 1.4, 0.6, 0xd6247f, onGrass, 40), 'Fleurs fuchsia')
  patch.position.copy(place)
  group.add(patch)
  // Le long du muret de la bande de béton, dans l'herbe : une rangée de buissons, de la bande qui va à la haie vers l'est, sur 4,50 m (trois buissons de hauteurs inégales).
  const rowFrom = house[2] - TERRACE + PATH_STRIP.from + PATH_STRIP.wide + 0.1
  for (const [index, tall] of [1, 1.3, 0.9].entries()) {
    const shrub = named(bush(181 + index, tall, 1.6), `Arbuste ${index + 1}`)
    shrub.position.set(house[1] + TERRACE + 0.45, GRASS, rowFrom + 0.75 + index * 1.5)
    group.add(shrub)
  }
}

/**
 * La souche, sur la pelouse entre la rangée d'arbustes (le long du muret de la bande de béton) et la haie du nord, 50 cm plus près de la maison que leur milieu, 1,50 m avant l'arche de vigne (vers le potager) :
 * un tronc coupé de 20 cm de diamètre, à 10 cm du sol, qui penche de 20° vers la cage à perruches ; son écorce et le bois clair du dessus, avec deux cernes. Autour, de l'herbe plus haute et plus serrée que sur la pelouse.
 */
const stump = (group: THREE.Group): void => {
  const x = (SITE.house[1] + TERRACE + 0.45 + 0.8 + gardenX(HEDGE.north) - HEDGE.thickness / 2 - 0.3) / 2 - 0.5
  const z = BATH_WINDOW.z - 2.3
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
  // Penchée vers le milieu de la cage : on la tourne autour de l'axe couché, perpendiculaire à cette direction.
  const toward = new THREE.Vector3((SITE.cageX1 + SITE.cageX2) / 2 - x, 0, (SITE.cageZ1 + SITE.cageZ2) / 2 - z).normalize()
  souche.quaternion.setFromAxisAngle(new THREE.Vector3(toward.z, 0, -toward.x), THREE.MathUtils.degToRad(20))
  souche.position.set(x, GRASS, z)
  group.add(named(souche, 'Souche'), tuftsAround(new THREE.Vector3(x, GRASS, z), 26, 0.12, 0.32, 1.8, 241))
}

/** La mangeoire des pinsons (projet CNC « mangeoire-pinson ») : un plateau carré de 28 cm à rebord de 3 cm, sa boîte de 5,6 cm dessous (le manche y entre) et son cadre de 9,6 cm. */
const FEEDER = { side: 0.28, rim: 0.03, wall: 0.006, box: 0.056, boxTall: 0.063, frame: 0.096 }

/**
 * Une bêche-fourche plantée dans la pelouse, la mangeoire des pinsons posée sur son manche : quatre dents et une douille noires, un manche en bois (le haut à 1,30 m).
 * `at` : son pied ; `facing` : la direction (horizontale) vers laquelle les dents s'alignent de face.
 */
const forkFeeder = (at: THREE.Vector3, facing: THREE.Vector3): THREE.Group => {
  const fork = new THREE.Group()
  const [metal, wood, feeder] = [standard(0x2a2c2f, 0.5, 0.5), standard(0xc9a77a, 0.85), standard(0xf2f2ee, 0.5)]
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
  // Le fond du plateau, marqué pour les oiseaux (`userData.feederTray` : le côté du plateau, la hauteur et l'épaisseur de son rebord, sa hauteur au-dessus du sol) : son pied repère aussi le sol où picorent les moineaux.
  const tray = new THREE.Object3D()
  tray.position.set(0, top + wall, 0)
  tray.userData.feederTray = { side, rim: rim - 2 * wall, wall, above: top + wall }
  fork.add(tray)
  fork.position.copy(at)
  fork.rotation.y = Math.atan2(facing.x, facing.z)
  return named(fork, 'Mangeoire')
}

/** Les arbres de devant : un second cerisier et un pommier près de la table blanche, le prunus près des poubelles et l’arbre taillé à côté. */
const frontTrees = (group: THREE.Group): THREE.Vector3 => {
  const { house, wicket, binSouth, binWest, binEast } = SITE
  // Près de la table blanche, entre elle et la maison, devant la chambre de Matou : un second cerisier, et à côté un pommier (plus trapu, avec ses pommes).
  const cherryTwo = named(cherryTree(19), 'Cerisier')
  cherryTwo.name = 'tree'
  // Rapproché de 30 cm du pommier, et éloigné de 20 cm de la maison (vers le sud) : 30 cm vers le sud, 28 cm vers l'est.
  cherryTwo.position.set(house[0] - TERRACE - 0.9, 0, REST.west - 0.32)
  const apple = named(cherryTree(31, true), 'Pommier')
  apple.name = 'tree'
  apple.scale.set(1.1, 0.85, 1.1)
  apple.position.set(house[0] - TERRACE - 2.1, 0, REST.west + 3.6)
  group.add(cherryTwo, apple)
  // Sous ces deux arbres poussent de grandes fleurs fuchsia, de 60 cm environ.
  for (const [index, tree] of [cherryTwo, apple].entries()) {
    // Elles ne poussent que dans l'herbe : pas sur les carreaux de la terrasse, ni dans la jardinière et ses murets.
    const onLawn = (x: number, z: number): boolean => tree.position.x + x < house[0] - PERGOLA_FRONT - 0.65 || tree.position.z + z < SITE.terraceWest - 0.1
    const patch = named(flowerPatch(121 + index, 1.3, 0.6, 0xd6247f, onLawn, 70), 'Fleurs fuchsia')
    patch.position.copy(tree.position)
    group.add(patch)
  }
  // Près du coin de la propriété, près du portillon (le coin sud-est ; 1 m à l'écart des spirées de l'est) : un petit néflier, aux branches qui montent.
  const medlar = named(medlarTree(53), 'Néflier')
  medlar.name = 'tree'
  medlar.position.set(gardenX(735), 0, gardenZ(668) - 1)
  group.add(medlar)
  // À droite du portillon, quand on va vers le portail le long de la haie : deux gros buissons, à 1,50 m de la haie. Le plus proche de la table blanche est
  // un conifère (3 m, sans branches qui dépassent) ; à côté, un laurier palme très grand (4 m).
  const inside = (planY: number): [number, number] => {
    const radius = HEDGE.radius - 1.5 * UNITS_PER_METER
    return [LOT.centerX - Math.sqrt(radius ** 2 - (planY - LOT.centerY) ** 2), planY]
  }
  const [coniferPlanX, coniferPlanY] = inside(620)
  // Même forme que le laurier, un peu plus petit (1,20 m de rayon, 4 m), d'un vert plus sombre : ses touffes commencent tout près du sol.
  const bigConifer = named(roundLaurel(151, 1.2, 4, [0x2f5a35, 0x37663a, 0x284d30], true), 'Laurier')
  bigConifer.name = 'tree'
  // Le laurier ne gêne pas le chemin : à 3 m à droite de lui (à l'ouest, quand on va vers le portillon) ; le conifère est reculé de 2 m aussi.
  // Le laurier palme est rond (couronne de 1,25 m de rayon, 4,80 m de haut, du sol) : à 1,40 m de l'axe de la haie, juste ce qu'il faut pour ne pas dépasser sur la rue.
  const [roughX, roughY] = [PAVING.pathWest - 3 * UNITS_PER_METER, 735]
  const pull = (HEDGE.radius - 1.4 * UNITS_PER_METER) / Math.hypot(roughX - LOT.centerX, roughY - LOT.centerY)
  const [palmPlanX, palmPlanY] = [LOT.centerX + (roughX - LOT.centerX) * pull, LOT.centerY + (roughY - LOT.centerY) * pull]
  const palmLaurel = named(roundLaurel(14, 1.25, 4.8), 'Laurier')
  palmLaurel.name = 'tree'
  palmLaurel.position.set(gardenX(palmPlanY), 0, gardenZ(palmPlanX))
  // Le conifère est rapproché de 1 m du laurier (en ligne droite vers lui).
  const gap = Math.hypot(palmPlanX - coniferPlanX, palmPlanY - coniferPlanY)
  const closer = Math.max(0, gap - UNITS_PER_METER) / gap
  bigConifer.position.set(gardenX(palmPlanY + (coniferPlanY - palmPlanY) * closer), 0, gardenZ(palmPlanX + (coniferPlanX - palmPlanX) * closer))
  group.add(bigConifer, palmLaurel)
  // Dans le petit bout de pelouse entre l'escalier, l'allée du garage et la terrasse : un gros buisson qui prend toute la place, comme le laurier de la cage (des branches dans tous les sens) mais à
  // feuilles claires, et feuillu dès le sol (ses troncs nus sont enterrés) ; sa branche la plus haute est raccourcie de 40 cm.
  const patchBush = named(laurelBush(157, [0x7fb552, 0x8fc25a, 0x6aa548], 6.1), 'Gros buisson 1')
  patchBush.name = 'tree'
  patchBush.scale.setScalar(0.5)
  patchBush.position.set(gardenX(PATCH_BUSH.planY), -0.75, gardenZ(PATCH_BUSH.planX))
  group.add(patchBush)
  const coniferAt = bigConifer.position
  // Près des poubelles, devant leur muret : un prunus au feuillage bordeaux, qui penche beaucoup du côté du portillon (décalé de 80 cm vers les spirées de l'est, pour l'éloigner du coin).
  const prunus = named(prunusTree(47), 'Prunus')
  prunus.name = 'tree'
  prunus.position.set(binSouth - 1.1, 0, binEast - 0.8)
  const toWicket = new THREE.Vector3(gardenX((wicket.y1 + wicket.y2) / 2) - prunus.position.x, 0, gardenZ((wicket.x1 + wicket.x2) / 2) - prunus.position.z).normalize()
  prunus.quaternion.setFromAxisAngle(new THREE.Vector3(toWicket.z, 0, -toWicket.x), 0.45)
  group.add(prunus)
  // Entre le prunus et le portillon, contre le muret du chemin : un gros romarin touffu.
  const rosemaryBush = named(rosemary(149), 'Romarin')
  rosemaryBush.name = 'tree'
  rosemaryBush.position.set((prunus.position.x + gardenX((wicket.y1 + wicket.y2) / 2)) / 2, 0, gardenZ(PAVING.pathEast) + 0.55)
  rosemaryBush.scale.setScalar(0.95)
  group.add(rosemaryBush)
  // Sur le tronc du pommier, à mi-hauteur : une caméra qui regarde vers le prunus, un peu à sa droite.
  const toPrunus = prunus.position.clone().sub(apple.position).setY(0).normalize()
  const aim = prunus.position.clone().add(new THREE.Vector3(-toPrunus.z, 0, toPrunus.x).multiplyScalar(1.2)).setY(1.2)
  const trunk = cherryTrunk(31).multiply(apple.scale).add(apple.position)
  const appleCamera = trunk.clone().addScaledVector(toPrunus, 0.15)
  group.add(reolink(appleCamera, aim, APPLE_CAMERA))
  // Devant cette caméra, à 3,50 m dans l'axe de sa vue puis 1,50 m plus loin de la maison (vers le sud) : la bêche-fourche plantée et la mangeoire des pinsons, dents face à la caméra.
  const view = aim.clone().sub(appleCamera).setY(0).normalize()
  const forkAt = appleCamera.clone().addScaledVector(view, 3.5).setY(0)
  forkAt.x -= 1.5
  group.add(forkFeeder(forkAt, forkAt.clone().sub(appleCamera).setY(0).normalize()))
  // De l'autre côté du tronc, une seconde caméra regarde à l'opposé.
  group.add(reolink(trunk.clone().addScaledVector(toPrunus, -0.15), trunk.clone().addScaledVector(toPrunus, -6).setY(1), APPLE_BACK_CAMERA))
  // À côté du prunus, dans l'angle que font le muret des poubelles et celui du chemin : un arbre haut et touffu qui a pris la forme
  // du coin (posé dans l'angle même : ses deux flancs longent les murets), avec des branches folles.
  const clipped = named(clippedTree(61), 'Arbre 1')
  clipped.name = 'tree'
  clipped.position.set(binSouth - 0.15 - 0.1, 0, binWest + 0.075 + 0.1)
  group.add(clipped)
  return coniferAt
}

/**
 * Les arbres et buissons (les « boules de feuilles ») tout près de la caméra du portail, posée sur la barrière, lui bouchent la vue : ils restent dans la scène, mais le dessin que fait la télé
 * de cette caméra les cache (`userData.hideFrom`, lu par `tv.ts`). Marqués, ils ne sont pas fondus avec le reste de la scène par `mergeStatic`.
 */
/** La distance (m) en deçà de laquelle un arbre est caché de la caméra du portail. */
const HIDE_RADIUS = 4
const hideFromGateCamera = (group: THREE.Group): void => {
  group.updateMatrixWorld(true)
  const eye = new THREE.Vector3()
  group.traverse((object) => {
    if (object.userData.camera === GATE_CAMERA) object.getWorldPosition(eye)
  })
  for (const child of group.children) {
    if (child.name === 'tree' && new THREE.Box3().setFromObject(child).distanceToPoint(eye) < HIDE_RADIUS) child.userData.hideFrom = [GATE_CAMERA]
  }
}

/**
 * La pergola, devant la maison : collée à la façade des baies, sur les carreaux surélevés, de la porte-fenêtre jusqu'aux marches. Elle
 * est tournée de façon que son rang de poteaux le plus près du bout des traverses soit contre le mur ; l'autre rang, devant, a ses pieds
 * sur le muret qui borde la terrasse.
 */
const pergolaOnTerrace = (group: THREE.Group): void => {
  const { house, raised, terraceEnd, terraceWest } = SITE
  const pergola = buildPergola()
  // Dans son repère, la profondeur croît vers la maison : le bout des traverses côté `deep` touche le mur.
  pergola.rotation.y = Math.PI / 2
  const pergolaFront = house[0] - PERGOLA.deep
  const pergolaZ = terraceEnd - PERGOLA.rafters.long / 2
  pergola.position.set(pergolaFront, raised, pergolaZ)
  // Une glycine y monte par un seul pied et en couvre la moitié.
  const vine = named(wisteria(83), 'Glycine')
  vine.name = 'tree'
  pergola.add(vine)
  // Un projet (bouton « Projets ») : cachée avec sa glycine.
  pergola.userData.project = true
  group.add(pergola)
  // Dans la jardinière, du passage de la porte-fenêtre au chemin du portillon : deux orangers du Mexique, encore petits, répartis
  // également sur sa longueur (au tiers et aux deux tiers).
  // Dans l'autre jardinière, en face de la chambre de Matou (du coin de la maison au passage de la porte-fenêtre) : trois buissons
  // d'1,20 m, pas très touffus ; le plus à gauche pour qui regarde la maison (le plus à l'ouest) est en fleurs jaunes.
  const westFrom = terraceWest + 0.15
  const westTo = PATIO_DOOR.z - PATIO_DOOR.width / 2 - 0.1
  // À eux trois, ils prennent toute la longueur de la jardinière : chacun en occupe un tiers.
  const third = (westTo - westFrom) / 3
  for (const index of [0, 1, 2]) {
    const shrub = named(bush(111 + index, 1.2, third + 0.1, index === 0 ? 0xf2cf2e : undefined), index === 0 ? 'Arbuste à fleurs jaunes' : `Arbuste ${index + 3}`)
    shrub.position.set(house[0] - PERGOLA_FRONT - 0.225, raised - 0.04, westFrom + third * (index + 0.5))
    group.add(shrub)
  }
  const bedFrom = PATIO_DOOR.z + PATIO_DOOR.width / 2 + 0.1
  const bedTo = gardenZ(PAVING.pathWest) - 0.075
  for (const [index, share] of [1 / 3, 2 / 3].entries()) {
    const shrub = named(choisya(91 + index), 'Oranger du Mexique')
    shrub.position.set(house[0] - PERGOLA_FRONT - 0.225, raised - 0.04, bedFrom + (bedTo - bedFrom) * share)
    group.add(shrub)
  }
  // Dans le coin de la jardinière, au bout côté chemin du portillon : un petit buis, aussi haut que les orangers.
  const buis = named(boxwood(97), 'Buis')
  buis.position.set(house[0] - PERGOLA_FRONT - 0.225, raised - 0.04, bedTo - 0.16)
  group.add(buis)
}

/** Le laurier, à côté de la cage, devant son grand côté grillagé (dans la partie basse du jardin), tout contre le long bac. */
const laurelByCage = (group: THREE.Group): void => {
  const { treeX, treeZ } = SITE
  const laurel = named(laurelBush(11), 'Laurier')
  laurel.name = 'tree'
  laurel.position.set(treeX, GRASS, treeZ)
  group.add(laurel)
}

/**
 * Le jardin, d'après le plan de la maison : la pelouse (un quart de cercle, l'arc côté rue, plus une bande au nord), la terrasse autour de la
 * maison et le perron, le pavage à l'est et le chemin du portillon, l'allée de béton du portail, la haie sur la limite (ouverte au portail,
 * au portillon et à droite de la cage), le portail et le portillon, la cage à perruches, les poubelles, la table, la pompe à chaleur, la
 * terrasse en ipé, les arbres et la pergola. Tout est ajouté à un seul groupe, dans cet ordre. `grass` : la part des bouquets d'herbe
 * semés (1 : tous).
 */
export const buildGarden = (grass = 1, leafyHedges = true): THREE.Group => {
  const group = new THREE.Group()
  // Le terrain est plus bas que le sol de la maison, qui est surélevée.
  group.position.y = -BASE.rise
  const m = gardenMaterials()
  lawns(group, m)
  grassTufts(group, grass)
  lawnFlowers(group)
  retainingWalls(group, m)
  groundTerrace(group, m)
  paving(group, m)
  hedges(group, m, leafyHedges)
  pathAndGates(group, m)
  cageFrame(group, m)
  cageWire(group, m)
  cageRoof(group)
  bins(group, m)
  binWalls(group, m)
  raisedTerrace(group, m)
  cagePanels(group, m)
  cageTools(group, m)
  cageComfort(group)
  cageSensors(group, m)
  planters(group, m)
  passionflower(group)
  vineArch(group, m.post)
  // Derrière la cage, jusqu'à la haie du nord et à la limite de l'est : pas d'herbe, de la terre.
  const [soilNorth, soilEast] = [gardenX(HEDGE.north), gardenZ(LOT.east)]
  group.add(box(soilNorth - SITE.cageX2, 0.02, soilEast - SITE.cageZ1, m.soil, (soilNorth + SITE.cageX2) / 2, GRASS, (soilEast + SITE.cageZ1) / 2))
  upturnedBin(group, m, new THREE.Vector3(gardenX(HEDGE.north) - HEDGE.thickness / 2 - 0.38, GRASS, SITE.cageZ2 - 0.35))
  // Derrière la cage, son tronc dans la haie du nord, au droit du milieu du toit : un conifère jamais taillé, qui suit la haie, dépasse la cage et tend des branches par-dessus.
  const [coniferZ, paleZ] = [(SITE.cageZ1 + SITE.cageZ2) / 2, SITE.cageZ1 - 0.9]
  const conifer = named(wildConifer(137, 4.3, CAGE_HEIGHT - GRASS, coniferZ - paleZ), 'Conifère')
  conifer.name = 'tree'
  conifer.position.set(gardenX(HEDGE.north), GRASS, coniferZ)
  group.add(conifer)
  // À côté de lui, du côté du salon de jardin, dans la haie aussi : un arbre aussi haut, à feuilles claires ; les branches du conifère vont jusqu'à lui et s'y mêlent.
  const pale = named(paleTree(139, 4.3), 'Arbre à feuilles claires 1')
  pale.name = 'tree'
  pale.position.set(gardenX(HEDGE.north), GRASS, paleZ)
  group.add(pale)
  heatPump(group, m)
  powerLine(group)
  gardenCamera(group)
  backCherry(group)
  stump(group)
  northFence(group)
  potager(group)
  lightWell(group)
  // Des projets (`userData.project`, bouton « Projets ») : la terrasse en ipé et le salon de jardin sous sa moustiquaire.
  const projects = new THREE.Group()
  projects.userData.project = true
  deck(group, m, projects)
  lounge(projects)
  group.add(projects)
  gardenTable(group, frontTrees(group))
  pergolaOnTerrace(group)
  laurelByCage(group)
  hideFromGateCamera(group)
  return group
}
