import * as THREE from 'three'
import { stubCanvasContext } from '@/test/canvas'
import { raisedBed, rebarTunnel, TRELLIS_BED, trellisBed } from './beds'
import { forkFeeder, gardenTableSet, loungeMaterials, loungeSeat, loungeTable, pallet, stump, waterTank, wheelieBin } from './garden'
import { treeBox } from './deck'
import { downpipe, entryLantern, heatPumpUnit } from './house'
import { barCorner, cornerTray, cuttingBoard, kettle, kettleHandle, microwave, toaster, wifiExtender } from './kitchen'
import { darkSteel, faceted, mirrorGlass, nightCurtain, oldBrass, whitePaint } from './materials'
import { facing } from './primitives'
import { cherryTrunk } from './trees'
import { reolinkCamera } from './reolink'

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const meshes: THREE.Mesh[] = []
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh)
  })
  return meshes
}
const colorsOf = (root: THREE.Object3D): number[] => meshesOf(root).map((mesh) => (mesh.material as THREE.MeshStandardMaterial).color.getHex())
const sizeOf = (root: THREE.Object3D): THREE.Vector3 => new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3())

beforeEach(() => {
  stubCanvasContext(null)
})

describe('les objets de la maison', () => {
  it('la caméra : quatre pièces autour de sa rotule, l’objectif vers +z', () => {
    expect(reolinkCamera().children).toHaveLength(4)
    expect(colorsOf(reolinkCamera({ color: 0x112233 }))).toContain(0x112233)
  })

  it('la lanterne a son ampoule, la descente d’eau sa hauteur, la pompe à chaleur ses marques', () => {
    expect(entryLantern().children.length).toBeGreaterThan(8)
    expect(sizeOf(downpipe({ top: 3 })).y).toBeGreaterThan(sizeOf(downpipe()).y)
    expect(heatPumpUnit().userData).toEqual({ solid: true, heatPump: true, temperatureId: 'outside', lib: true })
  })

  it('la lanterne : des vitres transparentes et une ampoule sans culot, qui ne les remplit pas', () => {
    const meshes = meshesOf(entryLantern())
    const glass = meshes.map((mesh) => mesh.material as THREE.MeshStandardMaterial).filter((material) => material.transparent)
    expect(glass.map((material) => [material.opacity, material.depthWrite, material.side])).toEqual([[0.18, false, THREE.DoubleSide]])
    const bulb = meshes.find((mesh) => mesh.userData.fixture === true)!
    expect(bulb.userData.lib).toBe(true)
    expect(bulb.children).toHaveLength(0)
  })

  it('les matières partagées', () => {
    expect(faceted(0x112233, 0.5).flatShading).toBe(true)
    expect(oldBrass().color.getHex()).toBe(0xb08d3a)
    expect(mirrorGlass().metalness).toBe(0.8)
    expect([whitePaint(), darkSteel(), nightCurtain()].map((material) => material.color.getHex())).toEqual([0xf4f4f1, 0x1a1c1f, 0x1b2848])
  })

  it('tourner un meuble, et trouver le pied de la fourche d’un cerisier', () => {
    expect(facing(new THREE.Group(), 1, 0).rotation.y).toBeCloseTo(Math.PI / 2)
    expect(cherryTrunk(7).y).toBeGreaterThan(0.5)
  })
})

describe('la cuisine', () => {
  it('le répéteur est marqué ; les autres objets sont posés sur leur origine', () => {
    expect(wifiExtender().userData).toEqual({ wifiExtender: true, solid: true, lib: true })
    for (const object of [microwave(), toaster(), toaster({ color: 0x112233 }), kettle(), kettleHandle(), cuttingBoard(), cornerTray(), barCorner()]) {
      expect(meshesOf(object).length).toBeGreaterThan(0)
      expect(new THREE.Box3().setFromObject(object).min.y).toBeGreaterThan(-0.01)
    }
    expect(colorsOf(toaster({ color: 0x112233 }))).toContain(0x112233)
  })
})

describe('le jardin', () => {
  it('une seule poubelle : debout avec son couvercle, ou retournée sans, à la taille voulue', () => {
    const standing = wheelieBin()
    expect(standing.children).toHaveLength(4)
    expect(standing.children[2].position.y).toBe(0.09)
    const upturned = wheelieBin({ upturned: true, tall: 1.08 })
    expect(upturned.children).toHaveLength(3)
    expect(upturned.children[1].position.y).toBeCloseTo(0.98)
    const shell = new THREE.MeshStandardMaterial()
    expect(meshesOf(wheelieBin({ body: shell, wheel: shell }))[0].material).toBe(shell)
  })

  it('la palette, la cuve, la table, la mangeoire, la souche et le salon', () => {
    expect(sizeOf(pallet({ wide: 1.4 })).x).toBeCloseTo(1.4)
    expect(sizeOf(waterTank()).y).toBeCloseTo(1.05)
    expect(gardenTableSet().children).toHaveLength(9)
    expect(gardenTableSet({ chairs: false }).children).toHaveLength(5)
    expect(forkFeeder().children.some((child) => child.userData.feederTray !== undefined)).toBe(true)
    expect(stump().children).toHaveLength(2)
    expect(colorsOf(loungeSeat(1, loungeMaterials(), { color: 0x112233 }))).toContain(0x112233)
    expect(sizeOf(loungeSeat(3)).x).toBeGreaterThan(sizeOf(loungeSeat()).x)
    expect(meshesOf(loungeTable()).length).toBeGreaterThan(16)
  })
})

describe('les bacs du potager', () => {
  it('le bac de l’arbre : quatre planches autour d’un carré de terre, avec les matières données', () => {
    const [wood, soil] = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()]
    const meshes = meshesOf(treeBox({ wood, soil }, { half: 0.4, tall: 0.5 }))
    expect(meshes.filter((mesh) => mesh.material === wood)).toHaveLength(4)
    expect(meshes.filter((mesh) => mesh.material === soil).map((mesh) => mesh.position.y)).toEqual([0.47])
    const size = sizeOf(treeBox({}, { half: 0.4, tall: 0.5 }))
    expect([size.x, size.z]).toEqual([expect.closeTo(0.86), expect.closeTo(0.86)])
    expect(size.y).toBeCloseTo(0.5)
    expect(colorsOf(treeBox())).toEqual([...Array<number>(4).fill(0xc9a273), 0x3b2a20])
  })

  it('le bac ordinaire à la taille voulue', () => {
    const size = sizeOf(raisedBed({ alongX: 2, alongZ: 1.2, tall: 0.6, dark: true }))
    expect(size.x).toBeCloseTo(2.05)
    expect(size.z).toBeCloseTo(1.25)
    expect(size.y).toBeCloseTo(0.63)
  })

  it('le grand bac à treille : le même à chaque fois, ses fers sans ombre', () => {
    const bed = trellisBed()
    expect(sizeOf(bed).y).toBeCloseTo(2.04)
    expect(meshesOf(bed).filter((mesh) => mesh.userData.noShadow)).toHaveLength(TRELLIS_BED.levels.length * TRELLIS_BED.outs.length)
    expect(meshesOf(trellisBed())).toHaveLength(meshesOf(bed).length)
  })

  it('le treillis : deux panneaux penchés l’un vers l’autre', () => {
    const [one, two] = rebarTunnel().children
    expect(one.rotation.z).toBe(-two.rotation.z)
  })
})
