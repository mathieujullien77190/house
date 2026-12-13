import * as THREE from 'three'
import { fakeContext2d, stubCanvasContext } from '@/test/canvas'
import { BATH_WINDOW, REST, ROOM, WC_ALCOVE } from '@/components/House3D/constants'
import { roomMaterials } from '@/components/House3D/materials'
import { bathroom } from './bathroom'

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const meshes: THREE.Mesh[] = []
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh)
  })
  return meshes
}

const worldOf = (object: THREE.Object3D): THREE.Vector3 => object.getWorldPosition(new THREE.Vector3())

const sizeOf = (mesh: THREE.Mesh) => (mesh.geometry as THREE.BoxGeometry).parameters

/** Les maillages d'un groupe sont-ils tous dans ce rectangle `[x1, x2, z1, z2]` (leur centre, à `slack` près) ? */
const inside = (group: THREE.Object3D, [x1, x2, z1, z2]: [number, number, number, number], slack: number): boolean =>
  meshesOf(group).every((mesh) => {
    const { x, z } = worldOf(mesh)
    return x >= x1 - slack && x <= x2 + slack && z >= z1 - slack && z <= z2 + slack
  })

describe('bathroom', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  const build = (wood?: THREE.Material) => {
    const load = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(() => new THREE.Texture())
    const m = roomMaterials()
    const group = bathroom(m, wood)
    group.updateMatrixWorld(true)
    return { load, m, group, meshes: meshesOf(group) }
  }

  it('tout tient dans la salle de bain (la fenêtre et l’alcôve sont dans l’épaisseur des murs)', () => {
    const { group, meshes } = build()
    expect(meshes.length).toBeGreaterThan(40)
    expect(inside(group, [REST.bathSouth, ROOM.xMax, REST.bathWest, ROOM.zMin], 0.2)).toBe(true)
  })

  it('six spots au plafond, un par lampe Hue : trois dans l’allée, un sur la douche, deux devant le miroir ; un septième dans l’alcôve des WC', () => {
    const { m, meshes } = build()
    const all = meshes.filter((mesh) => mesh.userData.fixture === true)
    expect(all.map((bulb) => bulb.userData.fixtureName)).toEqual(['sdb 1', 'sdb 4', 'sdb 3', 'sdb 5', 'wc', 'sdb 6', 'sdb 7'])
    expect(new Set(all.map((bulb) => bulb.material)).size).toBe(7)
    // Des spots Hue plats : un disque de verre, sans globe (donc sans culot).
    for (const bulb of all) expect([bulb.geometry.type, bulb.children]).toEqual(['CylinderGeometry', []])
    // Chacun sa collerette chromée, celle de l'alcôve plus petite.
    const collars = meshes.filter((mesh) => mesh.material === m.chrome && mesh.geometry.type === 'CylinderGeometry' && (mesh.geometry as THREE.CylinderGeometry).parameters.height === 0.012)
    expect(collars.map((collar) => (collar.geometry as THREE.CylinderGeometry).parameters.radiusTop)).toEqual([0.055, 0.055, 0.055, 0.055, 0.038, 0.055, 0.055])
    expect(collars.map((collar) => [worldOf(collar).x, worldOf(collar).z])).toEqual(all.map((bulb) => [worldOf(bulb).x, worldOf(bulb).z]))
    // Le spot de l'alcôve des WC (« wc ») : sous son plafond, dans l'épaisseur du mur.
    const alcove = all[4]
    expect(worldOf(alcove).y).toBeCloseTo(WC_ALCOVE.bottom + WC_ALCOVE.height - 0.014)
    expect(worldOf(alcove).z).toBeCloseTo(ROOM.zMin + WC_ALCOVE.depth / 2)
    const bulbs = all.filter((bulb) => bulb !== alcove)
    for (const bulb of bulbs) expect(worldOf(bulb).y).toBeCloseTo(ROOM.height - 0.014)
    // L'allée : en ligne, de la fenêtre (nord) à la porte (sud).
    const aisle = bulbs.slice(0, 3)
    for (const bulb of aisle) expect(worldOf(bulb).z).toBeCloseTo(REST.bathWest + 0.56)
    expect(worldOf(aisle[0]).x).toBeGreaterThan(worldOf(aisle[1]).x)
    expect(worldOf(aisle[1]).x).toBeGreaterThan(worldOf(aisle[2]).x)
    // Les deux du lavabo, côte à côte de part et d'autre du milieu du meuble.
    expect(worldOf(bulbs[5]).x - worldOf(bulbs[4]).x).toBeCloseTo(0.44)
    expect(worldOf(bulbs[4]).z).toBe(worldOf(bulbs[5]).z)
  })

  it('cinq cadres aux WC : leurs photos viennent de `public/house3d/`, trois sur la cloison et deux sur le mur d’en face', () => {
    const { load, meshes } = build()
    expect(load.mock.calls.map(([url]) => url)).toEqual(['wc-flamingo', 'wc-waxwing', 'wc-ink', 'wc-plants', 'wc-owl'].map((name) => `${import.meta.env.BASE_URL}house3d/${name}.jpg`))
    const images = meshes.filter((mesh) => mesh.geometry.type === 'PlaneGeometry' && (mesh.material as THREE.MeshStandardMaterial).roughness === 0.7)
    expect(images).toHaveLength(5)
    // Ceux de la cloison regardent le sud, ceux du mur sud regardent le nord.
    expect(images.map((image) => Math.sign(image.rotation.y))).toEqual([-1, -1, -1, 1, 1])
    const wcNorth = REST.bathSouth + 1
    for (const image of images.slice(0, 3)) expect(image.position.x).toBeCloseTo(wcNorth - 0.035 - 0.024)
    for (const image of images.slice(3)) expect(image.position.x).toBeCloseTo(REST.bathSouth + 0.024)
  })

  it('la cuvette sous son alcôve, creusée dans le mur est', () => {
    const { meshes } = build()
    const bowl = meshes.find((mesh) => mesh.geometry.type === 'SphereGeometry' && mesh.scale.z === 1.3) as THREE.Mesh
    expect(bowl.position.x).toBe(WC_ALCOVE.x)
    const hollow = meshes.find((mesh) => (mesh.material as THREE.Material).side === THREE.BackSide) as THREE.Mesh
    expect(sizeOf(hollow)).toMatchObject({ width: WC_ALCOVE.width, height: WC_ALCOVE.height, depth: WC_ALCOVE.depth })
    expect(hollow.position.toArray()).toEqual([WC_ALCOVE.x, WC_ALCOVE.bottom + WC_ALCOVE.height / 2, ROOM.zMin + WC_ALCOVE.depth / 2])
    // Six rouleaux en réserve sur le coffre, en pyramide : trois, deux, un.
    const rolls = meshes.filter((mesh) => mesh.geometry.type === 'CylinderGeometry' && (mesh.geometry as THREE.CylinderGeometry).parameters.height === 0.1 && mesh.position.x === REST.bathSouth + 1 - 0.11)
    expect(rolls.map((roll) => roll.position.y.toFixed(2))).toEqual(['0.37', '0.37', '0.37', '0.47', '0.47', '0.57'])
  })

  it('sur l’étagère haute : six serviettes roulées de 32 cm espacées de 8 cm, une plante aux tiges retombantes au bout, le détecteur Hue dessous', () => {
    const { m, meshes } = build()
    const towels = meshes.filter((mesh) => mesh.geometry.type === 'CylinderGeometry' && (mesh.geometry as THREE.CylinderGeometry).parameters.height === 0.32)
    expect(towels).toHaveLength(6)
    for (const [index, towel] of towels.entries()) {
      // Couchées le long de la planche, sur elle.
      expect(towel.rotation.z).toBeCloseTo(Math.PI / 2)
      expect(worldOf(towel).y).toBeCloseTo(2.11)
      if (index > 0) expect(worldOf(towel).x - worldOf(towels[index - 1]).x).toBeCloseTo(0.4)
    }
    const pot = meshes.find((mesh) => mesh.geometry.type === 'CylinderGeometry' && (mesh.geometry as THREE.CylinderGeometry).parameters.radiusTop === 0.07) as THREE.Mesh
    expect(pot.material).toBe(m.cream)
    expect(pot.position.x).toBeGreaterThan(worldOf(towels[5]).x)
    // Neuf tiges qui partent du haut du pot et retombent, cinq feuilles chacune.
    const stems = meshes.filter((mesh) => mesh.geometry.type === 'CylinderGeometry' && (mesh.geometry as THREE.CylinderGeometry).parameters.radiusTop === 0.004)
    expect(stems).toHaveLength(9)
    for (const stem of stems) expect(stem.position.y + (stem.geometry as THREE.CylinderGeometry).parameters.height / 2).toBeCloseTo(2.2)
    expect(meshes.filter((mesh) => mesh.geometry.type === 'BoxGeometry' && sizeOf(mesh).width === 0.012 && sizeOf(mesh).height === 0.07)).toHaveLength(45)
    // Le détecteur Hue, juste sous la planche, sous la deuxième serviette (la prune), collé au mur : son boîtier blanc arrondi, sa lentille sombre tournée vers la pièce.
    const sensor = meshes.find((mesh) => mesh.geometry.type === 'RoundedBoxGeometry' && mesh.material === m.white) as THREE.Mesh
    expect(sensor.position.y).toBeCloseTo(1.94)
    expect(sensor.position.x).toBeCloseTo(worldOf(towels[1]).x)
    // Marqués pleins en vue Matrix.
    expect(sensor.userData.solid).toBe(true)
    const lens = meshes.find((mesh) => mesh.material === m.black && mesh.geometry.type === 'CylinderGeometry' && (mesh.geometry as THREE.CylinderGeometry).parameters.radiusTop === 0.011) as THREE.Mesh
    expect(lens.position.z).toBeCloseTo(sensor.position.z + 0.0125)
    expect(lens.position.y).toBeCloseTo(sensor.position.y + 0.007)
    expect(lens.position.x).toBeCloseTo(sensor.position.x)
  })

  it('le bois au ton du plan de travail, quand il est donné : cimaise, cadre de la fenêtre, planche de l’alcôve, barre de seuil, montant de la cloison ; plus d’abattant derrière la cuvette', () => {
    const wood = new THREE.MeshStandardMaterial()
    const { m, meshes } = build(wood)
    const worktop = meshes.filter((mesh) => mesh.material === wood)
    // La cimaise, quatre baguettes autour de la fenêtre, la planche de l'alcôve, les deux barres de seuil, le montant.
    expect(worktop).toHaveLength(9)
    expect(worktop.some((mesh) => sizeOf(mesh).height === 0.05 && mesh.position.y === 1)).toBe(true)
    expect(worktop.some((mesh) => sizeOf(mesh).height === 2.1)).toBe(true)
    // Hors de ces pièces, le chêne reste : une seule planche, près du lavabo.
    expect(meshes.filter((mesh) => mesh.material === m.oak)).toHaveLength(1)
    // La cuvette, puis tout de suite la plaque de commande noire.
    expect(meshes.some((mesh) => mesh.material === m.white && sizeOf(mesh).width === 0.36 && sizeOf(mesh).height === 0.44)).toBe(false)
  })

  it('la barre de seuil en chêne de la douche : devant le receveur et au pied de la paroi de verre, d’un seul tenant au coin', () => {
    const { m, meshes } = build()
    const sill = meshes.filter((mesh) => mesh.material === m.oak && mesh.geometry.type === 'BoxGeometry' && sizeOf(mesh).height === 0.05 && mesh.position.y === 0.025)
    expect(sill.map((bar) => [sizeOf(bar).width === 0.04, sizeOf(bar).depth === 0.04])).toEqual([[false, true], [true, false]])
    const [front, side] = sill
    // La barre de devant va jusqu'au bout de celle du côté.
    expect(front.position.x + sizeOf(front).width / 2).toBeCloseTo(side.position.x + 0.02)
    expect(side.position.z - sizeOf(side).depth / 2).toBeCloseTo(front.position.z + 0.02)
  })

  it('la douche : le receveur de 1,10 m sur 90 cm contre le mur est, et deux pans carrelés à la mesure des carreaux de 15 cm', () => {
    const { meshes } = build()
    const tray = meshes.find((mesh) => sizeOf(mesh).width === 1.1 && sizeOf(mesh).depth === 0.9) as THREE.Mesh
    expect(tray.position.z).toBeCloseTo(ROOM.zMin - 0.45)
    const tiled = meshes.filter((mesh) => mesh.geometry.type === 'PlaneGeometry' && sizeOf(mesh).height === 2.2)
    expect(tiled).toHaveLength(2)
    const maps = tiled.map((mesh) => (mesh.material as THREE.MeshStandardMaterial).map as THREE.Texture)
    // Chaque pan a sa copie de l'image (seize carreaux de côté), répétée selon sa taille.
    expect(maps[0]).not.toBe(maps[1])
    expect(maps[0].repeat.x).toBeCloseTo(sizeOf(tiled[0]).width / 2.4)
    expect(maps[1].repeat.x).toBeCloseTo(0.9 / 2.4)
    for (const map of maps) expect(map.repeat.y).toBeCloseTo(2.2 / 2.4)
  })

  it('le carrelage de la douche : seize rangées de seize carreaux sur un fond clair', () => {
    const context = fakeContext2d()
    stubCanvasContext(context)
    build()
    const tiles = (context.fillRect.mock.calls as [number, number, number, number][]).filter(([, , width, height]) => width === 30 && height === 30)
    expect(tiles).toHaveLength(256)
    expect(tiles[0]).toEqual([1, 1, 30, 30])
    expect(tiles.at(-1)).toEqual([481, 481, 30, 30])
  })

  it('la fenêtre dépolie du mur nord : deux vantaux translucides dans l’épaisseur du mur', () => {
    const { meshes } = build()
    const panes = meshes.filter((mesh) => (mesh.material as THREE.Material).opacity === 0.75)
    expect(panes).toHaveLength(2)
    expect(panes[0].material).toBe(panes[1].material)
    for (const pane of panes) {
      expect(pane.position.x).toBeCloseTo(ROOM.xMax + 0.1)
      expect(pane.position.y).toBeCloseTo(BATH_WINDOW.bottom + BATH_WINDOW.height / 2)
    }
    expect((panes[0].position.z + panes[1].position.z) / 2).toBeCloseTo(BATH_WINDOW.z)
  })
})
