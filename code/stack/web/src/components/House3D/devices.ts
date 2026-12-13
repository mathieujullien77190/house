import type * as THREE from 'three'

/** Cache un objet sans toucher à `visible` (que la vue Matrix, les volets et les projets écrivent) : plus aucune couche, donc plus dessiné. */
const hide = (object: THREE.Object3D): void => {
  if (object.userData.layers === undefined) {
    object.userData.layers = object.layers.mask
    object.layers.mask = 0
  }
}

const unhide = (object: THREE.Object3D): void => {
  if (object.userData.layers === undefined) return
  object.layers.mask = object.userData.layers as number
  delete object.userData.layers
}

/**
 * Montre ou cache tout ce qui vient de la bibliothèque d'objets (`@house/objects`, marqué `userData.lib`), avec ce qui y est accroché : ce qui
 * reste à l'écran n'est pas encore dans la bibliothèque.
 */
export const showLibrary = (root: THREE.Object3D, on: boolean): void => {
  root.traverse((object) => {
    if (object.userData.lib === true) object.traverse(on ? unhide : hide)
  })
}
