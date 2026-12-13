import * as THREE from 'three'
import { stubCanvasContext } from '@/test/canvas'
import { ENTRY, KITCHEN, LAYOUT, PASSAGE, REST, ROOM, SAS, SHELL, WC_ALCOVE } from '@/components/House3D/constants'
import { kitchenMaps, kitchenMaterials } from '@/components/House3D/materials'
import { bathKitchenWall, CELLAR_STAIRS, corridor, guestAndBath, laundry, matouRoom } from './rest'
import { wallKit } from './walls'
import type { Shell } from './walls'

/** Un gros œuvre vide, prêt à recevoir ce qu'un constructeur y ajoute. */
const emptyShell = (): Shell => {
  const maps = kitchenMaps()
  const materials = kitchenMaterials(maps)
  const group = new THREE.Group()
  return { group, materials, maps, floors: [], sill: new THREE.MeshStandardMaterial(), ...wallKit(group, materials) }
}
/** Les maillages posés directement (les objets de la bibliothèque sont des groupes : voir `deep`). */
const meshes = (shell: Shell) => shell.group.children.filter((child) => (child as THREE.Mesh).isMesh) as THREE.Mesh[]
/** Tous les maillages, ceux des objets de la bibliothèque compris (dans leurs groupes). */
const deep = (shell: Shell): THREE.Mesh[] => {
  shell.group.updateMatrixWorld(true)
  const found: THREE.Mesh[] = []
  shell.group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) found.push(child as THREE.Mesh)
  })
  return found
}
const worldOf = (object: THREE.Object3D): THREE.Vector3 => object.getWorldPosition(new THREE.Vector3())
const boxOf = (mesh: THREE.Mesh) => (mesh.geometry as THREE.BoxGeometry).parameters
const planeOf = (mesh: THREE.Mesh) => (mesh.geometry as THREE.PlaneGeometry).parameters
const boxes = (shell: Shell) => meshes(shell).filter((mesh) => mesh.geometry.type === 'BoxGeometry')
const floorsOf = (shell: Shell) => meshes(shell).filter((mesh) => mesh.geometry.type === 'PlaneGeometry' && Math.abs(mesh.rotation.x + Math.PI / 2) < 1e-9)

describe('le reste de la maison', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  it('la chambre d’invité (sisal) et la salle de bain (le parquet du salon), séparées du couloir par des murs épais à seuil de chêne', () => {
    const shell = emptyShell()
    guestAndBath(shell)
    const [guestFloor, bathFloor] = floorsOf(shell)
    // La chambre d'invité : 3,84 m (mesurée à 3,77 m, ramenée pour que le mur soit dans le prolongement de celui du couloir) sur 2,54 m, son propre sol.
    expect(planeOf(guestFloor)).toMatchObject({ width: expect.closeTo(3.84), height: expect.closeTo(2.54) })
    expect(guestFloor.material).not.toBe(shell.materials.floor)
    // La salle de bain : 2,85 m sur 2,02 m, le fond sombre sous son parquet.
    expect(planeOf(bathFloor)).toMatchObject({ width: expect.closeTo(2.85), height: expect.closeTo(2.02) })
    expect(bathFloor.material).toBe(shell.materials.floor)
    // Ses lames sont celles de la maison : la pièce est inscrite pour le grand parquet, aucune lame n'est posée ici.
    expect(shell.group.children.some((child) => (child as THREE.InstancedMesh).isInstancedMesh)).toBe(false)
    expect(shell.floors).toEqual([[REST.bathSouth, ROOM.xMax, REST.bathWest, ROOM.zMin]])
    // La cloison entre les deux pièces fait 8 cm.
    const partitionWall = boxes(shell).find((mesh) => Math.abs(boxOf(mesh).depth - 0.078) < 1e-9) as THREE.Mesh
    expect(boxOf(partitionWall).height).toBe(ROOM.height)
    expect(partitionWall.position.z).toBeCloseTo((REST.bathWest + REST.guestEast) / 2)
    // Deux murs épais, chacun avec une porte : deux seuils.
    const thresholds = boxes(shell).filter((mesh) => mesh.material === shell.sill)
    expect(thresholds).toHaveLength(2)
    for (const threshold of thresholds) expect(threshold.position.y).toBeCloseTo(-0.005)
    // L'alcôve des WC est une ouverture en hauteur dans le mur est de la salle de bain.
    const alcoveSill = meshes(shell).find((mesh) => mesh.geometry.type === 'PlaneGeometry' && mesh.position.z === ROOM.zMin && Math.abs(planeOf(mesh).height - WC_ALCOVE.bottom) < 1e-9) as THREE.Mesh
    expect(planeOf(alcoveSill).width).toBeCloseTo(WC_ALCOVE.width)
    expect(alcoveSill.position.x).toBeCloseTo(WC_ALCOVE.x)
  })

  it('le mur de la chambre de Matou (6 cm pris sur elle) va jusqu’à la porte, la reprend de l’autre côté jusqu’à la penderie, et passe plein au-dessus de la porte', () => {
    const shell = emptyShell()
    guestAndBath(shell)
    const thick = REST.guestSouth - (REST.corridorSouth - 0.06) - 0.002
    const pieces = boxes(shell).filter((mesh) => Math.abs(boxOf(mesh).width - thick) < 1e-9)
    // Avant la porte, après la porte, et le linteau au-dessus d'elle.
    expect(pieces).toHaveLength(3)
    const [before, after, lintel] = pieces
    expect(boxOf(before).height).toBe(ROOM.height)
    expect(boxOf(after).height).toBe(ROOM.height)
    expect(before.position.z - boxOf(before).depth / 2).toBeCloseTo(REST.west + 0.001)
    expect(after.position.z + boxOf(after).depth / 2).toBeCloseTo(REST.matouEast)
    expect(boxOf(lintel).height).toBeCloseTo(ROOM.height - PASSAGE.top)
    expect(lintel.position.y).toBeCloseTo((ROOM.height + PASSAGE.top) / 2)
    // Le linteau comble exactement l'espace entre les deux : la porte.
    expect(before.position.z + boxOf(before).depth / 2).toBeCloseTo(lintel.position.z - boxOf(lintel).depth / 2)
    expect(lintel.position.z + boxOf(lintel).depth / 2).toBeCloseTo(after.position.z - boxOf(after).depth / 2)
  })

  it('le couloir : du parquet comme au salon, un linteau plein au-dessus de sa porte, et son plafonnier « couloir »', () => {
    const shell = emptyShell()
    corridor(shell)
    expect(shell.floors).toEqual([[REST.corridorSouth, REST.corridorNorth, REST.middle, ROOM.zMin]])
    // Mesuré : 1,80 m de long sur 78 cm de large.
    expect(planeOf(floorsOf(shell)[0])).toMatchObject({ width: expect.closeTo(0.78), height: expect.closeTo(1.8) })
    const lintel = boxes(shell).find((mesh) => boxOf(mesh).depth === 0.05) as THREE.Mesh
    expect(boxOf(lintel)).toMatchObject({ width: expect.closeTo(LAYOUT.door.width), height: expect.closeTo(ROOM.height - PASSAGE.top) })
    expect(lintel.position.z).toBeLessThan(ROOM.zMin)
    const bulbs = deep(shell).filter((mesh) => mesh.userData.fixture === true)
    expect(bulbs.map((bulb) => bulb.userData.fixtureName)).toEqual(['couloir'])
    expect(worldOf(bulbs[0]).x).toBeCloseTo(LAYOUT.door.x)
    expect(worldOf(bulbs[0]).z).toBeCloseTo((REST.middle + ROOM.zMin) / 2)
    // La rosace est au plafond, la coupole d'osier ouverte juste au-dessus de l'ampoule.
    const shade = deep(shell).find((mesh) => mesh.geometry.type === 'ConeGeometry') as THREE.Mesh
    expect((shade.geometry as THREE.ConeGeometry).parameters.openEnded).toBe(true)
    expect(worldOf(shade).y).toBeGreaterThan(worldOf(bulbs[0]).y)
    const rosette = deep(shell).find((mesh) => mesh.geometry.type === 'CylinderGeometry') as THREE.Mesh
    expect(worldOf(rosette).y + 0.01).toBeCloseTo(ROOM.height)
  })

  it('la chambre de Matou : un sol uni, sa porte ouverte, le placard à quatre portes de quatre panneaux', () => {
    const shell = emptyShell()
    matouRoom(shell)
    expect(shell.floors).toEqual([])
    const [floor] = floorsOf(shell)
    expect(floor.position.y).toBe(0)
    expect(planeOf(floor).height).toBeCloseTo(3.86)
    const doors = boxes(shell).filter((mesh) => Math.abs(boxOf(mesh).width - 0.492) < 1e-9 && Math.abs(boxOf(mesh).height - 2.01) < 1e-9)
    expect(doors).toHaveLength(4)
    for (const door of doors) expect(door.position.z).toBeCloseTo(REST.matouEast - 0.012)
    expect(new Set(doors.map((door) => door.material)).size).toBe(1)
    const panels = boxes(shell).filter((mesh) => boxOf(mesh).depth === 0.004)
    expect(panels).toHaveLength(16)
    // Les poignées du placard : du côté où la porte s'ouvre, deux par deux vers le milieu.
    const handles = boxes(shell).filter((mesh) => boxOf(mesh).height === 0.14)
    expect(handles).toHaveLength(4)
    expect(handles.map((handle, index) => Math.sign(handle.position.x - doors[index].position.x))).toEqual([1, 1, -1, -1])
    // Le battant de la porte de la chambre, ouvert dans la pièce, et sa poignée des deux côtés.
    const leaf = boxes(shell).find((mesh) => boxOf(mesh).depth === 0.04) as THREE.Mesh
    expect(boxOf(leaf).height).toBeCloseTo(PASSAGE.top - 0.02)
    expect(leaf.position.x).toBeLessThan(REST.corridorSouth)
    expect(boxes(shell).filter((mesh) => boxOf(mesh).width === 0.12 && boxOf(mesh).height === 0.02)).toHaveLength(2)
    // Le mur épais du placard va de la chambre au mur de la télé.
    const closetWall = boxes(shell).find((mesh) => Math.abs(boxOf(mesh).depth - (ROOM.zMin - REST.matouEast - 0.002)) < 1e-9) as THREE.Mesh
    expect(boxOf(closetWall).height).toBe(ROOM.height)
  })

  it('la buanderie : la cage de l’escalier, derrière un mur de 10 cm percé de sa porte sur le sas ; du parquet autour de la trémie', () => {
    const shell = emptyShell()
    laundry(shell)
    const x1 = SAS.north + 0.1
    // Le sol : trois parts de parquet autour du L de l'escalier, inscrites pour les lames de la maison.
    const floors = floorsOf(shell).filter((mesh) => mesh.material === shell.materials.floor)
    expect(floors).toHaveLength(3)
    expect(shell.floors).toHaveLength(3)
    const area = shell.floors.reduce((sum, [a, b, c, d]) => sum + (b - a) * (d - c), 0)
    const hole = (CELLAR_STAIRS.width + 0.09 + 0.09) * (ROOM.xMax - x1 - CELLAR_STAIRS.fromDoor) - (ROOM.xMax - 0.09 - CELLAR_STAIRS.width - x1 - CELLAR_STAIRS.fromDoor - 0.09) * 0.09
    expect(area).toBeLessThan((ROOM.xMax - x1) * (ROOM.zMax - SHELL.shellBack))
    expect(area).toBeGreaterThan((ROOM.xMax - x1) * (ROOM.zMax - SHELL.shellBack) - hole - 1)
    for (const [a] of shell.floors) expect(a).toBeGreaterThanOrEqual(x1)
    // La porte sur le sas, dans le mur de 10 cm (5 mm de retrait de chaque face) : son seuil.
    const thresholds = boxes(shell).filter((mesh) => mesh.material === shell.sill)
    expect(thresholds).toHaveLength(1)
    expect(boxOf(thresholds[0])).toMatchObject({ width: expect.closeTo(0.09), depth: expect.closeTo(SAS.laundry[1] - SAS.laundry[0]) })
    expect(thresholds[0].position.x).toBeCloseTo(SAS.north + 0.05)
    // Ni plinthe ni lambris aux murs : du BA13 blanc ; le plafond de lambris.
    expect(meshes(shell).some((mesh) => mesh.material === shell.materials.skirting)).toBe(false)
    expect(meshes(shell).filter((mesh) => mesh.material === shell.materials.lambris)).toHaveLength(1)
    // L'écart derrière le mur de l'entrée est plein.
    const filler = meshes(shell).at(-1) as THREE.Mesh
    expect(boxOf(filler)).toMatchObject({ width: expect.closeTo(SAS.north - ENTRY.northX), height: ROOM.height, depth: expect.closeTo(SAS.west - SHELL.shellBack) })
  })

  it('l’escalier de la cave en L : marches pleines de pin, trois tournantes, une trémie à lambris vert jusqu’au sol de la cave, un muret de 1 m', () => {
    const shell = emptyShell()
    laundry(shell)
    const all = meshes(shell)
    const rise = CELLAR_STAIRS.drop / CELLAR_STAIRS.risers
    // Les trois marches tournantes, découpées dans le carré du coin.
    const winders = all.filter((mesh) => mesh.geometry.type === 'ExtrudeGeometry' && mesh.material !== shell.materials.worktop)
    expect(winders).toHaveLength(3)
    const pine = winders[0].material
    expect(winders.every((mesh) => mesh.material === pine)).toBe(true)
    expect(winders.map((mesh) => mesh.position.y)).toEqual([4, 5, 6].map((step) => expect.closeTo(-step * rise) as number))
    // Trois marches droites en haut, quatre en bas, et la contremarche sous le bord du sol.
    const treads = boxes(shell).filter((mesh) => mesh.material === pine)
    expect(treads).toHaveLength(8)
    const lowest = Math.min(...treads.map((mesh) => mesh.position.y - boxOf(mesh).height / 2))
    expect(lowest).toBeCloseTo(-(CELLAR_STAIRS.risers - 1) * rise - rise)
    // Les murs de la trémie et le muret : le lambris vert, ses lames de 9 cm mises en mètres de la scène (une image = 90 cm).
    const green = all.filter((mesh) => (mesh.material as THREE.MeshStandardMaterial).color.getHex() === 0x9fb07c)
    expect(green).toHaveLength(7)
    const muret = green.filter((mesh) => boxOf(mesh).height === 1)
    expect(muret).toHaveLength(2)
    for (const piece of muret) expect(piece.position.y).toBe(0.5)
    const uv = green[0].geometry.getAttribute('uv')
    const us = Array.from({ length: uv.count }, (_, index) => uv.getX(index))
    expect(Math.max(...us) - Math.min(...us)).toBeGreaterThan(1)
    // Le dessus du muret reste blanc.
    expect(boxes(shell).filter((mesh) => mesh.material === shell.materials.wall && boxOf(mesh).height === 0.003)).toHaveLength(2)
    // Le sol de la cave, en bas de la descente.
    const cellar = boxes(shell).find((mesh) => mesh.position.y === -CELLAR_STAIRS.drop - 0.01) as THREE.Mesh
    expect(boxOf(cellar).height).toBe(0.02)
  })

  it('dans la buanderie : un plafonnier, une applique sous le bloc de béton, la machine à laver, une étagère, le tableau électrique et le Linky, deux plans de travail, des cartons', () => {
    const shell = emptyShell()
    laundry(shell)
    const all = meshes(shell)
    // Deux ampoules sans nom (elles suivent la lampe la plus proche) : au plafond et sous le bloc de béton (1 m, 15 cm d'épaisseur).
    const bulbs = deep(shell).filter((mesh) => mesh.userData.fixture === true)
    expect(bulbs.map((bulb) => bulb.userData.fixtureName)).toEqual([undefined, undefined])
    // (L'applique de l'escalier est posée avant le plafonnier.)
    expect(bulbs.map((bulb) => worldOf(bulb).y).sort((a, b) => a - b)).toEqual([0.85 - 0.05, ROOM.height - 0.27].map((y) => expect.closeTo(y)))
    const block = boxes(shell).find((mesh) => mesh.material === shell.materials.wall && boxOf(mesh).height === 0.15) as THREE.Mesh
    expect(block.position.y).toBeCloseTo(0.925)
    // La machine à laver : 60 cm de large, 85 de haut, son hublot (anneau et vitre).
    const washer = deep(shell).find((mesh) => mesh.geometry.type === 'BoxGeometry' && boxOf(mesh).width === 0.6 && boxOf(mesh).height === 0.85) as THREE.Mesh
    expect(worldOf(washer).y).toBeCloseTo(0.425)
    expect(deep(shell).filter((mesh) => mesh.geometry.type === 'TorusGeometry' || mesh.geometry.type === 'CircleGeometry')).toHaveLength(2)
    // L'étagère : deux montants et trois tablettes, sous le plan de travail.
    expect(boxes(shell).filter((mesh) => boxOf(mesh).height === 0.95)).toHaveLength(2)
    // Le tableau électrique : trois rangées de dix disjoncteurs (modules et manettes) ; le Linky, vert anis, à sa gauche.
    expect(boxes(shell).filter((mesh) => boxOf(mesh).width === 0.032 && boxOf(mesh).height === 0.08)).toHaveLength(30)
    const panel = boxes(shell).find((mesh) => boxOf(mesh).width === 0.45 && boxOf(mesh).height === 0.75) as THREE.Mesh
    const linky = boxes(shell).find((mesh) => (mesh.material as THREE.MeshStandardMaterial).color.getHex() === 0xc5d64a) as THREE.Mesh
    expect(linky.position.x).toBeLessThan(panel.position.x)
    expect(linky.position.y).toBe(panel.position.y)
    // Les plans de travail, au bois de la cuisine : un bout sur le bloc du placard (à 2 m), le grand découpé, et celui de derrière (à 1 m).
    const tops = all.filter((mesh) => mesh.material === shell.materials.worktop)
    expect(tops).toHaveLength(3)
    expect(tops.map((mesh) => mesh.geometry.type)).toEqual(['BoxGeometry', 'ExtrudeGeometry', 'BoxGeometry'])
    expect(tops[0].position.y).toBeCloseTo(2.02)
    expect(tops[1].position.y).toBeCloseTo(1.04)
    expect(tops[2].position.y).toBeCloseTo(1.02)
    // Leurs coordonnées de texture sont en mètres : sur le dessus, celles de la scène (x, z).
    const uv = tops[2].geometry.getAttribute('uv')
    const position = tops[2].geometry.getAttribute('position')
    const normal = tops[2].geometry.getAttribute('normal')
    const up = Array.from({ length: uv.count }, (_, index) => index).find((index) => normal.getY(index) > 0.5) as number
    expect(uv.getX(up)).toBeCloseTo(position.getX(up) + tops[2].position.x)
    // Trois cartons empilés au fond, chacun avec sa bande de scotch.
    const cartons = boxes(shell).filter((mesh) => (mesh.material as THREE.MeshStandardMaterial).color.getHex() === 0xc9a77a)
    expect(cartons).toHaveLength(3)
    for (const carton of cartons) expect(carton.position.y).toBeGreaterThan(1)
  })

  it('le mur entre la salle de bain et la cuisine : 30 cm, en retrait derrière l’alcôve des WC seulement', () => {
    const shell = emptyShell()
    bathKitchenWall(shell)
    const [south, behind, above, below, north] = meshes(shell)
    expect(shell.group.children).toHaveLength(5)
    const thick = KITCHEN.zMin - ROOM.zMin - 0.002
    expect(boxOf(south).depth).toBeCloseTo(thick)
    expect(boxOf(north).depth).toBeCloseTo(thick)
    expect(boxOf(behind).depth).toBeCloseTo(thick - WC_ALCOVE.depth)
    expect(behind.position.x).toBeCloseTo(WC_ALCOVE.x)
    // Au-dessus et en dessous de l'alcôve, le mur est plein.
    expect(above.position.y + boxOf(above).height / 2).toBeCloseTo(ROOM.height)
    expect(above.position.y - boxOf(above).height / 2).toBeCloseTo(WC_ALCOVE.bottom + WC_ALCOVE.height)
    expect(boxOf(below).height).toBe(WC_ALCOVE.bottom)
    expect(boxOf(below).depth).toBe(WC_ALCOVE.depth)
    // D'un bout à l'autre du mur.
    expect(south.position.x - boxOf(south).width / 2).toBeCloseTo(KITCHEN.xMin + 0.001)
    expect(north.position.x + boxOf(north).width / 2).toBeCloseTo(ROOM.xMax - 0.001)
  })
})
