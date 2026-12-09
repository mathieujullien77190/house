import type * as THREE from 'three'
import { reolinkCamera } from '@house/objects/reolink'

/**
 * Une caméra Reolink de la maison (`reolinkCamera`) posée à `at` (la rotule) et tournée vers `target`, dans le repère de son parent. `camera` est le nom
 * de la vraie caméra, gardé dans `userData.camera` : un clic sur le modèle l'ouvre.
 */
export const reolink = (at: THREE.Vector3, target: THREE.Vector3, camera: string): THREE.Group => {
  const eye = reolinkCamera()
  eye.position.copy(at)
  eye.lookAt(target)
  eye.userData.camera = camera
  return eye
}
