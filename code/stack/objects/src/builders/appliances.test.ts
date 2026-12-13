import * as THREE from 'three'
import { portableHeater, washingMachine } from './appliances'

const materialOf = (mesh: THREE.Object3D) => (mesh as THREE.Mesh).material as THREE.MeshStandardMaterial
const boundsOf = (root: THREE.Object3D): THREE.Box3 => new THREE.Box3().setFromObject(root)

describe('les appareils ménagers', () => {
  it('la machine à laver : 60 cm de côté hublot compris, posée au sol', () => {
    const bounds = boundsOf(washingMachine())
    expect([bounds.min.x, bounds.max.x, bounds.min.y, bounds.max.y, bounds.min.z]).toEqual([-0.3, 0.3, 0, 0.85, -0.3].map((value) => expect.closeTo(value)))
    expect(bounds.max.z).toBeCloseTo(0.3, 2)
    const small = boundsOf(washingMachine({ side: 0.5, tall: 0.7 }))
    expect(small.max.x).toBeCloseTo(0.25)
    expect(small.max.y).toBeCloseTo(0.7)
  })

  it('le radiateur : sept ailettes, à sa couleur, et en dernier un voyant au matériau à lui', () => {
    const heater = portableHeater({ color: 0x112233 })
    expect(heater.children).toHaveLength(12)
    expect(heater.children.filter((part) => materialOf(part).color.getHex() === 0x112233)).toHaveLength(8)
    const led = materialOf(heater.children[heater.children.length - 1])
    expect(led.color.getHex()).toBe(0x4a4640)
    expect(heater.children.filter((part) => materialOf(part) === led)).toHaveLength(1)
    expect(materialOf(portableHeater().children[0]).color.getHex()).toBe(0xeeeeea)
    expect(boundsOf(heater).min.y).toBeCloseTo(0)
  })
})
