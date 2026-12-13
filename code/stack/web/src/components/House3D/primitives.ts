// Les formes et matières de base vivent dans le paquet `@house/objects` : une seule source, que la scène et la galerie partagent.
import type * as THREE from 'three'
export * from '@house/objects/primitives'

/** Un luminaire sans lampe Hue : son ampoule reste éteinte, sans clic ni repère en vue Matrix. */
export const unplugged = (object: THREE.Object3D): THREE.Object3D => {
  object.traverse((child) => delete child.userData.fixture)
  return object
}
