import * as THREE from 'three'
import { acUnit, contactSensor, espBoard, espCamera, freebox, googleMini, hueBridge, hueBulb, hueSpot, miniPc, poeSwitch, smartphone, smartPlug, tvPlayer, zigbeeKey } from './devices'

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const meshes: THREE.Mesh[] = []
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh)
  })
  return meshes
}
const materialOf = (mesh: THREE.Object3D) => (mesh as THREE.Mesh).material as THREE.MeshStandardMaterial
const colorsOf = (root: THREE.Object3D): number[] => meshesOf(root).map((mesh) => materialOf(mesh).color.getHex())
const boundsOf = (root: THREE.Object3D): THREE.Box3 => new THREE.Box3().setFromObject(root)
const sizeOf = (root: THREE.Object3D): THREE.Vector3 => boundsOf(root).getSize(new THREE.Vector3())

describe('les appareils connectés', () => {
  it('le détecteur d’ouverture : son aimant du côté voulu', () => {
    expect(contactSensor().children[1].position.x).toBeCloseTo(0.028)
    expect(contactSensor({ magnet: -1 }).children[1].position.x).toBeCloseTo(-0.028)
    expect(colorsOf(contactSensor({ color: 0x112233 }))).toEqual([0x112233, 0x112233, 0x2f6fbf])
  })

  it('le spot Hue plat : sous le plafond, son disque en second, qui éclaire ou non', () => {
    const lit = hueSpot({ color: 0x112233 })
    expect(boundsOf(lit).max.y).toBeCloseTo(0)
    expect(materialOf(lit.children[1]).emissive.getHex()).toBe(0x112233)
    const ring = new THREE.MeshStandardMaterial()
    const off = hueSpot({ on: false, ring })
    expect(materialOf(off.children[0])).toBe(ring)
    expect([materialOf(off.children[1]).color.getHex(), materialOf(off.children[1]).emissive.getHex()]).toEqual([0xdedbd2, 0])
  })

  it('les ampoules Hue : boule, flamme et spot à deux broches, culot posé en bas', () => {
    const [ball, flame, spot] = (['e27', 'candle', 'gu10'] as const).map((shape) => hueBulb({ shape, color: 0x112233 }))
    for (const bulb of [ball, flame, spot]) {
      expect(boundsOf(bulb).min.y).toBeCloseTo(0)
      expect(meshesOf(bulb).filter((mesh) => materialOf(mesh).emissive?.getHex() === 0x112233)).toHaveLength(1)
    }
    expect(spot.children).toHaveLength(4)
    expect(flame.children[flame.children.length - 1].scale.y).toBe(1.9)
    expect(sizeOf(flame).y).toBeGreaterThan(sizeOf(ball).y)
    expect(sizeOf(ball).y).toBeGreaterThan(sizeOf(spot).y)
    for (const shape of ['e27', 'candle', 'gu10'] as const) expect(meshesOf(hueBulb({ shape, on: false })).some((mesh) => (materialOf(mesh).emissive?.getHex() ?? 0) !== 0)).toBe(false)
  })

  it('le switch PoE : huit prises, ses voyants s’il les garde, à la largeur voulue', () => {
    expect(poeSwitch().children).toHaveLength(17)
    expect(poeSwitch({ leds: false }).children).toHaveLength(9)
    expect(sizeOf(poeSwitch({ long: 0.3 })).x).toBeCloseTo(0.3)
  })

  it('la carte ESP32 : deux rangées de quinze broches, avec ou sans antenne', () => {
    const board = espBoard()
    expect(board.children).toHaveLength(34)
    expect(espBoard({ antenna: false }).children).toHaveLength(33)
    expect(meshesOf(board).filter((mesh) => materialOf(mesh).color.getHex() === 0xc9a227)).toHaveLength(30)
  })

  it('l’enceinte à la couleur de son tissu, quatre points de lumière', () => {
    const colors = colorsOf(googleMini({ color: 0x112233 }))
    expect(colors).toContain(0x112233)
    expect(colors.filter((color) => color === 0xffffff)).toHaveLength(4)
    expect(colorsOf(googleMini())).toContain(0x9a9da1)
  })

  it('la clim : les matières données, et un voyant au matériau à lui en troisième', () => {
    const [body, bar] = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()]
    const unit = acUnit({ body, bar })
    expect(materialOf(unit.children[0])).toBe(body)
    expect(materialOf(unit.children[1])).toBe(bar)
    expect(materialOf(unit.children[2])).not.toBe(materialOf(acUnit({ body, bar }).children[2]))
    expect(colorsOf(acUnit())[2]).toBe(0x8a8f96)
  })

  it('posés sur leur base, à leur vraie taille', () => {
    const sizes: [THREE.Group, number][] = [
      [zigbeeKey(), 0.028],
      [hueBridge(), 0.09],
      [freebox(), 0.2],
      [tvPlayer(), 0.19],
      [miniPc(), 0.128],
      [espCamera(), 0.027],
      [smartPlug(), 0.058],
      [smartphone(), 0.07],
    ]
    for (const [device, wide] of sizes) {
      expect(boundsOf(device).min.y).toBeCloseTo(0)
      expect(sizeOf(device).x).toBeCloseTo(wide)
    }
  })
})
