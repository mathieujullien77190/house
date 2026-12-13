import * as THREE from 'three'
import { UNITS_PER_METER } from '@/components/Lights/constants'
import { contactSensorAt } from '@/components/House3D/contactSensor'
import { ROOM } from '@/components/House3D/constants'
import type { GardenMaterials } from '@/components/House3D/materials'
import { faceted } from '@/components/House3D/materials'
import { box, noShadow, seeded, standard } from '@/components/House3D/primitives'
import { hexWireTexture } from '@/components/House3D/textures'
import { tuftsOf } from '@house/objects/branches'
import { GATE_DROP, GATE_HEIGHT, HEDGE, LOT, LOW, PATH_DROP, PATH_STEPS, PAVING, PLAN, TERRACE } from './constants'
import type { PlanPoint } from './constants'
import { SITE } from './layout'
import { PERGOLA_FRONT } from '@house/objects/pergola'
import { along, arc, gardenX, gardenZ, tiledOn } from './plan'
import { spireaHedge } from './plants'

/** Un point de l'arc de la haie, avancé de `meters` le long de l'arc (vers le portillon et l'est ; négatif : en arrière). */
const along_ = ([x, y]: PlanPoint, meters: number): PlanPoint => {
  const turn = (-meters * UNITS_PER_METER) / HEDGE.radius
  const [dx, dy] = [x - LOT.centerX, y - LOT.centerY]
  return [LOT.centerX + dx * Math.cos(turn) - dy * Math.sin(turn), LOT.centerY + dx * Math.sin(turn) + dy * Math.cos(turn)]
}

/** Le grillage de la haie du nord : sa hauteur au-dessus du terrain, la largeur d'une maille (entre deux côtés parallèles), l'écart de ses poteaux (m). */
const FENCE = { tall: 1.2, mesh: 0.15, post: 2.5, side: 0.06 }

/**
 * Le grillage à poule blanc de la haie du nord, collé à sa face côté jardin, sur toute sa longueur : 1,20 m de mailles hexagonales (son pied descend
 * jusque sous la partie basse du terrain), tenu par des poteaux carrés blancs de 6 cm côté jardin.
 */
export const northFence = (group: THREE.Group): void => {
  const x = gardenX(HEDGE.north) - HEDGE.thickness / 2 - 0.003
  const [from, to] = [gardenZ(HEDGE.west), gardenZ(HEDGE.east)]
  const [long, bottom] = [to - from, -LOW]
  const tall = FENCE.tall - bottom
  const map = hexWireTexture()
  // Une image : quatre mailles de large, et deux périodes de deux rangées de haut (une rangée avance d'1,5 fois le rayon : 3 rayons par période).
  map.repeat.set(long / (FENCE.mesh * 4), tall / ((FENCE.mesh / Math.sqrt(3)) * 6))
  const wire = noShadow(new THREE.Mesh(new THREE.PlaneGeometry(long, tall), new THREE.MeshStandardMaterial({ map, transparent: true, side: THREE.DoubleSide, roughness: 0.6, depthWrite: false })))
  wire.rotation.y = Math.PI / 2
  wire.position.set(x, bottom + tall / 2, (from + to) / 2)
  group.add(wire)
  const white = standard(0xf2f2ee, 0.5)
  const posts = Math.ceil(long / FENCE.post)
  for (let index = 0; index <= posts; index += 1) group.add(box(FENCE.side, tall, FENCE.side, white, x - FENCE.side / 2 - 0.002, bottom + tall / 2, from + (index * long) / posts))
}

/** La hauteur du bloc vert des spirées côté rue (m) : 30 cm sous celle d'ailleurs (2,10 m). */
const STREET_BLOCK = 1.8
/** La hauteur des rameaux de ces spirées (m) : réduite dans le même rapport que le bloc (2,60 m ailleurs), pour que leurs bouquets de feuilles ne le dépassent pas plus qu'ailleurs. */
const STREET_CANES = (2.6 * STREET_BLOCK) / 2.1

/** La haie : l’arc en cinq morceaux (spirées, lierre ; il s’ouvre au portail et au portillon), le bord ouest et nord de la bande du haut, le bord est sous la cage. */
export const hedges = (group: THREE.Group, m: GardenMaterials, leafy = true): void => {
  const { hedge } = m
  const { cageSouth, gate, wicket } = SITE
  const cornerNorthWest: PlanPoint = [HEDGE.west, LOT.centerY]
  // Du portail du garage jusqu'à la hauteur du cerisier (devant la chambre de Matou), ce qui ressemblait à des spirées est du lierre.
  const cherryY = PLAN.height + (ROOM.xMin - (SITE.house[0] - TERRACE - 0.6)) * UNITS_PER_METER
  // La haie s'arrête avant les poteaux de béton (20 cm avant leur centre : leur demi-largeur et un peu de jour).
  const stop = 0.2
  // Au portillon, les poteaux sont plus écartés (15 cm de chaque côté) et la haie s'arrête 15 cm plus loin.
  const wicketStop = stop + 0.15
  // Au portail du garage, la haie touche les poteaux de béton (elle s'arrête à leur face : 15 cm de leur centre).
  const gateStop = 0.15
  const toGarage = arc(HEDGE.radius, along_([gate.x2, gate.y2], gateStop), along_([wicket.x2, wicket.y2], -wicketStop))
  const cut = Math.max(1, toGarage.findIndex(([, y]) => y >= cherryY))
  const lines: { points: PlanPoint[]; seed: number; ivy?: boolean; low?: boolean; spread?: number; blocks?: PlanPoint[]; flush?: { start?: boolean; end?: boolean } }[] = [
    // De l'autre côté du portail, sur 3 m, c'est aussi du lierre. Les bouquets des deux haies se mêlent sur 75 cm de chaque côté de la limite, mais pas leurs blocs verts :
    // ils s'arrêtent et reprennent exactement à la limite.
    { points: arc(HEDGE.radius, cornerNorthWest, along_([gate.x1, gate.y1], -3 + 0.75)), blocks: arc(HEDGE.radius, cornerNorthWest, along_([gate.x1, gate.y1], -3)), seed: 71, low: true, flush: { end: true } },
    { points: arc(HEDGE.radius, along_([gate.x1, gate.y1], -3 - 0.75), along_([gate.x1, gate.y1], -gateStop)), blocks: arc(HEDGE.radius, along_([gate.x1, gate.y1], -3), along_([gate.x1, gate.y1], -gateStop)), seed: 82, ivy: true, low: true, flush: { start: true } },
    // Même chose de part et d'autre du cerisier (un segment de 1,50 m chacun) : le lierre se mêle aux spirées par ses bouquets, ses blocs s'arrêtent là où ceux des spirées reprennent.
    { points: toGarage.slice(0, cut + 2), blocks: toGarage.slice(0, cut + 1), seed: 81, ivy: true, flush: { end: true } },
    { points: toGarage.slice(Math.max(0, cut - 1)), blocks: toGarage.slice(cut), seed: 72, flush: { start: true } },
    { points: arc(HEDGE.radius, along_([wicket.x1, wicket.y1], wicketStop), [LOT.east, LOT.centerY + HEDGE.radius]), seed: 73, spread: 1.9 },
  ]
  // L'arc est une haie de spirées, haute et libre, qui retombe sur le jardin (sauf le lierre) ; le bord ouest du terrain descend jusqu'au sol de la partie basse.
  // Dans le coin du prunus et du romarin (après le portillon), les rameaux retombent bien plus loin sur le terrain (près de deux fois).
  // Côté rue (l'arc et le bord ouest), le bloc vert, ses bouquets et les rameaux sont plus bas que d'habitude (`STREET_BLOCK`, `STREET_CANES`).
  for (const { points, seed, ivy, low, spread, blocks, flush } of lines) group.add(spireaHedge(points, STREET_CANES, low ? LOW : 0, seed, leafy, ivy, spread, spread !== undefined, blocks, flush, STREET_BLOCK))
  // La bande du nord reste une haie taillée, unie.
  for (const piece of along([[HEDGE.west, HEDGE.north], [HEDGE.east, HEDGE.north]], hedge, HEDGE.height + LOW, HEDGE.thickness)) {
    piece.position.y -= LOW
    group.add(piece)
  }
  // Les spirées continuent, au bout de l'arc, le long du bord ouest de la bande du haut, jusqu'au coin de la propriété.
  group.add(spireaHedge([cornerNorthWest, [HEDGE.west, HEDGE.north]], STREET_CANES, LOW, 77, leafy, false, 1, false, undefined, {}, STREET_BLOCK))
  // La haie de l'est, sous la cage (face au sas) : épaisse de 85 cm, et plus haute que les autres (2,50 m).
  // Elle commence au ras de la cage, sans y entrer.
  // Elle s'arrête au muret des poubelles ; de là jusqu'à l'arc, la haie de l'est est en spirées, comme lui.
  // La haie de thuyas va jusqu'au bout : 35 cm plus loin que le muret des poubelles, où les spirées prennent le relais.
  const spireaFrom = PLAN.height + (ROOM.xMin - (SITE.binSouth - 0.15 - 0.35)) * UNITS_PER_METER
  // C'est une haie de thuyas : un simple bloc vert (un tronçon déborde d'un quart de son épaisseur à chaque bout : le départ en tient compte).
  // Elle s'arrête à 20 cm de la cage (avant la porte), pas contre elle.
  const thujaStart = cageSouth + (HEDGE.eastThickness / 4) * UNITS_PER_METER + 2 + 0.2 * UNITS_PER_METER
  group.add(...along([[HEDGE.east, thujaStart], [HEDGE.east, spireaFrom]], faceted(0x2f6a34, 1), 2.5, HEDGE.eastThickness))
  // Dans ce coin, les rameaux retombent bien plus loin et jusqu'à terre.
  group.add(spireaHedge([[HEDGE.east, spireaFrom], [HEDGE.east, LOT.centerY + HEDGE.radius]], 2.6, 0, 79, leafy, false, 1.9, true))
}

/** L’allée du portillon est bordée de deux murets de béton bas, de la terrasse jusqu’au portillon, lui-même entre deux piquets de béton ; puis le portail et le portillon. */
export const pathAndGates = (group: THREE.Group, m: GardenMaterials): void => {
  const { iron, wall } = m
  const { gate, wicket } = SITE
  // Tous les murets ont la même hauteur : celle des carreaux surélevés de la terrasse.
  // Chacun part d'un coin à angle droit, sans décroché : celui de l'ouest du bout du muret de la terrasse, celui de l'est du bout du
  // muret des poubelles. (Un tronçon déborde d'un quart de son épaisseur à chaque bout : le départ en tient compte.)
  const startAt = (lineX: number): number => PLAN.height + (ROOM.xMin - (lineX + 0.0375)) * UNITS_PER_METER
  const westStart = startAt(SITE.house[0] - PERGOLA_FRONT)
  const eastStart = startAt(SITE.binSouth - 0.075)
  // Après les trois marches (`PATH_STEPS`), le chemin est en contrebas : ses murets descendent avec lui, jusqu'au fond du chemin.
  const stepsAt = PATH_STEPS.from
  group.add(...along([[PAVING.pathWest, westStart], [PAVING.pathWest, stepsAt]], wall, SITE.raised, 0.15), ...along([[PAVING.pathEast, eastStart], [PAVING.pathEast, stepsAt]], wall, SITE.raised, 0.15))
  for (const piece of [...along([[PAVING.pathWest, stepsAt], [PAVING.pathWest, PAVING.pathEndWest - 6]], wall, SITE.raised + PATH_DROP, 0.15), ...along([[PAVING.pathEast, stepsAt], [PAVING.pathEast, PAVING.pathEnd - 6]], wall, SITE.raised + PATH_DROP, 0.15)]) {
    // Le dessus du muret reste au même niveau qu'en haut ; seul son pied descend avec le chemin.
    piece.position.y -= PATH_DROP
    group.add(piece)
  }
  // À gauche du chemin pour qui regarde la maison (à l'ouest), un second muret double le premier à 30 cm, du portillon jusqu'au second
  // muret de devant la maison, qu'il rejoint à angle droit ; entre les deux, de la terre, qui continue celle de la jardinière de devant.
  const bed = 0.3
  const outerPath = PAVING.pathWest - (0.15 + bed) * UNITS_PER_METER
  const earthPath = PAVING.pathWest - (0.075 + bed / 2) * UNITS_PER_METER
  const outerStart = startAt(SITE.house[0] - PERGOLA_FRONT - 0.15 - bed)
  group.add(...along([[outerPath, outerStart], [outerPath, PAVING.pathEndWest - 6]], wall, SITE.raised, 0.15))
  group.add(...along([[earthPath, westStart + 2], [earthPath, PAVING.pathEndWest - 10]], standard(0x4a2e22, 1), SITE.raised - 0.04, bed - 0.02))
  // Le portail et le portillon, en fer sombre.
  // Le portail du garage monte à 2,10 m, un peu sous la haie ; le portillon fait 1,65 m.
  // Le portillon est au bout du chemin, en contrebas : il descend avec lui.
  // Le portail du garage est encore 50 cm plus bas (en haut de la rampe de l'allée).
  for (const door of [gate, wicket]) {
    for (const piece of along([[door.x1, door.y1], [door.x2, door.y2]], iron, door === gate ? 2.1 : GATE_HEIGHT, 0.06)) {
      piece.position.y -= door === gate ? GATE_DROP : PATH_DROP
      group.add(piece)
    }
  }
  // Les détecteurs d'ouverture (à venir) du portail et du portillon : côté maison, dans un coin.
  for (const door of [gate, wicket]) {
    const from = new THREE.Vector3(gardenX(door.y1), 0, gardenZ(door.x1))
    const along = new THREE.Vector3(gardenX(door.y2), 0, gardenZ(door.x2)).sub(from)
    const long = along.length()
    along.normalize()
    // La perpendiculaire qui regarde vers la maison (à l'origine de la scène).
    const side = new THREE.Vector3(-along.z, 0, along.x)
    if (side.dot(from) > 0) side.negate()
    // Dans le coin haut du vantail, là où il touche son piquet (celui du portail est à cheval sur son bout) : boîtier et aimant côte à côte.
    const joint = door === gate ? long - 0.15 : long
    const y = (door === gate ? 2.1 - GATE_DROP : GATE_HEIGHT - PATH_DROP) - 0.05
    const place = (distance: number): THREE.Vector3 => from.clone().addScaledVector(along, distance).addScaledVector(side, 0.032).setY(y)
    const sensor = contactSensorAt(door === gate ? 'portail' : 'portillon', place(joint - 0.015), side.x, side.z)
    sensor.updateMatrixWorld()
    const magnet = sensor.children[1]
    magnet.position.copy(sensor.worldToLocal(place(joint - 0.045))).setZ(0.0065)
    group.add(sensor)
  }
  // Le portail du garage et le portillon ont de chaque côté un piquet de béton, dans l'axe du portail, large (30 cm) et à peine plus haut que la haie (2,30 m).
  // de chaque haie (sinon la haie, haute et épaisse, les cache).
  // Les poteaux du portail du garage sont les plus hauts (2,20 m), ceux du portillon plus bas (2 m), tous deux un peu sous le niveau de la haie.
  const post = { wide: 0.3, inset: 0 }
  // Les poteaux du portail du garage sont mangés par le lierre : des boules de feuilles vert sombre sur leurs quatre faces et leur dessus (les trois quarts du béton cachés).
  const ivy = tuftsOf([0x1f4524, 0x2a5a2e, 0x183a1d].map((color) => faceted(color, 1)))
  const ivyRand = seeded(91)
  for (const [door, tall] of [[gate, 2.2], [wicket, 2.0]] as const) {
    const [x1, z1] = [gardenX(door.y1), gardenZ(door.x1)]
    const [x2, z2] = [gardenX(door.y2), gardenZ(door.x2)]
    const long = Math.hypot(x2 - x1, z2 - z1)
    const [dx, dz] = [(x2 - x1) / long, (z2 - z1) / long]
    for (const [x, z, way] of [[x1, z1, 1], [x2, z2, -1]]) {
      const inset = door === wicket ? -0.15 : post.inset
      const pole = box(post.wide, tall, post.wide, m.concrete, x + dx * inset * way, tall / 2, z + dz * inset * way)
      pole.rotation.y = Math.atan2(dx, dz)
      // Aux portails (en contrebas), le poteau descend avec le chemin : même sommet, plus long.
      const drop = door === gate ? GATE_DROP : PATH_DROP
      pole.scale.y = (tall + drop) / tall
      pole.position.y -= drop / 2
      group.add(pole)
      if (door === gate) {
        const [px, pz] = [pole.position.x, pole.position.z]
        const [bottom, top] = [-drop, tall]
        for (let ball = 0; ball < 150; ball += 1) {
          const face = Math.floor(ivyRand() * 5)
          const size = 0.09 + ivyRand() * 0.08
          // Le long d'une face (ou sur le dessus), un peu en avant du béton ; plus serré vers le haut, où le lierre retombe.
          const [u, h] = [(ivyRand() - 0.5) * (post.wide + 0.06), bottom + Math.sqrt(ivyRand()) * (top - bottom)]
          const out = post.wide / 2 + size * 0.3
          const local = face === 4 ? new THREE.Vector3((ivyRand() - 0.5) * post.wide, top + size * 0.2, (ivyRand() - 0.5) * post.wide) : new THREE.Vector3(face < 2 ? (face === 0 ? out : -out) : u, h, face < 2 ? u : face === 2 ? out : -out)
          local.applyAxisAngle(new THREE.Vector3(0, 1, 0), pole.rotation.y)
          ivy.add(ball % ivy.tints, local.add(new THREE.Vector3(px, 0, pz)), [ivyRand() * 3, ivyRand() * 3, ivyRand() * 3], [size, size * 0.8, size])
        }
      }
    }
  }
  for (const leaves of ivy.grow(group)) noShadow(leaves)
}

/** Sous les poubelles, le carrelage continue ; juste devant elles (au sud), un muret de béton bas va du chemin du portillon jusqu’à la haie. */
export const binWalls = (group: THREE.Group, m: GardenMaterials): void => {
  const { terrace, wall } = m
  const { binSouth, binWest, binEast } = SITE
  const tiled = tiledOn(group, terrace)
  tiled(binSouth, gardenX(PAVING.south), binWest, gardenZ(LOT.east), -0.007)
  // Le muret des poubelles part du muret est du chemin, à angle droit avec lui (il va jusqu'à sa face extérieure).
  const lineX = binSouth - 0.075
  group.add(box(0.15, SITE.raised, binEast - binWest + 0.075, wall, lineX, SITE.raised / 2, (binEast + binWest - 0.075) / 2))
}
