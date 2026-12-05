import * as THREE from 'three'
import { createPortLights, PORT_OFF, PORT_ON, PORTS_PER_SWITCH, portLightsOf } from './ports'

const colorOf = (mesh: THREE.InstancedMesh, port: number): number => {
  const color = new THREE.Color()
  mesh.getColorAt(port, color)
  return color.getHex()
}

describe('portLightsOf', () => {
  it('huit voyants sombres, marqués du numéro du switch', () => {
    const mesh = portLightsOf(2, (port) => new THREE.Vector3(port * 0.01, 0, 0), new THREE.MeshBasicMaterial())
    expect(mesh.count).toBe(PORTS_PER_SWITCH)
    expect(mesh.userData.portSwitch).toBe(2)
    for (let port = 0; port < PORTS_PER_SWITCH; port += 1) expect(colorOf(mesh, port)).toBe(PORT_OFF)
    const matrix = new THREE.Matrix4()
    mesh.getMatrixAt(3, matrix)
    expect(new THREE.Vector3().setFromMatrixPosition(matrix).x).toBeCloseTo(0.03)
  })
})

describe('createPortLights', () => {
  it('un port alimenté devient vert sur son switch, les autres restent sombres ; une scène sans voyants n’a rien à faire', () => {
    const root = new THREE.Group()
    const one = portLightsOf(1, () => new THREE.Vector3(), new THREE.MeshBasicMaterial())
    const two = portLightsOf(2, () => new THREE.Vector3(), new THREE.MeshBasicMaterial())
    root.add(one, two, new THREE.Group())
    const lights = createPortLights(root)
    lights.apply({ '1:3': true, '2:1': true, '2:2': false })
    expect(colorOf(one, 2)).toBe(PORT_ON)
    expect(colorOf(one, 0)).toBe(PORT_OFF)
    expect(colorOf(two, 0)).toBe(PORT_ON)
    expect(colorOf(two, 1)).toBe(PORT_OFF)
    expect(one.instanceColor?.version).toBeGreaterThan(0)
    lights.apply({})
    expect(colorOf(one, 2)).toBe(PORT_OFF)
    expect(() => createPortLights(new THREE.Group()).apply({ '1:1': true })).not.toThrow()
  })
})
