import * as THREE from 'three'
import { stubCanvasContext } from '@/test/canvas'
import { armchair, coffeeTable, diningChair, fridge, sofa, strawChair } from './furniture'
import { livingMaterials } from './materials'

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const meshes: THREE.Mesh[] = []
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh)
  })
  return meshes
}

const sizeOf = (mesh: THREE.Mesh) => (mesh.geometry as THREE.BoxGeometry).parameters
const colorsOf = (root: THREE.Object3D): number[] => meshesOf(root).map((mesh) => (mesh.material as THREE.MeshStandardMaterial).color.getHex())

describe('le séjour', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  it('le canapé d’angle : un corps de 2,20 m, une méridienne devant, deux coussins orange et un rouge', () => {
    const m = livingMaterials()
    const group = sofa(m)
    const meshes = meshesOf(group)
    expect(sizeOf(meshes[0]).width).toBe(2.2)
    const pillows = meshes.filter((mesh) => mesh.material !== m.sofa)
    expect(pillows.map((pillow) => pillow.material)).toEqual([m.orange, m.orange, m.red])
    for (const pillow of pillows) expect(pillow.parent?.position.y).toBe(0.74)
    // La méridienne dépasse de 90 cm devant l'assise, du côté +x ; son coussin déborde encore de quelques centimètres.
    const box = new THREE.Box3().setFromObject(group)
    expect(box.max.z).toBeGreaterThanOrEqual(0.44 + 0.9)
    expect(box.max.z).toBeLessThan(0.44 + 0.9 + 0.1)
    expect(box.min.x).toBeCloseTo(-1.1)
    expect(box.max.x).toBeCloseTo(1.1)
    const chaise = meshes.find((mesh) => sizeOf(mesh).depth === 0.9) as THREE.Mesh
    expect(chaise.position.x).toBeCloseTo(1.1 - 0.375)
  })

  it('la table basse : six planches de vieux bois dans un cadre d’acier, quatre pieds en U, une étagère à claire-voie, et un portable ouvert dessus (quatre pièces de plus)', () => {
    const m = livingMaterials()
    const table = coffeeTable(m)
    const meshes = meshesOf(table)
    expect(meshes).toHaveLength(49)
    // Le portable : marqué pour la vue Matrix (blanc plein) et pour son trait WiFi, posé sur le plateau (dessus à 44,5 cm), l'écran incliné vers l'arrière.
    const laptop = table.children.find((child) => child.userData.laptop === true) as THREE.Group
    expect(laptop.userData.solid).toBe(true)
    expect(laptop.position.y).toBeCloseTo(0.445)
    expect(laptop.children[laptop.children.length - 1].rotation.x).toBeLessThan(0)
    const planks = meshes.filter((mesh) => mesh.material === m.woodOld)
    expect(planks).toHaveLength(6)
    for (const plank of planks) expect([plank.position.y, sizeOf(plank).width]).toEqual([0.434, 1.24])
    // Les nœuds, à plat juste au-dessus des planches.
    const knots = meshes.filter((mesh) => mesh.material === m.woodDark && mesh.geometry.type === 'CylinderGeometry')
    expect(knots).toHaveLength(14)
    for (const knot of knots) expect([knot.position.y, knot.scale.x > 1]).toEqual([0.4445, true])
    const legs = meshes.filter((mesh) => mesh.material === m.metal && sizeOf(mesh).height === 0.41)
    expect(legs).toHaveLength(8)
    // La branche de coin penche vers l'intérieur, l'autre est droite.
    const slanted = legs.filter((leg) => leg.rotation.z !== 0)
    expect(slanted).toHaveLength(4)
    for (const leg of slanted) expect(Math.sign(leg.rotation.z)).toBe(-Math.sign(leg.position.x))
    expect(meshes.filter((mesh) => mesh.material === m.woodDark && sizeOf(mesh).depth === 0.078)).toHaveLength(5)
  })

  it('le fauteuil colonial : cuir sur bois sombre, dossier incliné, deux accoudoirs en boucle symétriques', () => {
    const m = livingMaterials()
    const group = armchair(m)
    const meshes = meshesOf(group)
    expect(meshes.filter((mesh) => mesh.material === m.leather)).toHaveLength(2)
    expect(meshes.filter((mesh) => mesh.material !== m.leather && mesh.material !== m.woodDark)).toHaveLength(0)
    const loops = meshes.filter((mesh) => mesh.geometry.type === 'TorusGeometry')
    expect(loops.map((loop) => loop.position.toArray())).toEqual([
      [-0.33, 0.33, 0.17],
      [0.33, 0.33, 0.17],
    ])
    const back = group.children.find((child) => child.type === 'Group') as THREE.Group
    expect(back.rotation.x).toBe(-0.28)
    expect(back.children).toHaveLength(3)
  })
})

describe('strawChair', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  it('une chaise paillée en bois foncé : assise à 45 cm, quatre pieds d’aplomb, dossier à trois barreaux en éventail', () => {
    const m = livingMaterials()
    const chair = strawChair(m)
    const meshes = meshesOf(chair)
    const straw = meshes.filter((mesh) => mesh.geometry.type === 'ConeGeometry')
    expect(straw).toHaveLength(1)
    expect(straw[0].position.y).toBeCloseTo(0.462)
    // Tout le reste est du même bois, sauf la paille et son fond.
    expect(meshes.filter((mesh) => mesh.material === m.woodDark)).toHaveLength(meshes.length - 2)
    const legs = meshes.filter((mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.height === 0.45)
    expect(legs.map((leg) => [leg.position.x, leg.position.z])).toEqual([
      [-0.195, 0.185],
      [-0.195, -0.185],
      [0.195, 0.185],
      [0.195, -0.185],
    ])
    const fan = meshes.filter((mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.height === 0.22)
    expect(fan.map((bar) => bar.rotation.z)).toEqual([0.2, -0, -0.2])
    // Le haut du dossier : la traverse à chapeau.
    const box = new THREE.Box3().setFromObject(chair)
    expect(box.max.y).toBeGreaterThan(0.9)
    expect(box.max.y).toBeLessThan(1)
    expect(box.min.y).toBeCloseTo(0)
  })
})

describe('les réglages des meubles', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  it('sans matériaux donnés, chaque meuble se fait les siens', () => {
    for (const build of [sofa, coffeeTable, armchair, strawChair, diningChair, fridge]) expect(meshesOf(build()).length).toBeGreaterThan(0)
  })

  it('une couleur change la teinte du meuble seul', () => {
    for (const build of [sofa, armchair, strawChair, diningChair]) expect(colorsOf(build(livingMaterials(), { color: 0x123456 }))).toContain(0x123456)
  })

  it('la table basse sans portable, et la chaise dans un autre tissu', () => {
    expect(meshesOf(coffeeTable(livingMaterials(), { laptopOn: false }))).toHaveLength(45)
    const material = new THREE.MeshStandardMaterial()
    expect(meshesOf(diningChair(livingMaterials(), { material }))[0].material).toBe(material)
  })

  it('le frigo : marqué, et autant d’aimants que demandé', () => {
    expect(fridge().userData).toEqual({ fridge: true, solid: true, lib: true })
    expect(fridge().children).toHaveLength(20)
    expect(fridge(livingMaterials(), { magnets: 3, seed: 7 }).children).toHaveLength(5)
  })
})
