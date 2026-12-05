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
  const things = library.children.slice(2) as THREE.Mesh[]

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

  it('dans la caisse du coin : le switch PoE et ses huit voyants de port marqués `port`, le mini PC et son voyant bleu', () => {
    const [poe, ...rest] = things
    const [lights, pc, power] = rest.slice(0, 3) as THREE.Mesh[]
    const [u, y, v, width, height, depth] = CORNER
    // Posés sur le fond de la caisse, entre ses deux côtés, à mi-profondeur.
    for (const device of [poe, pc]) {
      expect(device.position.y - sizeOf(device).height / 2).toBeCloseTo(y + LIBRARY.board)
      expect(device.position.y).toBeLessThan(y + height)
      expect(device.position.x).toBeCloseTo(ROOM.xMin + v + depth / 2)
      expect(device.position.z).toBeLessThan(ROOM.zMax - LIBRARY.gap - u)
      expect(device.position.z).toBeGreaterThan(ROOM.zMax - LIBRARY.gap - u - width)
    }
    // Le switch : bas et large ; le mini PC : un petit pavé carré, plus loin du mur est.
    expect(sizeOf(poe).height).toBe(0.027)
    expect(sizeOf(poe).depth).toBeCloseTo(Math.min(0.21, width * 0.55))
    expect([sizeOf(pc).width, sizeOf(pc).depth]).toEqual([0.128, 0.128])
    expect(pc.position.z).toBeLessThan(poe.position.z)
    // Huit voyants en façade du switch, à 1,8 cm l'un de l'autre : une `InstancedMesh` du switch 1, sombres au départ (`ports.ts` les allume d'après le PoE).
    const lights8 = lights as unknown as THREE.InstancedMesh
    expect(lights8.isInstancedMesh).toBe(true)
    expect([lights8.count, lights.userData.portSwitch]).toEqual([8, 1])
    const spot = (mesh: THREE.InstancedMesh, port: number): THREE.Vector3 => {
      const matrix = new THREE.Matrix4()
      mesh.getMatrixAt(port, matrix)
      return new THREE.Vector3().setFromMatrixPosition(matrix)
    }
    for (let port = 0; port < 8; port += 1) expect(spot(lights8, port).x).toBeCloseTo(poe.position.x + 0.051)
    expect(spot(lights8, 1).z - spot(lights8, 0).z).toBeCloseTo(0.018)
    expect((spot(lights8, 0).z + spot(lights8, 7).z) / 2).toBeCloseTo(poe.position.z)
    const dark = new THREE.Color()
    lights8.getColorAt(3, dark)
    expect(dark.getHex()).toBe(0x1c2a1e)
    // Le voyant du mini PC : bleu, en façade, sans marque (il ne clignote pas).
    expect((power.material as THREE.MeshBasicMaterial).color.getHex()).toBe(0x3aa0ff)
    expect(power.userData).toEqual({})
    expect(power.position.x).toBeCloseTo(pc.position.x + 0.065)
  })

  it('dans la caisse du coin, sur le premier : le second switch PoE (le même boîtier) et ses huit voyants de port (une `InstancedMesh`, le switch 2)', () => {
    const [poe] = things
    const second = things[6] as THREE.Mesh
    const lights = things[7] as unknown as THREE.InstancedMesh
    expect(sizeOf(second)).toEqual(sizeOf(poe))
    expect(second.position.y - sizeOf(second).height / 2).toBeCloseTo(poe.position.y + sizeOf(poe).height / 2 + 0.004)
    expect([second.position.x, second.position.z]).toEqual([poe.position.x, poe.position.z].map((value) => expect.closeTo(value)))
    expect([lights.isInstancedMesh, lights.count, lights.userData.portSwitch]).toEqual([true, 8, 2])
  })

  it('sur le meuble noir le plus haut : la box, ronde et blanche, barrée de noir, et le pont Hue sur la caisse noire voisine', () => {
    expect(things).toHaveLength(8)
    // La box (le boîtier, son trait, son voyant) est dans un groupe marqué `userData.freebox`, puis le pont Hue et son anneau dans un groupe marqué `userData.hueBridge`.
    const [freebox, hue] = things.slice(4) as unknown as THREE.Mesh[]
    expect(freebox.userData.freebox).toBe(true)
    expect(hue.userData.hueBridge).toBe(true)
    const [bridge, ring] = hue.children as THREE.Mesh[]
    const [box, stripe, led] = freebox.children as THREE.Mesh[]
    const tallest = Math.max(...LIBRARY_CRATES.filter((crate) => crate[6] === 1).map((crate) => crate[1] + crate[4]))
    const top = LIBRARY_CRATES.find((crate) => crate[6] === 1 && crate[1] + crate[4] === tallest) as number[]
    expect(box.geometry.type).toBe('CylinderGeometry')
    const { radiusTop, height } = (box.geometry as THREE.CylinderGeometry).parameters
    expect([radiusTop, height]).toEqual([0.1, 0.045])
    expect(box.position.y - height / 2).toBeCloseTo(tallest)
    expect(box.position.x).toBeCloseTo(ROOM.xMin + top[2] + top[5] / 2)
    expect(box.position.z).toBeCloseTo(ROOM.zMax - LIBRARY.gap - top[0] - top[3] * 0.35)
    expect((box.material as THREE.MeshStandardMaterial).color.getHex()).toBe(0xf2f2ee)
    // Le trait noir affleure son dessus ; le voyant vert est sur sa tranche.
    expect((stripe.material as THREE.MeshStandardMaterial).color.getHex()).toBe(0x121314)
    expect(stripe.position.y).toBeCloseTo(box.position.y + height / 2 + 0.001)
    expect((led.material as THREE.MeshBasicMaterial).color.getHex()).toBe(0x35d06a)
    expect(led.position.x).toBeCloseTo(box.position.x + 0.101)
    // Le pont Hue : un petit carré du même blanc, posé sur la caisse noire juste à côté de celle de la box (on le clique sans cliquer la box), son anneau bleu à plat sur le dessus.
    expect(bridge.material).toBe(box.material)
    expect([sizeOf(bridge).width, sizeOf(bridge).depth]).toEqual([0.09, 0.09])
    const beside = LIBRARY_CRATES.find((crate) => crate[6] === 1 && crate !== top && Math.abs(crate[0] - (top[0] + top[3])) < 0.02) as number[]
    expect(bridge.position.y - sizeOf(bridge).height / 2).toBeCloseTo(beside[1] + beside[4])
    expect(bridge.position.z).toBeCloseTo(ROOM.zMax - LIBRARY.gap - beside[0] - beside[3] * 0.5)
    expect(Math.abs(bridge.position.z - box.position.z)).toBeGreaterThan(0.15)
    expect(ring.geometry.type).toBe('TorusGeometry')
    expect(ring.rotation.x).toBeCloseTo(Math.PI / 2)
    expect(ring.position.y).toBeGreaterThan(bridge.position.y + sizeOf(bridge).height / 2)
    expect((ring.material as THREE.MeshBasicMaterial).color.getHex()).toBe(0x3aa0ff)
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
