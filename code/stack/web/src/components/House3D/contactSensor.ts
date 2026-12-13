import type * as THREE from 'three'
import { contactSensor } from '@house/objects/devices'

/**
 * Le détecteur d'ouverture (à venir) de la maison, en `at`, tourné vers (nx, nz) ; `magnet` : de quel côté va l'aimant. Marqué pour la vue Matrix
 * (blanc plein) ; le boîtier (`userData.zigbeeEnd`) est le bout du trait venu de la clé.
 */
export const contactSensorAt = (id: string, at: THREE.Vector3, nx: number, nz: number, magnet: 1 | -1 = 1): THREE.Group => {
  const sensor = contactSensor({ magnet })
  sensor.userData.opening = id
  for (const part of sensor.children) Object.assign(part.userData, { openingSensor: true, solid: true })
  sensor.children[0].userData.zigbeeEnd = true
  sensor.position.copy(at)
  sensor.rotation.y = Math.atan2(nx, nz)
  return sensor
}
