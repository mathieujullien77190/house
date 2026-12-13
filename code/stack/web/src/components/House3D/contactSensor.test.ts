import * as THREE from 'three'
import { contactSensorAt } from './contactSensor'

const places = (sensor: THREE.Group) => {
  sensor.updateMatrixWorld(true)
  return sensor.children.slice(0, 2).map((part) => part.getWorldPosition(new THREE.Vector3()))
}

describe('contactSensorAt', () => {
  it('le détecteur posé à sa place, au nom de son emplacement, plein en vue Matrix, le boîtier au bout du trait Zigbee', () => {
    const sensor = contactSensorAt('porte', new THREE.Vector3(1, 2, 3), 0, 1)
    expect(sensor.position.toArray()).toEqual([1, 2, 3])
    expect(sensor.userData.opening).toBe('porte')
    for (const part of sensor.children) expect(part.userData).toMatchObject({ openingSensor: true, solid: true, lib: true })
    expect(sensor.children.map((part) => part.userData.zigbeeEnd === true)).toEqual([true, false, false])
  })

  it('tourné vers (nx, nz), l’aimant du côté demandé', () => {
    const facing = (sensor: THREE.Group) => new THREE.Vector3(0, 0, 1).applyQuaternion(sensor.quaternion)
    const east = contactSensorAt('a', new THREE.Vector3(), 1, 0)
    expect(facing(east).x).toBeCloseTo(1)
    const [body, magnet] = places(east)
    expect(magnet.z - body.z).toBeCloseTo(-0.028)
    const [left, other] = places(contactSensorAt('b', new THREE.Vector3(), 0, 1, -1))
    expect(other.x - left.x).toBeCloseTo(-0.028)
  })
})
