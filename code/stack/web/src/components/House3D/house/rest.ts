import * as THREE from 'three'
import { BATH_WINDOW, ENTRY, GUEST_WINDOW, KITCHEN, MATOU_WINDOW, PASSAGE, REST, ROOM, SAS, SHELL, WC_ALCOVE } from '@/components/House3D/constants'
import { box, bulbBall, fixtureBulb, standard, woodTexture } from '@/components/House3D/primitives'
import { lambrisTexture, sisalTexture } from '@/components/House3D/textures'
import type { Area, Gap, Shell } from './walls'

// Le reste de la maison, d'après le plan de la maison : des pièces vides (sol, murs blancs à plinthe, plafond de lambris), lisibles de
// l'intérieur comme les autres. À l'ouest : la chambre 1, la salle de bain, le couloir et la chambre 2 ; à l'est de la cuisine, derrière
// le mur du frigo : la cage de l'escalier.

// Les trois portes du fond du couloir (sans battant) : au bout, celle de la chambre d'invité ; à droite en entrant, celle de la salle de
// bain ; à gauche, celle de la chambre 2.
const END_DOOR: Gap = [REST.corridorSouth + 0.08, REST.corridorNorth - 0.02]
const SIDE_DOOR: Gap = [REST.middle + 0.08, REST.middle + 0.81]

/** La chambre d’invité et la salle de bain (leurs meubles : `furniture/`), leurs cloisons et les murs épais qui les séparent du couloir. */
export const guestAndBath = (shell: Shell): void => {
  const { group, materials, floors, sill, solid, emptyRoom } = shell
  const { xMax, zMin, height } = ROOM
  const { west, middle, corridorNorth, corridorSouth, bathSouth, bathWest, guestEast, guestSouth } = REST
  // La chambre d'invité a un sol de sisal beige ; la salle de bain, du parquet (leurs meubles : `furniture/`).
  emptyRoom([guestSouth, xMax, west, guestEast], standard(sisalTexture(), 0.95), { east: [END_DOOR] }, { west: [GUEST_WINDOW] })
  // Les cloisons de la chambre d'invité, pleines : 8 cm vers la salle de bain, quelques centimètres vers la chambre 2.
  group.add(box(xMax - bathSouth - 0.002, height, bathWest - guestEast - 0.002, materials.wall, (xMax + bathSouth) / 2, height / 2, (bathWest + guestEast) / 2))
  // Celle de la chambre 2 est épaissie de 6 cm, pris sur la chambre 2.
  const matouWall = corridorSouth - 0.06
  // Elle continue jusqu'à la porte de la chambre 2 (le mur ne s'amincit pas au-dessus d'elle).
  const matouTo = SIDE_DOOR[0]
  group.add(box(guestSouth - matouWall - 0.002, height, matouTo - west - 0.002, materials.wall, (guestSouth + matouWall) / 2, height / 2, (matouTo + west) / 2))
  // Et de l'autre côté de la porte, il continue jusqu'au mur d'en face (celui de la penderie), avec un linteau plein au-dessus de la porte.
  const thick = guestSouth - matouWall - 0.002
  const middleX = (guestSouth + matouWall) / 2
  const [, doorTo] = SIDE_DOOR
  group.add(box(thick, height, REST.matouEast - doorTo, materials.wall, middleX, height / 2, (doorTo + REST.matouEast) / 2))
  group.add(box(thick, height - PASSAGE.top, doorTo - matouTo, materials.wall, middleX, (height + PASSAGE.top) / 2, (matouTo + doorTo) / 2))
  // La salle de bain a le parquet du salon : ses lames suivent la trame de toute la maison.
  floors.push([bathSouth, xMax, bathWest, zMin])
  emptyRoom([bathSouth, xMax, bathWest, zMin], 'parquet', { south: [SIDE_DOOR] }, { east: [{ z: WC_ALCOVE.x, width: WC_ALCOVE.width, bottom: WC_ALCOVE.bottom, height: WC_ALCOVE.height }], north: [BATH_WINDOW] })
  // Entre ces pièces, les murs épais sont pleins : celui du couloir à la salle de bain, et celui du bout du couloir à la chambre d'invité.
  // Leurs seuils de porte sont en chêne clair.
  solid('z', middle, zMin, corridorNorth, bathSouth, [SIDE_DOOR], sill)
  solid('x', corridorSouth, bathSouth, guestEast, middle, [END_DOOR], sill)
}

/** Le couloir : du parquet comme au salon, la porte du salon d’un côté, les trois autres au fond, et son plafonnier. */
export const corridor = (shell: Shell): void => {
  const { group, materials, floors, wall, slab, gapped } = shell
  const { zMin, height } = ROOM
  const { middle, corridorNorth, corridorSouth } = REST
  const corridor: Area = [corridorSouth, corridorNorth, middle, zMin]
  gapped('x', corridorSouth, corridorNorth, middle, 1, [END_DOOR])
  gapped('z', middle, zMin, corridorSouth, 1, [SIDE_DOOR])
  gapped('z', middle, zMin, corridorNorth, -1, [SIDE_DOOR])
  wall('x', corridorSouth, PASSAGE.from, zMin, -1)
  wall('x', PASSAGE.to, corridorNorth, zMin, -1)
  wall('x', PASSAGE.from, PASSAGE.to, zMin, -1, PASSAGE.top)
  // Au-dessus de la porte du couloir, le mur a son épaisseur (5 cm) : un linteau plein, dont on voit le dessous en passant.
  group.add(box(PASSAGE.to - PASSAGE.from, height - PASSAGE.top, 0.05, materials.wall, (PASSAGE.from + PASSAGE.to) / 2, (height + PASSAGE.top) / 2, zMin - 0.026))
  slab(materials.lambris, height, false, corridor)
  slab(materials.floor, -0.0005, true, corridor)
  floors.push(corridor)
  // Le plafonnier du couloir : une rosace noire, une courte tige, une coupole d'osier ouverte vers le bas et son ampoule (la lampe « Couloir »).
  const lampX = (corridorSouth + corridorNorth) / 2
  const lampZ = (middle + zMin) / 2
  const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 20), materials.lamp)
  rosette.position.set(lampX, height - 0.01, lampZ)
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.1, 28, 1, true), standard(0xcaa46a, 0.9, 0, THREE.DoubleSide))
  shade.position.set(lampX, height - 0.2, lampZ)
  group.add(rosette, box(0.012, 0.13, 0.012, materials.lamp, lampX, height - 0.085, lampZ), shade, fixtureBulb(bulbBall(0.045, lampX, height - 0.23, lampZ), 'couloir'))
}

/** La chambre de Matou (la chambre 2) : sa porte ouverte, et le placard encastré entre elle et le mur de la télé. */
export const matouRoom = (shell: Shell): void => {
  const { group, materials, emptyRoom } = shell
  const { xMin, zMin, height } = ROOM
  const { west, corridorSouth, matouEast } = REST
  // Pas de parquet dans les chambres.
  // Un sol de sisal, comme la chambre d'invité, mais plus gris (la même trame, teintée).
  const plain = new THREE.MeshStandardMaterial({ map: sisalTexture(), color: 0xc9c4b8, roughness: 0.95 })
  // Son mur du couloir est épaissi de 6 cm (voir `guestAndBath`) : la pièce s'arrête à sa face, et la plinthe est contre elle, pas dedans.
  emptyRoom([xMin, corridorSouth - 0.06, west, matouEast], plain, { north: [SIDE_DOOR] }, { south: [MATOU_WINDOW] })
  // Sa porte : un battant blanc ouvert dans la chambre, rabattu du côté du mur du placard (ses gonds sont de ce côté), avec sa poignée noire.
  const leafWide = SIDE_DOOR[1] - SIDE_DOOR[0] - 0.02
  const leafZ = SIDE_DOOR[1] - 0.03
  group.add(box(leafWide, PASSAGE.top - 0.02, 0.04, standard(0xf6f6f3, 0.55), corridorSouth - 0.06 - leafWide / 2, (PASSAGE.top - 0.02) / 2, leafZ))
  for (const side of [-1, 1]) group.add(box(0.12, 0.02, 0.03, materials.lamp, corridorSouth - 0.06 - leafWide + 0.11, 1.02, leafZ + side * 0.035))
  // Entre la chambre et le mur de la télé : un mur blanc épais où est encastré le placard. Quatre portes blanches à cadre (quatre panneaux
  // séparés par des traverses), dans un chambranle blanc, chacune avec sa poignée noire ; les deux du milieu s'ouvrent l'une vers l'autre.
  group.add(box(corridorSouth - xMin - 0.002, height, zMin - matouEast - 0.002, materials.wall, (corridorSouth + xMin) / 2, height / 2, (zMin + matouEast) / 2))
  // Décalé à droite pour qui le regarde (vers le mur des baies) : 10 cm entre son chambranle et ce mur.
  const closet = { x: xMin + 0.1 + 0.07 + 1, width: 2, height: 2.02, door: 0.5 }
  const closetWhite = standard(0xf6f6f3, 0.55)
  const closetShade = standard(0xe4e4e0, 0.6)
  const closetFace = matouEast - 0.012
  group.add(box(closet.width + 0.14, 0.07, 0.02, closetWhite, closet.x, closet.height + 0.035, matouEast - 0.01))
  for (const side of [-1, 1]) group.add(box(0.07, closet.height, 0.02, closetWhite, closet.x + side * (closet.width / 2 + 0.035), closet.height / 2, matouEast - 0.01))
  for (let door = 0; door < 4; door += 1) {
    const doorX = closet.x - closet.width / 2 + closet.door * (door + 0.5)
    group.add(box(closet.door - 0.008, closet.height - 0.01, 0.02, closetWhite, doorX, closet.height / 2, closetFace))
    // Les quatre panneaux en creux, entre le cadre et les traverses.
    for (let panel = 0; panel < 4; panel += 1) group.add(box(closet.door - 0.16, closet.height / 4 - 0.09, 0.004, closetShade, doorX, (closet.height / 4) * (panel + 0.5), closetFace - 0.011))
    // La poignée, du côté où la porte s'ouvre : au milieu pour les portes 2 et 3, vers le milieu aussi pour les deux du bord.
    const handleSide = door < 2 ? 1 : -1
    group.add(box(0.012, 0.14, 0.02, materials.lamp, doorX + handleSide * (closet.door / 2 - 0.045), 0.95, closetFace - 0.025))
  }
}

/**
 * L'escalier de la cave, dans la cage : il part à 1 m en face de la porte (vers le nord), 80 cm de large, à 9 cm du mur est, et descend
 * de 2,50 m (2,10 m sous plafond en bas) en L : tout droit jusqu'au mur du fond, trois marches tournantes dans le coin, puis à gauche le long
 * de ce mur. Marches pleines de pin clair (celui de l'étagère de la salle de bain) ; une trémie dans le sol, bordée de murs à lambris vert pâle (lames de 9 cm) jusqu'au sol de la cave ; un muret de 1 m dans l'angle intérieur.
 * `x0` : le nu du mur sud de la cage (celui de la porte).
 */
export const CELLAR_STAIRS = { fromDoor: 1, width: 0.8, drop: 2.5, risers: 11 }

/**
 * Le lambris vert pâle et terne de l'escalier, à lames verticales de 9 cm (la texture du plafond, teintée) : les coordonnées de texture
 * d'un pavé ou d'un pan vertical sont mises en mètres de la scène (une image = 10 lames = 90 cm), pour que les lames gardent leur largeur.
 */
const lambrisUv = (mesh: THREE.Mesh, origin: { x: number; z: number } = { x: 0, z: 0 }): THREE.Mesh => {
  mesh.updateMatrixWorld(true)
  const [position, normal, uv] = ['position', 'normal', 'uv'].map((name) => mesh.geometry.getAttribute(name))
  const point = new THREE.Vector3()
  const facing = new THREE.Vector3()
  // Un pavé (`box`, jamais tourné) : ses cotes sont celles de la scène.
  const { width, depth } = (mesh.geometry as THREE.BoxGeometry).parameters
  for (let index = 0; index < position.count; index += 1) {
    point.fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld)
    point.x -= origin.x
    point.z -= origin.z
    facing.fromBufferAttribute(normal, index).transformDirection(mesh.matrixWorld)
    // Sur le dessus (ou le dessous), les lames suivent le grand côté du pavé : la coordonnée en travers est celle du petit côté.
    const across = Math.abs(facing.y) > 0.5 ? (width < depth ? point.x : point.z) : Math.abs(facing.x) > 0.5 ? point.z : point.x
    uv.setXY(index, across / 0.9, (Math.abs(facing.y) > 0.5 ? (width < depth ? point.z : point.x) : point.y) / 0.9)
  }
  return mesh
}

/** Les coordonnées de texture d'un pavé de plan de travail en mètres de la scène, comme celles du plan découpé (`ExtrudeGeometry`) : même bois, même échelle, même teinte. */
const worktopUv = (mesh: THREE.Mesh): THREE.Mesh => {
  mesh.updateMatrixWorld(true)
  const [position, normal, uv] = ['position', 'normal', 'uv'].map((name) => mesh.geometry.getAttribute(name))
  const point = new THREE.Vector3()
  const facing = new THREE.Vector3()
  for (let index = 0; index < position.count; index += 1) {
    point.fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld)
    facing.fromBufferAttribute(normal, index).transformDirection(mesh.matrixWorld)
    if (Math.abs(facing.y) > 0.5) uv.setXY(index, point.x, point.z)
    else uv.setXY(index, Math.abs(facing.x) > 0.5 ? point.z : point.x, point.y)
  }
  return mesh
}

/** L'escalier ; rend les trois parts du sol de la cage autour de la trémie (à parqueter). `floor` : le sol de la cave. */
const cellarStairs = (shell: Shell, x0: number, floor: THREE.Material, greenLambris: THREE.Material): Area[] => {
  const { group, materials } = shell
  const { xMax, zMax } = ROOM
  const { shellBack } = SHELL
  const { fromDoor, width, drop, risers } = CELLAR_STAIRS
  const rise = drop / risers
  // La volée du haut (vers le nord), le carré tournant contre le mur du fond, la volée du bas (vers l'ouest, la gauche en descendant).
  // Côté terrasse (le mur nord, celui du fond), le lambris de la trémie est à 7 cm du mur (2 cm d'épaisseur) : l'escalier s'arrête à lui.
  const wallX = xMax - 0.09
  // Entre l'escalier et le mur est, une bande de parquet de 9 cm.
  const [start, turnX, z2] = [x0 + fromDoor, wallX - width, zMax - 0.09]
  const z1 = z2 - width
  const upper = { from: start, to: turnX, steps: 3 }
  const lower = { from: z1, to: shellBack, steps: 4 }
  // Les marches : le pin clair de l'étagère de la salle de bain (même bois, même graine : `pine` de `materials.ts`).
  const pine = standard(woodTexture(0xeed493, 107), 0.6)
  const block = (sx: number, sz: number, x: number, top: number, z: number) => group.add(box(sx, rise, sz, pine, x, top - rise / 2, z))
  const upperTread = (upper.to - upper.from) / upper.steps
  for (let step = 0; step < upper.steps; step += 1) block(upperTread, width, upper.from + upperTread * (step + 0.5), -(step + 1) * rise, (z1 + z2) / 2)
  // Les marches tournantes : trois parts du carré, autour de son coin intérieur (turnX, z1), de la direction +z à la direction +x.
  const hit = (angle: number): [number, number] => {
    const [dx, dz] = [Math.sin(angle), Math.cos(angle)]
    const reach = width / Math.max(dx, dz)
    return [turnX + dx * reach, z1 + dz * reach]
  }
  for (let winder = 0; winder < 3; winder += 1) {
    const [a1, a2] = [(winder * Math.PI) / 6, ((winder + 1) * Math.PI) / 6]
    const points: [number, number][] = [[turnX, z1], hit(a1)]
    if (a1 < Math.PI / 4 && a2 > Math.PI / 4) points.push([wallX, z2])
    points.push(hit(a2))
    // La forme est dessinée dans le plan (x, z) puis couchée : son y devient le z de la scène, l'épaisseur descend.
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)))
    const wedge = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: rise, bevelEnabled: false }), pine)
    wedge.rotation.x = Math.PI / 2
    wedge.position.y = -(upper.steps + winder + 1) * rise
    group.add(wedge)
  }
  const lowerTread = (lower.from - lower.to) / lower.steps
  for (let step = 0; step < lower.steps; step += 1) block(width, lowerTread, (turnX + wallX) / 2, -(upper.steps + 3 + step + 1) * rise, lower.from - lowerTread * (step + 0.5))
  // Les murs de la trémie, jusqu'au sol de la cave ; vers l'ouest (sous la cuisine), la cave reste ouverte.
  const depth = drop
  // (Leur haut est 1 cm sous le sol : à ras, il se confondait avec le parquet.)
  // Habillés du lambris vert (`lambrisUv`).
  const side = (sx: number, sz: number, x: number, z: number) => group.add(lambrisUv(box(sx, depth - 0.01, sz, greenLambris, x, -depth / 2 - 0.005, z)))
  // Les planches de parquet au bord du sol : la même lame que le sol (`parquet.ts` : bois clair teinté, au milieu de ses teintes).
  const plank = standard(woodTexture(0xf2f2f2, 3), 0.55)
  plank.color.setHSL(0.089, 0.47, 0.61)
  // Sous le bord du sol, la contremarche de la première marche : du pin comme les marches (pas de lambris), puis le lambris dessous.
  group.add(box(0.03, rise - 0.01, z2 - z1, pine, start - 0.015, -rise / 2 - 0.005, (z1 + z2) / 2))
  group.add(lambrisUv(box(0.04, depth - rise, z2 - z1, greenLambris, start - 0.02, -rise - (depth - rise) / 2, (z1 + z2) / 2)))
  side(xMax - start, 0.04, (start + xMax) / 2, z2 + 0.02)
  side(0.02, z2 - shellBack, wallX + 0.01, (z2 + shellBack) / 2)
  // Au-dessus de l'écart de 7 cm entre ce lambris et le mur : une planche de parquet, à fleur du sol (le dessus des lames du parquet est à 0).
  group.add(box(xMax - wallX - 0.002, 0.02, z2 - shellBack - 0.002, plank, (wallX + xMax) / 2, -0.01, (z2 + shellBack) / 2))
  side(0.04, z1 - shellBack, turnX - 0.02, (z1 + shellBack) / 2)
  side(turnX - start, 0.04, (start + turnX) / 2, z1 - 0.02)
  // Le sol de la cave, sous la cage et un peu au-delà.
  group.add(box(xMax - x0, 0.02, zMax - shellBack + 1.2, floor, (x0 + xMax) / 2, -drop - 0.01, (shellBack - 1.2 + zMax) / 2))
  // Dans l'angle intérieur du L, au bord de la trémie : un muret blanc de 1 m de haut (10 cm d'épaisseur), le long des deux volées.
  // Il fait 9 cm d'épaisseur, la largeur d'une lame : il est en lambris vert sur ses deux faces et son bout ; le dessus est blanc.
  const [low, thick] = [1, 0.09]
  // (Les lames partent de son arête, côté escalier : sur son bout, une seule lame couvre toute l'épaisseur, le cœur et les deux lambris.)
  const edge = { x: turnX, z: z1 }
  group.add(lambrisUv(box(turnX - start, low, thick, greenLambris, (start + turnX) / 2, low / 2, z1 - thick / 2), edge))
  group.add(lambrisUv(box(thick, low, z1 - thick - shellBack - 0.005, greenLambris, turnX - thick / 2, low / 2, (shellBack + 0.005 + z1 - thick) / 2), edge))
  // Son dessus reste blanc (peint) : une fine couche blanche sur les deux branches.
  group.add(box(turnX - start, 0.003, thick, materials.wall, (start + turnX) / 2, low + 0.0015, z1 - thick / 2))
  group.add(box(thick, 0.003, z1 - thick - shellBack - 0.005, materials.wall, turnX - thick / 2, low + 0.0015, (shellBack + 0.005 + z1 - thick) / 2))
  // Au-dessus du bas de l'escalier, contre le mur de la cuisine : un bloc de béton peint en blanc, de la largeur de l'escalier, 50 cm le long
  // de la volée, 15 cm d'épaisseur, son dessus à la hauteur du haut du muret (1 m).
  const lintel = { long: 0.5, thick: 0.15 }
  // Il va jusqu'au mur du fond (au-dessus de l'écart du lambris) : collé à lui.
  group.add(box(xMax - 0.002 - turnX, lintel.thick, lintel.long, materials.wall, (turnX + xMax - 0.002) / 2, low - lintel.thick / 2, shellBack + 0.002 + lintel.long / 2))
  // Sous lui, une petite applique : une platine noire et son ampoule, qui éclaire le bas de l'escalier.
  const [lampX, lampZ, under] = [(turnX + xMax) / 2, shellBack + 0.002 + lintel.long / 2, low - lintel.thick]
  group.add(box(0.1, 0.015, 0.1, materials.lamp, lampX, under - 0.008, lampZ), fixtureBulb(bulbBall(0.035, lampX, under - 0.05, lampZ)))
  // Le sol de la cage, autour de la trémie (le L de l'escalier) : devant la porte, le long du mur est, et dans le creux du L.
  return [
    [x0, start, shellBack, zMax],
    [start, xMax, z2, zMax],
    [start, turnX, shellBack, z1],
  ]
}

/** La cage de l’escalier, qui sert aussi de buanderie : sa porte donne sur le sas ; l'escalier de la cave y descend (`cellarStairs`). */
export const laundry = (shell: Shell): void => {
  const { group, materials, sill, solid, wall, slab, floors } = shell
  const { xMax, zMax, height } = ROOM
  const { shellBack } = SHELL
  // Le mur entre elle et l'entrée (puis le sas) fait 10 cm : plein, percé de la porte, avec son seuil.
  const laundryWall = 0.1
  const x1 = SAS.north + laundryWall
  // Le sas est plus large que l'entrée : la cage commence à son mur nord, et l'écart derrière le mur de l'entrée est plein.
  // Ses quatre murs, sans plinthe ; le mur de la porte, percé d'elle (linteau au-dessus) ; le plafond de lambris.
  const [door0, door1] = SAS.laundry
  wall('z', shellBack, door0, x1, 1, 0, height, false)
  wall('z', door0, door1, x1, 1, PASSAGE.top, height, false)
  wall('z', door1, zMax, x1, 1, 0, height, false)
  // Au-dessus du sol, les murs sont en BA13 peint en blanc ; le lambris vert n'habille que la descente (`cellarStairs`).
  const greenLambris = new THREE.MeshStandardMaterial({ map: lambrisTexture(), color: 0x9fb07c, roughness: 0.8 })
  wall('z', shellBack, zMax, xMax, -1, 0, height, false)
  wall('x', x1, xMax, shellBack, 1, 0, height, false)
  wall('x', x1, xMax, zMax, -1, 0, height, false)
  slab(materials.lambris, height, false, [x1, xMax, shellBack, zMax])
  // Au milieu du plafond : une rosace noire, une courte tige et une ampoule nue.
  const [ceilingX, ceilingZ] = [(x1 + xMax) / 2, (shellBack + zMax) / 2]
  const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20), materials.lamp)
  rosette.position.set(ceilingX, height - 0.01, ceilingZ)
  group.add(rosette, box(0.012, 0.2, 0.012, materials.lamp, ceilingX, height - 0.12, ceilingZ), fixtureBulb(bulbBall(0.05, ceilingX, height - 0.27, ceilingZ)))
  // Derrière le placard de l'entrée (encastré dans le mur, il dépasse dans la cage) : un bloc blanc de 2 m de haut, 30 cm hors du mur, sur la
  // largeur du placard et de sa colonne de tablettes (72 cm, `furniture/entry.ts`).
  // Il est collé au mur de la cuisine (dans l'angle de la cage).
  const closet = { from: shellBack + 0.002, to: shellBack + 0.002 + 0.72, out: 0.3, tall: 2 }
  group.add(box(closet.out, closet.tall, closet.to - closet.from, materials.wall, x1 + 0.002 + closet.out / 2, closet.tall / 2, (closet.from + closet.to) / 2))
  // À droite du bloc, contre le mur de la cuisine : la machine à laver (60 × 60 × 85 cm), hublot vers la pièce. Les blancs et le noir des
  // prises (déjà dans la scène) : pas de matériau en plus.
  // Les deux branches du muret de l'escalier (`cellarStairs` : 9 cm, l'escalier à 9 cm des murs est et du fond) : la face de celle le long de
  // la volée du haut (vers la pièce) et celle de la branche le long de la volée du bas.
  const muret = { front: zMax - 0.09 - CELLAR_STAIRS.width - 0.09, side: xMax - 0.09 - CELLAR_STAIRS.width - 0.09 }
  // 5 cm à droite du bloc (vers l'escalier). Avancée vers la pièce (vers le tableau électrique), entièrement sous le grand plan de travail (qui passe sur le muret) ; le vide est derrière.
  const counterBack = muret.front + 0.09 - 0.65
  const washer = { x: x1 + 0.002 + closet.out + 0.355, z: counterBack + 0.002 + 0.3, side: 0.6, tall: 0.85 }
  const [white, dark] = [standard(0xf4f4f2, 0.5), standard(0x2a2c2f, 0.5, 0.5)]
  // 60 cm hublot compris : la caisse fait 58 cm, le hublot et le bouton dépassent de 2 cm (rien ne sort de sous le plan de travail).
  const body = washer.side - 0.02
  const front = washer.z - washer.side / 2 + body
  group.add(box(washer.side, washer.tall, body, white, washer.x, washer.tall / 2, washer.z - washer.side / 2 + body / 2))
  // Le bandeau de commandes en haut, le bac à lessive à gauche, le bouton rond ; le hublot (anneau sombre et vitre).
  group.add(box(washer.side - 0.04, 0.1, 0.006, dark, washer.x, washer.tall - 0.07, front + 0.003))
  group.add(box(0.16, 0.06, 0.008, white, washer.x - 0.17, washer.tall - 0.07, front + 0.008))
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.016, 20), white)
  knob.rotation.x = Math.PI / 2
  knob.position.set(washer.x + 0.12, washer.tall - 0.07, front + 0.01)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 10, 32), dark)
  ring.scale.z = 0.4
  ring.position.set(washer.x, 0.42, front + 0.009)
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.15, 32), dark)
  glass.position.set(washer.x, 0.42, front + 0.004)
  group.add(knob, ring, glass)
  // À sa gauche, sous le plan de travail et devant le bloc derrière le placard : une petite étagère blanche (deux montants, trois tablettes).
  const rack = { from: x1 + 0.004, to: washer.x - washer.side / 2 - 0.004, back: closet.to + 0.004, front: washer.z + washer.side / 2, tall: 0.95 }
  const rackX = (rack.from + rack.to) / 2
  const rackZ = (rack.back + rack.front) / 2
  for (const x of [rack.from + 0.009, rack.to - 0.009]) group.add(box(0.018, rack.tall, rack.front - rack.back, white, x, rack.tall / 2, rackZ))
  for (const y of [0.04, 0.47, 0.9]) group.add(box(rack.to - rack.from - 0.036, 0.018, rack.front - rack.back, white, rackX, y, rackZ))
  // Sur le mur de droite en entrant (le mur est), près de la porte : le tableau électrique. Un coffret blanc (45 × 75 × 10 cm), et sur son
  // devant trois rangées de disjoncteurs (modules blancs, manettes noires) sur fond gris.
  // (Le Linky est à sa gauche, côté porte.)
  const panel = { x: x1 + 0.56, y: 1.55, wide: 0.45, tall: 0.75, deep: 0.1 }
  const panelFace = zMax - 0.002 - panel.deep
  group.add(box(panel.wide, panel.tall, panel.deep, white, panel.x, panel.y, zMax - 0.002 - panel.deep / 2))
  group.add(box(panel.wide - 0.05, panel.tall - 0.08, 0.004, standard(0x8c9096, 0.9), panel.x, panel.y, panelFace - 0.002))
  for (let row = 0; row < 3; row += 1) {
    const rowY = panel.y + 0.22 - row * 0.22
    group.add(box(panel.wide - 0.09, 0.012, 0.01, dark, panel.x, rowY - 0.05, panelFace - 0.009))
    for (let module = 0; module < 10; module += 1) {
      const moduleX = panel.x - (panel.wide - 0.1) / 2 + 0.0175 + module * 0.035
      group.add(box(0.032, 0.08, 0.03, white, moduleX, rowY, panelFace - 0.019), box(0.01, 0.02, 0.012, dark, moduleX, rowY + 0.005, panelFace - 0.04))
    }
  }
  // À sa gauche, côté porte, le compteur Linky : un boîtier vert anis (13,5 × 20 × 7 cm), son écran sombre et ses deux boutons.
  const linky = { x: panel.x - panel.wide / 2 - 0.16, y: 1.55, wide: 0.135, tall: 0.2, deep: 0.07 }
  const linkyFace = zMax - 0.002 - linky.deep
  group.add(box(linky.wide, linky.tall, linky.deep, standard(0xc5d64a, 0.6), linky.x, linky.y, zMax - 0.002 - linky.deep / 2))
  group.add(box(0.07, 0.03, 0.004, dark, linky.x, linky.y + 0.04, linkyFace - 0.002))
  for (const side of [-1, 1]) group.add(box(0.015, 0.015, 0.006, white, linky.x + side * 0.02, linky.y - 0.005, linkyFace - 0.003))
  // Les plans de travail (celui de la cuisine, 4 cm) : un bout sur le bloc derrière le placard ; un long, de la machine à laver jusqu'au mur
  // du fond, posé sur le muret et le bloc de béton (1 m).
  const top = 0.04
  group.add(worktopUv(box(closet.out, top, closet.to - closet.from, materials.worktop, x1 + 0.002 + closet.out / 2, closet.tall + top / 2, (closet.from + closet.to) / 2)))
  const counter = { from: x1 + 0.002 + closet.out + 0.003, to: xMax - 0.002, y: 1 }
  // 65 cm de profondeur, avancé vers la pièce : son bord passe sur le muret (jusqu'à sa face côté escalier). D'une seule pièce, découpée
  // autour du bloc derrière le placard (qui monte à 2 m) : devant lui, elle continue jusqu'au mur de la porte.
  const deep = 0.65
  const besideFrom = closet.to + 0.002
  // Rien dans le vide au-dessus de l'escalier : au-delà du muret (sa face côté escalier), il ne reste que ce qui est posé sur le bloc de béton.
  const [stairEdge, lintelEnd] = [muret.side + 0.09, shellBack + 0.002 + 0.5]
  const outline: [number, number][] = [
    [x1 + 0.002, besideFrom], [counter.from, besideFrom], [counter.from, counterBack], [counter.to, counterBack], [counter.to, lintelEnd], [stairEdge, lintelEnd],
    [stairEdge, counterBack + deep], [x1 + 0.002, counterBack + deep],
  ]
  // La forme est dessinée dans le plan (x, z) puis couchée : son y devient le z de la scène, l'épaisseur descend.
  const slabTop = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z))), { depth: top, bevelEnabled: false }), materials.worktop)
  slabTop.rotation.x = Math.PI / 2
  slabTop.position.y = counter.y + top
  group.add(slabTop)
  // Derrière lui, contre le mur de la cuisine, un second plan de travail moins profond, à la même hauteur, qui comble le vide.
  group.add(worktopUv(box(counter.to - counter.from, top, counterBack - shellBack - 0.004, materials.worktop, (counter.from + counter.to) / 2, counter.y + top / 2, (shellBack + 0.002 + counterBack - 0.002) / 2)))
  // Au fond, sur le plan de travail, dans le coin (mur de la cuisine et mur du fond) : des cartons empilés, avec leur bande de scotch.
  const cardboard = standard(0xc9a77a, 0.85)
  const cartons: [number, number, number, number, number, number][] = [
    [0.4, 0.3, 0.32, xMax - 0.004 - 0.2, counter.y + top, shellBack + 0.004 + 0.16],
    [0.34, 0.24, 0.28, xMax - 0.024 - 0.17, counter.y + top + 0.3, shellBack + 0.014 + 0.14],
    [0.3, 0.22, 0.26, xMax - 0.42 - 0.15, counter.y + top, shellBack + 0.006 + 0.13],
  ]
  for (const [wide, tall, deep2, x, bottom, z] of cartons) {
    group.add(box(wide, tall, deep2, cardboard, x, bottom + tall / 2, z), box(wide + 0.002, 0.003, 0.05, white, x, bottom + tall + 0.001, z))
  }
  // Le sol : du parquet (celui de la maison), autour de la trémie de l'escalier.
  for (const area of cellarStairs(shell, x1, standard(0x8c9096, 0.9), greenLambris)) {
    slab(materials.floor, -0.0005, true, area)
    floors.push(area)
  }
  solid('z', shellBack, zMax, SAS.north, SAS.north + laundryWall, [SAS.laundry], sill)
  group.add(box(SAS.north - ENTRY.northX, height, SAS.west - shellBack, materials.wall, (SAS.north + ENTRY.northX) / 2, height / 2, (SAS.west + shellBack) / 2))
}

/** Le mur épais entre la salle de bain et la cuisine (30 cm), plein. */
export const bathKitchenWall = (shell: Shell): void => {
  const { group, materials } = shell
  const { xMax, zMin, height } = ROOM
  // Il est plein sur toute son épaisseur, sauf derrière l'alcôve des WC, où il est en retrait de sa profondeur.
  const alcoveFrom = WC_ALCOVE.x - WC_ALCOVE.width / 2
  const alcoveTo = WC_ALCOVE.x + WC_ALCOVE.width / 2
  const thickWall = (from: number, to: number, setback: number) =>
    group.add(box(to - from - 0.002, height, KITCHEN.zMin - zMin - setback - 0.002, materials.wall, (from + to) / 2, height / 2, (KITCHEN.zMin + zMin + setback) / 2))
  thickWall(KITCHEN.xMin, alcoveFrom, 0)
  thickWall(alcoveFrom, alcoveTo, WC_ALCOVE.depth)
  // Le retrait ne vaut qu'à la hauteur de l'alcôve : au-dessus (jusqu'au plafond) et en dessous (jusqu'au sol), le mur est plein.
  const alcoveTop = WC_ALCOVE.bottom + WC_ALCOVE.height
  const alcoveZ = zMin + WC_ALCOVE.depth / 2
  group.add(box(WC_ALCOVE.width - 0.002, height - alcoveTop, WC_ALCOVE.depth, materials.wall, WC_ALCOVE.x, (height + alcoveTop) / 2, alcoveZ))
  group.add(box(WC_ALCOVE.width - 0.002, WC_ALCOVE.bottom, WC_ALCOVE.depth, materials.wall, WC_ALCOVE.x, WC_ALCOVE.bottom / 2, alcoveZ))
  thickWall(alcoveTo, xMax, 0)
}
