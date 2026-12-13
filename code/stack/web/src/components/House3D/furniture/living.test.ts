import * as THREE from 'three'
import { stubCanvasContext } from '@/test/canvas'
import { LAYOUT, ROOM, SCREEN_OFF } from '@/components/House3D/constants'
import { furnitureMaterials } from '@/components/House3D/materials'
import { sideboard, tvCorner } from './living'

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const meshes: THREE.Mesh[] = []
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh)
  })
  return meshes
}

const sizeOf = (mesh: THREE.Mesh) => (mesh.geometry as THREE.BoxGeometry).parameters

describe('le séjour', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  it('le coin télé : la dalle éteinte au mur ouest, le meuble dessous, le pouf, et la photo du cadre posé au sol', () => {
    const load = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(() => new THREE.Texture())
    const m = furnitureMaterials()
    const group = tvCorner(m)
    group.updateMatrixWorld(true)
    const meshes = meshesOf(group)
    const [frame, slab] = meshes
    const worldOf = (object: THREE.Object3D): number[] => object.getWorldPosition(new THREE.Vector3()).toArray()
    expect(worldOf(frame)).toEqual([LAYOUT.tv.x, 1.4, ROOM.zMin + 0.04].map((at) => expect.closeTo(at)))
    expect(sizeOf(slab).width).toBeCloseTo(LAYOUT.tv.width - 0.03)
    expect((slab.material as THREE.MeshBasicMaterial).type).toBe('MeshBasicMaterial')
    expect((slab.material as THREE.MeshBasicMaterial).color.getHex()).toBe(SCREEN_OFF)
    // Marquée : elle se clique et montre alors la vue d'une caméra (`tv.ts`).
    expect(slab.userData).toEqual({ tv: true, lib: true })
    // Devant le cadre de la télé.
    expect(worldOf(slab)[2]).toBeGreaterThan(worldOf(frame)[2])
    expect(load.mock.calls.map(([url]) => url)).toEqual([`${import.meta.env.BASE_URL}house3d/fuji.jpg`])
    const pouf = meshes.find((mesh) => mesh.material === m.wicker) as THREE.Mesh
    expect(worldOf(pouf)).toEqual([LAYOUT.pouf.x, 0.17, LAYOUT.pouf.z].map((at) => expect.closeTo(at)))
    // Le meuble télé : trois portes, deux carreaux de verre chacune ; l'aloès a neuf feuilles.
    expect(meshes.filter((mesh) => mesh.material === m.glass)).toHaveLength(6)
    expect(meshes.filter((mesh) => mesh.geometry.type === 'ConeGeometry')).toHaveLength(9)
    // Tout reste contre le mur ouest (à 2 cm près : ce qui est appuyé au mur y mord un peu).
    expect(new THREE.Box3().setFromObject(group).min.z).toBeGreaterThan(ROOM.zMin - 0.02)
  })

  it('le buffet : contre le mur des baies, un plateau de vieux bois, trois portes à deux carreaux', () => {
    const m = furnitureMaterials()
    const group = sideboard(m)
    const { z, width, depth, height } = LAYOUT.sideboard
    const meshes = meshesOf(group)
    expect(meshes[0].position.x).toBeCloseTo(ROOM.xMin + depth / 2 + 0.02)
    expect(meshes[1].material).toBe(m.woodOld)
    expect(meshes[1].position.y).toBe(height)
    const doors = meshes.filter((mesh) => mesh.material === m.woodDark)
    expect(doors.map((door) => door.position.z)).toEqual([z - width / 3, z, z + width / 3].map((at) => expect.closeTo(at)))
    expect(meshes.filter((mesh) => mesh.material === m.glass)).toHaveLength(6)
    const box = new THREE.Box3().setFromObject(group)
    expect(box.min.x).toBeGreaterThan(ROOM.xMin)
    expect(box.max.y).toBeCloseTo(height + 0.015)
  })
})
