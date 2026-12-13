import * as THREE from 'three'
import { LIBRARY, ROOM } from './constants'
import { buildLibrary } from './library'
import { LIBRARY_BOOKS, LIBRARY_CRATES } from './libraryData'

const placeOf = (mesh: THREE.InstancedMesh, index: number) => {
  const matrix = new THREE.Matrix4()
  mesh.getMatrixAt(index, matrix)
  const position = new THREE.Vector3()
  const scale = new THREE.Vector3()
  matrix.decompose(position, new THREE.Quaternion(), scale)
  return { position, scale }
}

/** La caisse du coin : la plus basse, puis la plus près du mur est (u le plus petit). Le switch et le mini PC y sont rangés, sans livres. */
const CORNER = [...LIBRARY_CRATES].sort((a, b) => a[1] - b[1] || a[0] - b[0])[0]
const inCorner = ([u, y]: number[]): boolean => u >= CORNER[0] - 0.001 && u < CORNER[0] + CORNER[3] && y >= CORNER[1] - 0.001 && y < CORNER[1] + CORNER[4]
const sizeOf = (mesh: THREE.Mesh) => (mesh.geometry as THREE.BoxGeometry).parameters

describe('buildLibrary', () => {
  const library = buildLibrary()
  const [wood, books] = library.children as THREE.InstancedMesh[]
  const things = library.children.slice(2)
  library.updateMatrixWorld(true)
  const boundsOf = (object: THREE.Object3D): THREE.Box3 => new THREE.Box3().setFromObject(object)

  it('deux maillages : panneaux de bois, livres ; le meuble noir n’a pas de panneaux', () => {
    const darkCrates = LIBRARY_CRATES.filter((crate) => crate[6] === 1).length
    expect(darkCrates).toBeGreaterThan(0)
    expect(wood.isInstancedMesh).toBe(true)
    expect(wood.count).toBe((LIBRARY_CRATES.length - darkCrates) * 5)
    // Tous les livres, sauf ceux de la caisse du coin (vidée pour le switch et le mini PC).
    const emptied = LIBRARY_BOOKS.filter(inCorner).length
    expect(emptied).toBeGreaterThan(0)
    expect(books.count).toBe(LIBRARY_BOOKS.length - emptied)
    expect((wood.material as THREE.MeshStandardMaterial).color.getHex()).toBe(LIBRARY.wood)
    // Les deux maillages partagent la même boîte d'un mètre, mise à l'échelle par copie.
    expect(books.geometry).toBe(wood.geometry)
  })

  it('une caisse devient cinq panneaux : le fond d’abord, contre le mur des baies', () => {
    const [u, y, v, width, height] = LIBRARY_CRATES.find((crate) => crate[6] === 0) as number[]
    const back = placeOf(wood, 0)
    expect(back.position.x).toBeCloseTo(ROOM.xMin + v + LIBRARY.board / 2)
    expect(back.position.y).toBeCloseTo(y + height / 2)
    expect(back.position.z).toBeCloseTo(ROOM.zMax - LIBRARY.gap - (u + width / 2))
    expect(back.scale.x).toBeCloseTo(LIBRARY.board)
    expect(back.scale.y).toBeCloseTo(height)
    expect(back.scale.z).toBeCloseTo(width)
    // Le dessus : une planche à plat en haut de la caisse.
    const top = placeOf(wood, 4)
    expect(top.position.y).toBeCloseTo(y + height - LIBRARY.board / 2)
    expect(top.scale.y).toBeCloseTo(LIBRARY.board)
  })

  it('dans la caisse du coin : le switch PoE et ses huit voyants de port marqués `port`, le mini PC et la prise de la baie', () => {
    const [, y, v, width, height, depth] = CORNER
    const u = CORNER[0]
    const [poe, lights, pc, plug] = things
    // Le switch et le mini PC : posés sur le fond de la caisse, entre ses deux côtés, à mi-profondeur, pleins en vue Matrix.
    for (const device of [poe, pc]) {
      const bounds = boundsOf(device)
      const center = bounds.getCenter(new THREE.Vector3())
      expect(bounds.min.y).toBeCloseTo(y + LIBRARY.board)
      expect(bounds.max.y).toBeLessThan(y + height)
      expect(center.x).toBeCloseTo(ROOM.xMin + v + depth / 2, 2)
      expect(center.z).toBeLessThan(ROOM.zMax - LIBRARY.gap - u)
      expect(center.z).toBeGreaterThan(ROOM.zMax - LIBRARY.gap - u - width)
      expect(device.userData.solid).toBe(true)
    }
    // Le switch : bas et long (le long du mur), sans voyants à lui ; le mini PC : un petit pavé carré, plus loin du mur est.
    const switchSize = sizeOf(poe.children[0] as THREE.Mesh)
    expect([switchSize.height, switchSize.width]).toEqual([0.027, expect.closeTo(Math.min(0.21, width * 0.55))])
    expect(boundsOf(poe).getSize(new THREE.Vector3()).z).toBeCloseTo(switchSize.width)
    expect(poe.children).toHaveLength(9)
    expect([sizeOf(pc.children[0] as THREE.Mesh).width, sizeOf(pc.children[0] as THREE.Mesh).depth]).toEqual([0.128, 0.128])
    expect(pc.position.z).toBeLessThan(poe.position.z)
    expect(plug.position.y).toBeCloseTo(y + LIBRARY.board)
    // Huit voyants en façade du switch, à 1,8 cm l'un de l'autre : une `InstancedMesh` du switch 1, sombres au départ (`ports.ts` les allume d'après le PoE).
    const lights8 = lights as unknown as THREE.InstancedMesh
    expect(lights8.isInstancedMesh).toBe(true)
    expect([lights8.count, lights.userData.portSwitch]).toEqual([8, 1])
    for (let port = 0; port < 8; port += 1) expect(placeOf(lights8, port).position.x).toBeCloseTo(poe.position.x + 0.051)
    expect(placeOf(lights8, 1).position.z - placeOf(lights8, 0).position.z).toBeCloseTo(0.018)
    expect((placeOf(lights8, 0).position.z + placeOf(lights8, 7).position.z) / 2).toBeCloseTo(poe.position.z)
    const dark = new THREE.Color()
    lights8.getColorAt(3, dark)
    expect(dark.getHex()).toBe(0x1c2a1e)
    // Tout ce qui vient de la bibliothèque est marqué : le bouton ⌁ de la scène le cache.
    for (const object of [poe, lights, pc, plug]) expect(object.userData.lib).toBe(true)
  })

  it('dans la caisse du coin, sur le premier : le second switch PoE (le même boîtier) et ses huit voyants de port (une `InstancedMesh`, le switch 2)', () => {
    const [poe] = things
    const second = things[7]
    const lights = things[8] as unknown as THREE.InstancedMesh
    expect(sizeOf(second.children[0] as THREE.Mesh)).toEqual(sizeOf(poe.children[0] as THREE.Mesh))
    expect(boundsOf(second).min.y).toBeCloseTo(boundsOf(poe).max.y + 0.004)
    expect([second.position.x, second.position.z]).toEqual([poe.position.x, poe.position.z].map((value) => expect.closeTo(value)))
    expect([lights.isInstancedMesh, lights.count, lights.userData.portSwitch, lights.userData.lib]).toEqual([true, 8, 2, true])
  })

  it('sur le meuble noir le plus haut : la box, et le pont Hue sur la caisse noire voisine ; la clé Zigbee tout en haut de la bibliothèque', () => {
    expect(things).toHaveLength(9)
    // La box (`userData.freebox`), le pont Hue (`userData.hueBridge`) et la clé (`userData.zigbeeKey`).
    const [box, hue, key] = things.slice(4)
    expect([box.userData.freebox, hue.userData.hueBridge, key.userData.zigbeeKey, key.userData.solid]).toEqual([true, true, true, true])
    const tallest = Math.max(...LIBRARY_CRATES.filter((crate) => crate[6] === 1).map((crate) => crate[1] + crate[4]))
    const top = LIBRARY_CRATES.find((crate) => crate[6] === 1 && crate[1] + crate[4] === tallest) as number[]
    expect(box.position.toArray()).toEqual([ROOM.xMin + top[2] + top[5] / 2, tallest, ROOM.zMax - LIBRARY.gap - top[0] - top[3] * 0.35].map((at) => expect.closeTo(at)))
    // Posé sur la caisse noire juste à côté de celle de la box : on le clique sans cliquer la box.
    const beside = LIBRARY_CRATES.find((crate) => crate[6] === 1 && crate !== top && Math.abs(crate[0] - (top[0] + top[3])) < 0.02) as number[]
    expect(hue.position.y).toBeCloseTo(beside[1] + beside[4])
    expect(hue.position.z).toBeCloseTo(ROOM.zMax - LIBRARY.gap - beside[0] - beside[3] * 0.5)
    expect(Math.abs(hue.position.z - box.position.z)).toBeGreaterThan(0.15)
    // La clé : sur la caisse la plus haute, toutes couleurs confondues.
    expect(key.position.y).toBeCloseTo(Math.max(...LIBRARY_CRATES.map((crate) => crate[1] + crate[4])))
  })

  it('chaque livre est un bloc de sa couleur, à sa place', () => {
    const [u, y, v, width, height, depth, tint] = LIBRARY_BOOKS[0]
    const book = placeOf(books, 0)
    expect(book.position.x).toBeCloseTo(ROOM.xMin + v)
    expect(book.position.y).toBeCloseTo(y)
    expect(book.position.z).toBeCloseTo(ROOM.zMax - LIBRARY.gap - u)
    expect(book.scale.x).toBeCloseTo(depth)
    expect(book.scale.y).toBeCloseTo(height)
    expect(book.scale.z).toBeCloseTo(width)
    const color = new THREE.Color()
    books.getColorAt(0, color)
    expect(color.getHex(THREE.SRGBColorSpace)).toBe(tint)
  })
})
