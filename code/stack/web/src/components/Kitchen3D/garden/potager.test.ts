import * as THREE from 'three'
import { stubCanvasContext } from '@/test/canvas'
import { POTAGER_CAMERA } from '@/components/Kitchen3D/constants'
import { cameraMeshes } from '@/components/Kitchen3D/live'
import { GRASS, LOW, POTAGER_SHIFT } from './constants'
import { SITE } from './layout'
import { potager, potagerCameraPlace, potagerZone } from './potager'

const built = (): THREE.Group => {
  const group = new THREE.Group()
  potager(group)
  return group
}
const meshesOf = (group: THREE.Object3D): THREE.Mesh[] => {
  const meshes: THREE.Mesh[] = []
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh)
  })
  return meshes
}
const colorOf = (mesh: THREE.Mesh): number => (mesh.material as THREE.MeshStandardMaterial).color.getHex()

describe('potagerZone', () => {
  it('l’emprise sans herbe : du local des cuves jusqu’à 20 cm du cerisier, des bacs à la haie du nord', () => {
    const { house } = SITE
    const zone = potagerZone()
    expect(zone.x0).toBeCloseTo(house[1] - 1.45)
    expect(zone.x1).toBeCloseTo(house[1] + 6.5)
    expect(zone.z0).toBeCloseTo(house[2] - 9.3 + POTAGER_SHIFT - 0.15)
    expect(zone.z1).toBeCloseTo(house[2] - 3.4 + POTAGER_SHIFT + 0.2)
  })
})

describe('potagerCameraPlace', () => {
  it('en haut du coin du claustra des cuves : 1,85 m au-dessus de la pelouse remontée, à 6 cm du coin', () => {
    const place = potagerCameraPlace()
    expect(place.x).toBeCloseTo(SITE.house[1] - 0.15 + 1 + 0.06)
    expect(place.y).toBeCloseTo(SITE.raised + 1.85)
    expect(place.z).toBeCloseTo(SITE.house[2] - 7.3 + POTAGER_SHIFT + 1.5 + 0.5 + 0.02)
    // Un nouveau point à chaque appel : on peut le déplacer sans toucher au suivant.
    place.x += 1
    expect(potagerCameraPlace().x).toBeCloseTo(SITE.house[1] - 0.15 + 1 + 0.06)
  })
})

describe('potager', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  it('la caméra du potager porte le nom de la vraie, au coin du claustra, tournée vers les bacs', () => {
    const cameras = cameraMeshes(built())
    expect(cameras.map((camera) => camera.name)).toEqual([POTAGER_CAMERA])
    const place = potagerCameraPlace()
    const { position } = cameras[0].object
    expect([position.x, position.y, position.z].map((value) => Math.round(value * 100))).toEqual([place.x, place.y, place.z].map((value) => Math.round(value * 100)))
  })

  it('deux pêchers, un arbuste derrière les cuves et un petit arbuste rond, nommés « tree » (la vue Matrix les distingue)', () => {
    const trees = built().children.filter((child) => child.name === 'tree')
    expect(trees).toHaveLength(4)
    const [slopePeach, shrub, smallShrub, peach] = trees
    // Les trois du bord de la pelouse remontée sont sur elle ; le pêcher du coin est sur l'herbe du côté bas, au pied des deux haies.
    for (const tree of [slopePeach, shrub, smallShrub]) expect(tree.position.y).toBeCloseTo(SITE.raised)
    expect(peach.position.y).toBe(GRASS)
    // Le pêcher de la pelouse remontée a le tronc court (1,40 m), celui du coin le tronc par défaut (2,10 m).
    const forkOf = (tree: THREE.Object3D): number => Math.max(...meshesOf(tree).filter((mesh) => mesh.geometry.type === 'BufferGeometry').flatMap((mesh) => Array.from(mesh.geometry.attributes.position.array).filter((_, index) => index % 3 === 1)))
    expect(forkOf(peach)).toBeGreaterThan(forkOf(slopePeach))
    expect(peach.rotation.y).toBeCloseTo(-0.65)
    expect(slopePeach.rotation.y).toBeCloseTo(-0.95)
  })

  it('les cuves sont sur la pelouse remontée, chacune sur trois palettes empilées qui partent de la terre (le dessous du muret)', () => {
    const meshes = meshesOf(built())
    const tanks = meshes.filter((mesh) => colorOf(mesh) === 0xe8edf0)
    expect(tanks).toHaveLength(2)
    // Une palette de 14 cm sous chaque cuve, sur la pelouse remontée.
    for (const tank of tanks) expect(new THREE.Box3().setFromObject(tank).min.y).toBeCloseTo(SITE.raised + 0.142, 4)
    // Dessous, des palettes empilées de la terre (`-LOW`) à la pelouse remontée : leurs semelles sont à trois étages.
    const soles = meshes.filter((mesh) => {
      const box = new THREE.Box3().setFromObject(mesh)
      return Math.abs(box.max.y - box.min.y - 0.02) < 1e-6 && box.max.x - box.min.x > 0.5 && Math.abs(box.max.z - box.min.z - 0.1) < 1e-6 && box.min.y < SITE.raised - 0.01
    })
    // Rétrécies, elles s'arrêtent avant le béton du muret de soutènement (pas de scintillement) : 1,5 cm au-delà de sa ligne.
    expect(soles).toHaveLength(18)
    for (const sole of soles) expect(new THREE.Box3().setFromObject(sole).min.x).toBeCloseTo(SITE.stepLine + 0.015, 6)
    const levels = new Set(soles.map((mesh) => new THREE.Box3().setFromObject(mesh).min.y.toFixed(3)))
    const step = (SITE.raised + LOW) / 3
    expect([...levels].sort()).toEqual([-LOW, -LOW + step, -LOW + 2 * step].map((level) => level.toFixed(3)).sort())
  })

  it('la fosse au niveau du trottoir : un fond gris de 2 cm d’épaisseur sous son sol, prolongé par l’ouverture du mur de l’allée', () => {
    const { pit } = SITE
    const floor = built()
      .children.filter((child) => (child as THREE.Mesh).isMesh)
      .find((mesh) => colorOf(mesh as THREE.Mesh) === 0xb9b8b2) as THREE.Mesh
    const box = new THREE.Box3().setFromObject(floor)
    expect(box.max.y).toBeCloseTo(pit.floor)
    expect(box.max.y - box.min.y).toBeCloseTo(0.02)
  })
})

describe('les framboisiers', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  it('une rangée entre le panneau de la vigne et la bordure de rondins, sur la longueur du panneau : des cannes, des feuilles, des framboises rouges', () => {
    const group = built()
    const markers = group.children.filter((child) => child.userData.plant !== undefined)
    const raspberries = markers.find((child) => child.userData.plant === 'Framboisiers') as THREE.Object3D
    // Au milieu du panneau de la vigne (celle du panneau, pas celle de l'arche).
    const vines = markers.filter((child) => child.userData.plant === 'Vigne')
    expect(vines.map((vine) => vine.position.x)).toContain(raspberries.position.x)
    // Trois framboises sur chacune des trente-quatre cannes.
    const berries = meshesOf(group).filter((mesh) => colorOf(mesh) === 0xc0263a) as THREE.InstancedMesh[]
    expect(berries.reduce((sum, mesh) => sum + mesh.count, 0)).toBe(34 * 3)
    for (const mesh of berries) expect(mesh.userData.noShadow).toBe(true)
  })
})
