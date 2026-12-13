import * as THREE from 'three'
import { stubCanvasContext } from '@/test/canvas'
import { MATOU_WINDOW, REST, ROOM } from '@/components/House3D/constants'
import { roomMaterials } from '@/components/House3D/materials'
import { BULB_OFF } from '@/components/House3D/primitives'
import { matouRoom } from './matouRoom'

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const meshes: THREE.Mesh[] = []
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh)
  })
  return meshes
}

describe('matouRoom', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  const middleX = (ROOM.xMin + REST.corridorSouth) / 2
  const worldOf = (object: THREE.Object3D): THREE.Vector3 => object.getWorldPosition(new THREE.Vector3())

  it('la clim de la chambre de Matou, en haut du mur ouest : un bloc à cliquer et son voyant sur la façade', () => {
    const group = matouRoom(roomMaterials())
    group.updateMatrixWorld(true)
    const meshes = meshesOf(group)
    const units = meshes.filter((mesh) => mesh.userData.acUnit !== undefined)
    const leds = meshes.filter((mesh) => mesh.userData.acLed !== undefined)
    expect(units.map((mesh) => mesh.userData.acUnit)).toEqual(['chambre-matou'])
    expect(leds.map((mesh) => mesh.userData.acLed)).toEqual(['chambre-matou'])
    expect(worldOf(units[0]).toArray()).toEqual([middleX, 2.05, REST.west + 0.12].map((at) => expect.closeTo(at)))
    // Le voyant : devant le bloc (vers la pièce), en bas, à l'autre bout qu'au salon.
    expect(worldOf(leds[0]).z).toBeGreaterThan(worldOf(units[0]).z + 0.11)
    expect(worldOf(leds[0]).y).toBeLessThan(worldOf(units[0]).y)
    expect(worldOf(leds[0]).x).toBeCloseTo(middleX - 0.445)
    expect((leds[0].material as THREE.MeshBasicMaterial).type).toBe('MeshBasicMaterial')
  })

  it('la suspension au milieu de la pièce n’a plus de lampe Hue : ampoule éteinte, sans clic', () => {
    const group = matouRoom(roomMaterials())
    group.updateMatrixWorld(true)
    const meshes = meshesOf(group)
    expect(meshes.filter((mesh) => mesh.userData.fixture === true)).toHaveLength(0)
    const bulb = meshes.find((mesh) => mesh.geometry.type === 'SphereGeometry' && (mesh.geometry as THREE.SphereGeometry).parameters.radius === 0.045) as THREE.Mesh
    expect(worldOf(bulb).toArray()).toEqual([middleX, ROOM.height - 0.52, (REST.west + REST.matouEast) / 2].map((at) => expect.closeTo(at)))
    expect((bulb.material as THREE.MeshBasicMaterial).color.getHex()).toBe(BULB_OFF)
    // L'abat-jour en cloche, ouvert, juste au-dessus de l'ampoule.
    const shade = meshes.find((mesh) => mesh.geometry.type === 'ConeGeometry') as THREE.Mesh
    expect((shade.geometry as THREE.ConeGeometry).parameters.openEnded).toBe(true)
    expect(worldOf(shade).x).toBe(worldOf(bulb).x)
    expect(worldOf(shade).y).toBeGreaterThan(worldOf(bulb).y)
  })

  const sizeOf = (mesh: THREE.Mesh) => (mesh.geometry as THREE.BoxGeometry).parameters
  const colored = (meshes: THREE.Mesh[], hex: number) => meshes.filter((mesh) => (mesh.material as THREE.MeshStandardMaterial).color.getHex() === hex)

  it('le lit double (1,40 × 2 m) la tête contre le mur du couloir, à côté de la porte : cadre d’acacia, drap blanc, couette vert sauge, deux oreillers, et sa table de chevet', () => {
    const m = roomMaterials()
    const meshes = meshesOf(matouRoom(m))
    const mattress = meshes.find((mesh) => mesh.material === m.white && sizeOf(mesh).width === 2 && sizeOf(mesh).depth === 1.4) as THREE.Mesh
    const head = REST.corridorSouth - 0.06 - 0.03
    expect(mattress.position.x).toBeCloseTo(head - 1 - 0.02)
    // Côté ouest de la porte, à 18 cm d'elle.
    expect(mattress.position.z).toBeCloseTo(REST.middle + 0.08 - 0.18 - 0.7)
    const headboard = meshes.find((mesh) => mesh.material === m.acacia && sizeOf(mesh).height === 1) as THREE.Mesh
    expect(headboard.position.x).toBeCloseTo(head - 0.005)
    // La couette : le dessus et trois retombées.
    expect(colored(meshes, 0x7d9478)).toHaveLength(4)
    expect(meshes.filter((mesh) => mesh.material === m.white && sizeOf(mesh).width === 0.4)).toHaveLength(2)
    const table = meshes.find((mesh) => mesh.material === m.acacia && sizeOf(mesh).width === 0.36) as THREE.Mesh
    expect(table.position.z).toBeLessThan(mattress.position.z - 0.7)
  })

  it('le bureau d’acacia (1,40 × 0,60 m) contre le mur ouest, centré sous la clim, sur quatre pieds noirs, avec sa lampe et sa chaise', () => {
    const m = roomMaterials()
    const group = matouRoom(m)
    const meshes = meshesOf(group)
    const top = meshes.find((mesh) => mesh.material === m.acacia && sizeOf(mesh).width === 1.4) as THREE.Mesh
    expect(top.position.toArray()).toEqual([middleX, 0.725, REST.west + 0.302].map((value) => expect.closeTo(value) as number))
    expect(meshes.filter((mesh) => mesh.material === m.black && sizeOf(mesh).width === 0.035)).toHaveLength(4)
    // La chaise, devant le bureau, tournée vers lui.
    const project = group.children.find((child) => child.userData.project === true) as THREE.Group
    const chair = project.children.find((child) => child.type === 'Group') as THREE.Group
    expect(chair.position.x).toBeCloseTo(middleX)
    expect(chair.position.z).toBeCloseTo(REST.west + 0.002 + 0.6 + 0.12)
    expect(chair.children).toHaveLength(3)
  })

  it('à la fenêtre, un rideau terracotta ouvert en deux pans de part et d’autre, ses plis sombres et sa tringle', () => {
    const m = roomMaterials()
    const meshes = meshesOf(matouRoom(m))
    const panels = colored(meshes, 0xa65434)
    expect(panels).toHaveLength(2)
    for (const panel of panels) expect(panel.position.x).toBeCloseTo(ROOM.xMin + 0.12)
    const [left, right] = panels.map((panel) => panel.position.z - MATOU_WINDOW.z)
    expect(left).toBeCloseTo(-right)
    // Ouvert : chaque pan est hors de la fenêtre.
    expect(Math.abs(left) + 0.25).toBeGreaterThan(MATOU_WINDOW.width / 2)
    const rod = meshes.find((mesh) => mesh.material === m.metal && sizeOf(mesh).depth === MATOU_WINDOW.width + 0.5) as THREE.Mesh
    expect(rod.position.z).toBe(MATOU_WINDOW.z)
  })

  it('la clim en un objet, la clim et la suspension, qui restent, et le mobilier dans un groupe de projet (lit et chevet, bureau et chaise, rideau)', () => {
    const children = matouRoom(roomMaterials()).children
    expect(children).toHaveLength(6)
    const projects = children.filter((child) => child.userData.project === true)
    expect(projects).toHaveLength(1)
    expect(projects[0].children).toHaveLength(36)
  })
})
