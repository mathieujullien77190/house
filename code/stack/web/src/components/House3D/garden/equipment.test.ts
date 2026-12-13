import * as THREE from 'three'
import { UNITS_PER_METER } from '@/components/Lights/constants'
import { stubCanvasContext } from '@/test/canvas'
import { BASE, CAGE_CAMERA, GARDEN_CAMERA, INNER_CAGE_CAMERA, MAST, OUTER_WALL, REST, ROOM, SAS } from '@/components/House3D/constants'
import { gardenMaterials } from '@/components/House3D/materials'
import { DECK, GRASS, HEDGE, LOT, LOW, PANEL, PATH_DROP, PATH_STRIP, TERRACE } from './constants'
import { bins, deck, gardenCamera, gardenTable, heatPump, powerLine, upturnedBin } from './equipment'
import { SITE } from './layout'
import type { PerchMark } from './perches'
import { gardenX, gardenZ, planOf } from './plan'

const built = (build: (group: THREE.Group, m: ReturnType<typeof gardenMaterials>) => void) => {
  const group = new THREE.Group()
  const m = gardenMaterials()
  build(group, m)
  // (Les repères des oiseaux, des objets vides, sont à part.)
  const children = group.children.filter((child) => child.userData.birdPerch === undefined)
  return { children, meshes: children as THREE.Mesh[], marks: marksOf(group), m }
}

const marksOf = (group: THREE.Object3D) => group.children.flatMap((child) => (child.userData.birdPerch ? [child.userData.birdPerch as PerchMark] : []))

const sizeOf = (object: THREE.Object3D) => ((object as THREE.Mesh).geometry as THREE.BoxGeometry).parameters
const colorOf = (mesh: THREE.Mesh) => (mesh.material as THREE.MeshStandardMaterial).color.getHex()

beforeEach(() => {
  stubCanvasContext(null)
})

describe('bins', () => {
  it('quatre poubelles à deux roues, en rang contre la haie de l’est : trois grises, une verte ; la jaune voisine de la verte 20 cm plus basse', () => {
    const { meshes, marks, m } = built(bins)
    expect(meshes).toHaveLength(16)
    // Les oiseaux se posent sur chaque couvercle.
    expect(marks).toHaveLength(4)
    expect(marks.every((mark) => mark.radius === 0 && mark.to[2] - mark.from[2] > 0.39)).toBe(true)
    const wheels = meshes.filter((mesh) => mesh.geometry.type === 'CylinderGeometry')
    expect(wheels).toHaveLength(8)
    expect(wheels.every((wheel) => wheel.material === m.iron && wheel.position.y === 0.09)).toBe(true)
    const bodies = meshes.filter((mesh) => sizeOf(mesh).width === 0.56)
    expect(bodies).toHaveLength(4)
    expect(bodies.map((body) => sizeOf(body).height)).toEqual([0.9, 0.9, 0.7, 0.9])
    // Toutes partent de 10 cm du sol ; chaque couvercle est posé sur la sienne.
    for (const body of bodies) expect(body.position.y - sizeOf(body).height / 2).toBeCloseTo(0.1)
    // Les trois grises partagent leur matériau ; la verte a le sien.
    expect(new Set(bodies.map((body) => body.material)).size).toBe(2)
    expect(bodies.map(colorOf)).toEqual([0x7f8388, 0x7f8388, 0x7f8388, 0x2c3a33])
    // Les couvercles : marron, jaune, jaune, vert.
    const lids = meshes.filter((mesh) => sizeOf(mesh).height === 0.06)
    expect(lids.map(colorOf)).toEqual([0x7a5540, 0xe6cf3a, 0xe6cf3a, 0x2c3a33])
    lids.forEach((lid, index) => expect(lid.position.y).toBeCloseTo(0.13 + sizeOf(bodies[index]).height))
    // En rang d'est en ouest, tous les 62 cm, à 1,16 m de la façade.
    expect(bodies.every((body) => body.position.x === SITE.binX)).toBe(true)
    expect(bodies.map((body) => body.position.z)).toEqual([0, 1, 2, 3].map((index) => SITE.binEnd - index * 0.62))
  })
})

describe('gardenTable', () => {
  it('la table blanche ovale sur ses quatre pieds, et quatre chaises tournées vers elle, dans un seul groupe', () => {
    const group = new THREE.Group()
    gardenTable(group, new THREE.Vector3(-14, 0, 2))
    expect(group.children).toHaveLength(1)
    const [set] = group.children
    expect(set.type).toBe('Group')
    // Les oiseaux ne s'y posent pas : aucun repère.
    expect(marksOf(set)).toEqual([])
    const meshes = set.children.filter((child) => child.userData.birdPerch === undefined)
    expect(meshes).toHaveLength(9)
    const [top, ...rest] = meshes as THREE.Mesh[]
    expect(top.geometry.type).toBe('CylinderGeometry')
    expect(top.scale.z).toBe(1.5)
    // Le plateau est au milieu du groupe : c'est le groupe qui est placé et tourné.
    expect(top.position.toArray()).toEqual([0, 0.72, 0])
    const legs = rest.slice(0, 4)
    expect(legs.every((leg) => sizeOf(leg).height === 0.7 && leg.position.y === 0.35)).toBe(true)
    const chairs = rest.slice(4)
    expect(chairs.every((chair) => chair.type === 'Group' && chair.children.length === 8)).toBe(true)
    expect(chairs.map((chair) => chair.rotation.y)).toEqual([0, Math.PI, Math.PI / 2, -Math.PI / 2])
    // Chaque chaise regarde la table : son devant (+z, tourné) pointe vers elle.
    for (const chair of chairs) {
      const front = new THREE.Vector3(0, 0, 1).applyEuler(chair.rotation)
      const toTable = new THREE.Vector3(top.position.x - chair.position.x, 0, top.position.z - chair.position.z).normalize()
      expect(front.distanceTo(toTable)).toBeCloseTo(0)
    }
    // Tout est du même plastique blanc.
    const materials = new Set<THREE.Material | THREE.Material[]>()
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) materials.add((child as THREE.Mesh).material)
    })
    expect(materials.size).toBe(1)
  })

  it('rapprochée de la haie de l’arc, puis de 70 cm vers l’arbre donné ; son grand axe suit la haie', () => {
    const place = (toward: THREE.Vector3): THREE.Object3D => {
      const group = new THREE.Group()
      gardenTable(group, toward)
      return group.children[0]
    }
    // Son ancienne place, sur la pelouse devant la chambre de Matou.
    const [baseX, baseZ] = [SITE.house[0] - TERRACE - 3, REST.west + 2.95 - 0.76]
    const [planX, planY] = planOf(baseX, baseZ)
    const away = Math.hypot(planX - LOT.centerX, planY - LOT.centerY)
    // Un mètre plus loin du centre du terrain, sur le même rayon : vers la haie.
    const reach = (away + UNITS_PER_METER) / away
    const hedge = new THREE.Vector3(gardenX(LOT.centerY + (planY - LOT.centerY) * reach), 0, gardenZ(LOT.centerX + (planX - LOT.centerX) * reach))
    const [west, east] = [new THREE.Vector3(hedge.x, 0, hedge.z - 5), new THREE.Vector3(hedge.x, 0, hedge.z + 5)]
    const [toWest, toEast] = [place(west), place(east)]
    expect(toWest.position.distanceTo(hedge)).toBeCloseTo(0.7)
    expect(toWest.position.z).toBeCloseTo(hedge.z - 0.7)
    expect(toEast.position.z).toBeCloseTo(hedge.z + 0.7)
    expect(toWest.position.y).toBe(0)
    // Tournée, pareil quel que soit l'arbre visé : son grand axe (z, étiré d'une fois et demie) est perpendiculaire au rayon du terrain.
    expect(toWest.rotation.y).toBe(toEast.rotation.y)
    expect(Math.abs(toWest.rotation.y)).toBeGreaterThan(0.2)
    const axis = new THREE.Vector3(0, 0, 1).applyEuler(toWest.rotation)
    const radial = new THREE.Vector3(-(planY - LOT.centerY), 0, planX - LOT.centerX).normalize()
    expect(axis.dot(radial)).toBeCloseTo(0)
  })
})

describe('heatPump', () => {
  it('le caisson blanc sur deux plots, sa grille ronde en façade, sur une dalle dans l’angle du sas', () => {
    const { meshes, m } = built(heatPump)
    // La dalle, puis le groupe extérieur : un seul objet (caisson, plots, grille).
    expect(meshes).toHaveLength(2)
    const [slab, unit] = meshes
    expect(unit.type).toBe('Group')
    // Marqué : blanc plein en vue Matrix, cible du trait de la box, porteur de l'étiquette du dehors.
    expect(unit.userData).toMatchObject({ solid: true, heatPump: true, temperatureId: 'outside' })
    const [body, footOne, footTwo, grille] = unit.children as THREE.Mesh[]
    expect(unit.children).toHaveLength(4)
    unit.updateMatrixWorld(true)
    const at = (object: THREE.Object3D) => object.getWorldPosition(new THREE.Vector3())
    // La dalle : du mur du sas au nu du soubassement, sans dépasser de la maison.
    expect(slab.material).toBe(m.concrete)
    const slabBox = new THREE.Box3().setFromObject(slab)
    expect(slabBox.min.x).toBeCloseTo(SAS.north + OUTER_WALL - 0.05)
    expect(slabBox.min.z).toBeCloseTo(SITE.house[3] - BASE.setback - 0.03)
    expect(slabBox.max.x).toBeCloseTo(SITE.house[1] - BASE.setback)
    expect(slabBox.max.z).toBeCloseTo(SAS.east + OUTER_WALL - BASE.setback)
    expect(slabBox.max.y).toBeCloseTo(0.12)
    // Le caisson, sur ses plots, eux-mêmes sur la dalle.
    expect(sizeOf(body)).toMatchObject({ width: 0.85, height: 0.6, depth: 0.33 })
    expect(at(body).x).toBeCloseTo(SAS.north + OUTER_WALL + 1.25)
    expect(at(body).z).toBeCloseTo(ROOM.zMax + OUTER_WALL + 0.3)
    expect([footOne.material, footTwo.material]).toEqual([m.iron, m.iron])
    expect(at(footOne).y - 0.04).toBeCloseTo(0.12)
    expect(at(footOne).y + 0.04).toBeCloseTo(at(body).y - 0.3)
    expect(at(footOne).x).toBeCloseTo(at(body).x - 0.28)
    expect(at(footTwo).x).toBeCloseTo(at(body).x + 0.28)
    // La grille : un disque debout, sur la façade du caisson.
    expect(grille.geometry.type).toBe('CylinderGeometry')
    expect(grille.rotation.x).toBeCloseTo(Math.PI / 2)
    expect(at(grille).z).toBeCloseTo(at(body).z + 0.33 / 2 + 0.005)
  })
})

describe('deck', () => {
  it('des rangées de lattes d’ipé de 3 m aux joints décalés, en un seul maillage, du mur de la maison à la haie, coupées autour du carré de l’arbre', () => {
    const { children } = built(deck)
    expect(children).toHaveLength(20)
    const slats = children[2] as THREE.InstancedMesh
    expect(slats.isInstancedMesh).toBe(true)
    // Un brun moyen, uni : sans image.
    expect(colorOf(slats as unknown as THREE.Mesh)).toBe(0x9a714f)
    expect((slats.material as THREE.MeshStandardMaterial).map).toBeNull()
    // Les rangées : ce qui tient entre le nu du soubassement de la maison et la haie du fond, à 14 cm la latte et 1 cm d'écart, ajustées pour que la dernière touche la haie.
    const from = SITE.house[1] - BASE.setback + 0.005
    const end = gardenX(HEDGE.north) - HEDGE.thickness / 2 - 0.005
    const count = Math.round((end - from + 0.01) / 0.15)
    const wide = (end - from + 0.01) / count - 0.01
    const bounds = new THREE.Box3().setFromObject(slats)
    expect(bounds.min.x).toBeCloseTo(from)
    expect(bounds.max.x).toBeCloseTo(end)
    const matrix = new THREE.Matrix4()
    const position = new THREE.Vector3()
    const scale = new THREE.Vector3()
    const rows = new Map<number, [number, number][]>()
    for (let index = 0; index < slats.count; index += 1) {
      slats.getMatrixAt(index, matrix)
      matrix.decompose(position, new THREE.Quaternion(), scale)
      // Le dessus de chaque latte est au niveau de la terrasse ; aucune ne dépasse 3 m.
      expect(position.y + DECK.thick / 2).toBeCloseTo(DECK.top)
      expect(scale.z).toBeLessThanOrEqual(3 + 1e-9)
      const row = Math.round((position.x - from - wide / 2) / (wide + 0.01))
      rows.set(row, [...(rows.get(row) ?? []), [position.z + scale.z / 2, position.z - scale.z / 2]])
    }
    expect(rows.size).toBe(count)
    const near = SITE.cageZ1 - 0.4
    const far = near - DECK.long
    const nookNear = SAS.east + OUTER_WALL - BASE.setback - 0.025
    const nookRows = Math.floor((SITE.cageX1 - 0.025 - from + 0.01) / (wide + 0.01))
    expect(nookRows).toBeGreaterThan(0)
    const tree = (row: number) => Math.abs(from + wide / 2 + row * (wide + 0.01) - SITE.treeX) < 0.5 + wide / 2
    const jointsOf = (row: number) => (rows.get(row) as [number, number][]).map(([, to]) => to).filter((to) => to > far + 1e-6)
    for (const [row, pieces] of rows) {
      const top = Math.max(...pieces.map(([at]) => at))
      // Les rangées de devant la cage vont jusqu'au bout de la dalle de la pompe à chaleur, les autres s'arrêtent à la rive côté cage.
      expect(top).toBeCloseTo(row < nookRows ? nookNear : near - 0.025)
      expect(Math.min(...pieces.map(([, to]) => to))).toBeCloseTo(far)
      // Bout à bout, 4 mm de jour aux joints ; un carré d'1 m laissé à l'arbre.
      const covered = pieces.reduce((sum, [at, to]) => sum + at - to, 0)
      const gaps = (pieces.length - 1 - (tree(row) ? 1 : 0)) * 0.004
      expect(covered + gaps).toBeCloseTo(top - far - (tree(row) ? 1 : 0))
    }
    expect([...rows.keys()].filter(tree).length).toBeGreaterThanOrEqual(7)
    // Les joints d'une rangée à la suivante se décalent d'un tiers de latte (1 m) ; tous les trois rangs, les mêmes.
    const row = [...rows.keys()].find((index) => index >= nookRows && !tree(index) && !tree(index + 1) && !tree(index + 2) && !tree(index + 3) && index + 3 < count) as number
    const [a, b, c, d] = [row, row + 1, row + 2, row + 3].map(jointsOf)
    expect(a).not.toEqual(b)
    expect(b).not.toEqual(c)
    expect(d).toEqual(a)
  })

  it('les bords de la terrasse : planches de rive jusqu’au béton bas, une planche de 14 cm en onglet tout autour, une marche vers la maison, le bac de l’arbre', () => {
    const { children, m } = built(deck)
    const slats = children[2] as THREE.InstancedMesh
    // Six planches de rive (le coin de devant la cage compris), du béton bas de derrière la maison au dessus des lattes, dans le même bois.
    const rim = children.slice(3, 9) as THREE.Mesh[]
    for (const board of rim) {
      expect(board.material).toBe(slats.material)
      expect(board.position.y - sizeOf(board).height / 2).toBeCloseTo(-LOW)
      expect(board.position.y + sizeOf(board).height / 2).toBeCloseTo(DECK.top)
      expect(Math.min(sizeOf(board).width, sizeOf(board).depth)).toBeCloseTo(0.025)
    }
    // La planche du tour : six morceaux extrudés, 3 mm au-dessus des lattes, de 14 cm de large.
    const frame = children.slice(9, 15) as THREE.Mesh[]
    for (const piece of frame) {
      expect(piece.geometry.type).toBe('ExtrudeGeometry')
      piece.geometry.computeBoundingBox()
      const box = piece.geometry.boundingBox as THREE.Box3
      expect(box.max.y).toBeCloseTo(DECK.top + 0.003)
      expect(box.min.y).toBeCloseTo(DECK.top - DECK.thick)
      expect(Math.min(box.max.x - box.min.x, box.max.z - box.min.z)).toBeCloseTo(0.14)
    }
    // La marche : un bloc et trois lattes, son dessus à mi-hauteur entre le béton bas et la terrasse, contre le bord du côté de la maison.
    const step = children[15] as THREE.Mesh
    expect(sizeOf(step).depth).toBeCloseTo(0.3)
    expect(step.position.y - sizeOf(step).height / 2).toBeCloseTo(-LOW)
    const treads = children.slice(16, 19) as THREE.Mesh[]
    for (const tread of treads) expect(tread.position.y + DECK.thick / 2).toBeCloseTo((DECK.top - LOW) / 2)
    expect(treads[0].position.z + sizeOf(treads[0]).depth / 2).toBeCloseTo(SITE.cageZ1 - 0.4 - DECK.long - 0.025)
    expect(sizeOf(step).width).toBeCloseTo(SITE.stepLine + TERRACE + BASE.setback - (SITE.house[1] - BASE.setback + 0.005))
    // Le bac de l'arbre : quatre planches de douglas à la hauteur du long bac des fougères, de la terre dedans.
    const planter = children[19]
    planter.updateMatrixWorld(true)
    expect([planter.position.x, planter.position.z]).toEqual([SITE.treeX, SITE.treeZ])
    const parts = planter.children as THREE.Mesh[]
    const pot = parts.slice(0, 4)
    for (const board of pot) {
      expect(board.material).toBe(m.post)
      expect(board.getWorldPosition(new THREE.Vector3()).y + sizeOf(board).height / 2).toBeCloseTo(GRASS + 0.225)
    }
    const soil = parts[4]
    expect(soil.material).toBe(m.soil)
    expect(soil.getWorldPosition(new THREE.Vector3()).toArray()).toEqual([SITE.treeX, GRASS + 0.195, SITE.treeZ].map((at) => expect.closeTo(at)))
    expect(sizeOf(soil)).toMatchObject({ width: 1, depth: 1 })
  })

  it('une bande de béton de 30 cm longe le pied de la haie du fond, de la terrasse à la haie de l’ouest, 5 cm au-dessus de l’herbe', () => {
    const { children, m } = built(deck)
    const strip = children[0] as THREE.Mesh
    expect(strip.material).toBe(m.concrete)
    expect(sizeOf(strip)).toMatchObject({ width: 0.3, height: 0.1 })
    expect(strip.position.y + sizeOf(strip).height / 2).toBeCloseTo(GRASS + 0.05)
    // Elle touche la haie par un bord, le bois de la terrasse par l'autre.
    expect(strip.position.x + 0.15).toBeCloseTo(gardenX(HEDGE.north) - HEDGE.thickness / 2)
    const west = strip.position.z - sizeOf(strip).depth / 2
    expect(west).toBeCloseTo(gardenZ(HEDGE.west) + HEDGE.thickness / 2)
    expect(strip.position.z + sizeOf(strip).depth / 2).toBeCloseTo(SITE.cageZ1 - 0.4 - DECK.long)
  })

  it('une bande de béton de 50 cm traverse l’herbe, du bout de la bande derrière la maison à celle de la haie du fond', () => {
    const { children, m } = built(deck)
    const path = children[1] as THREE.Mesh
    expect(path.material).toBe(m.concrete)
    expect(sizeOf(path)).toMatchObject({ depth: PATH_STRIP.wide, height: 0.1 })
    expect(path.position.z - PATH_STRIP.wide / 2).toBeCloseTo(SITE.house[2] - TERRACE + PATH_STRIP.from)
    // Du muret de la bande derrière la maison jusqu'à la bande de la haie (qui fait 30 cm).
    const bounds = new THREE.Box3().setFromObject(path)
    expect(bounds.min.x).toBeCloseTo(SITE.stepLine + TERRACE + BASE.setback + 0.12)
    expect(bounds.max.x).toBeCloseTo(gardenX(HEDGE.north) - HEDGE.thickness / 2 - 0.3)
    expect(path.position.y + sizeOf(path).height / 2).toBeCloseTo(GRASS + 0.05)
  })
})

describe('powerLine', () => {
  it('un poteau de bois sur le trottoir, et le câble qui pend jusqu’au sommet du poteau d’acier du sas', () => {
    const group = new THREE.Group()
    powerLine(group)
    const meshes = group.children.filter((child) => child.userData.birdPerch === undefined)
    expect(meshes).toHaveLength(3)
    const [pole, arm, cable] = meshes as THREE.Mesh[]
    // Les oiseaux se posent sur le câble, d'un bout à l'autre.
    const marks = marksOf(group)
    expect(marks).toHaveLength(16)
    expect(marks.every((mark) => mark.wire && mark.radius === 0.012)).toBe(true)
    expect(marks[0].from[0]).toBe(pole.position.x)
    expect(marks[15].to[0]).toBeCloseTo(MAST.x)
    expect((pole.geometry as THREE.CylinderGeometry).parameters.height).toBe(7.5)
    // Son pied est sur le trottoir, au niveau du portillon (51 cm sous le terrain, comme son chemin).
    const foot = pole.position.y - 3.75
    expect(foot).toBeCloseTo(-0.008 - PATH_DROP)
    expect(arm.material).toBe(pole.material)
    expect(arm.position.y).toBeCloseTo(foot + 7.5 - 0.35)
    // Il est dans la rue, au milieu du trottoir : à 50 cm de son bord intérieur (8,4 unités au-delà de l'axe de la haie), dans la direction du point (600, 880) du plan.
    const [planX, planY] = planOf(pole.position.x, pole.position.z)
    expect(Math.hypot(planX - LOT.centerX, planY - LOT.centerY)).toBeCloseTo(HEDGE.radius + 8.4 + 0.5 * UNITS_PER_METER)
    expect(Math.atan2(planY - LOT.centerY, planX - LOT.centerX)).toBeCloseTo(Math.atan2(880 - LOT.centerY, 600 - LOT.centerX))
    const curve = (cable.geometry as THREE.TubeGeometry).parameters.path as THREE.CatmullRomCurve3
    expect(curve.points).toHaveLength(17)
    const first = curve.points[0]
    const last = curve.points[16]
    expect(first.x).toBe(pole.position.x)
    expect(first.z).toBe(pole.position.z)
    expect(first.y).toBeCloseTo(foot + 7.2)
    // Le sommet du poteau d'acier, dans le repère du jardin (plus bas que le sol de la maison).
    expect(last.x).toBeCloseTo(MAST.x)
    expect(last.y).toBeCloseTo(MAST.from + MAST.tall + BASE.rise)
    expect(last.z).toBeCloseTo(MAST.z)
    // Au milieu, le câble pend de 90 cm sous la ligne droite.
    expect(curve.points[8].y).toBeCloseTo((first.y + last.y) / 2 - 0.9)
  })
})

describe('gardenCamera', () => {
  it('trois Reolink : celle du salon de jardin, celle du coin de la cage, celle posée dans la cage, marquées du nom de la vraie caméra', () => {
    const group = new THREE.Group()
    gardenCamera(group)
    expect(group.children.map((child) => child.userData.camera)).toEqual([GARDEN_CAMERA, CAGE_CAMERA, INNER_CAGE_CAMERA])
    const [outside, corner, inside] = group.children
    // Dehors, à 1 m de l'herbe, devant le grand côté grillagé ; elle regarde le jardin (vers l'ouest, vers le bas).
    expect(outside.position.y).toBeCloseTo(GRASS + 1)
    expect(outside.position.z).toBeLessThan(SITE.cageZ1)
    const outward = new THREE.Vector3(0, 0, 1).applyQuaternion(outside.quaternion)
    expect(outward.z).toBeLessThan(-0.8)
    expect(outward.y).toBeLessThan(0)
    // Au coin de la cage, à 50 cm du sol, un panneau plus loin du coin qu'avant ; elle regarde vers les poubelles (vers le sud).
    expect(corner.position.y).toBe(0.5)
    expect(corner.position.z).toBeCloseTo(SITE.cageZ1 + 0.14 + PANEL)
    expect(corner.position.x).toBeLessThan(SITE.cageX2)
    const toBins = new THREE.Vector3(0, 0, 1).applyQuaternion(corner.quaternion)
    expect(toBins.x).toBeLessThan(-0.8)
    // Dans la cage, sur le pan plein à côté de la porte intérieure, à 70 cm du sol ; elle regarde droit devant elle, vers le fond (vers le nord).
    expect(inside.position.toArray()).toEqual([SITE.backX + 0.08, 0.7, SITE.cageZ2 - PANEL / 2])
    const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(inside.quaternion)
    expect(ahead.x).toBeCloseTo(1)
    expect(ahead.z).toBeCloseTo(0)
  })
})

describe('upturnedBin', () => {
  it('une poubelle grise retournée sur la terre : son corps debout au sol, ses deux roulettes en l’air, à l’endroit voulu', () => {
    const { children, m } = built((group, materials) => upturnedBin(group, materials, new THREE.Vector3(1, GRASS, 2)))
    expect(children).toHaveLength(1)
    const bin = children[0]
    expect(bin.position.toArray()).toEqual([1, GRASS, 2])
    const [body, ...wheels] = bin.children as THREE.Mesh[]
    expect(sizeOf(body)).toMatchObject({ width: 0.68, height: 1.08, depth: 0.6 })
    expect(colorOf(body)).toBe(0x7f8388)
    // Sans couvercle : un seul pavé gris et deux roulettes de fer, en haut (le bac est retourné).
    expect(wheels).toHaveLength(2)
    expect(wheels.every((wheel) => wheel.material === m.iron && wheel.position.y > 0.9)).toBe(true)
    expect(wheels.map((wheel) => wheel.position.z)).toEqual([-0.25, 0.25])
  })
})
