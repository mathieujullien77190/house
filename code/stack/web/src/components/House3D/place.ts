import type * as THREE from 'three'

// La pose dans la scène des objets du paquet `@house/objects`, construits autour de leur propre origine.

/** Déplace les morceaux d'un objet de (x, y, z) ; son groupe reste à l'origine, avec ses marques. */
export const shifted = <T extends THREE.Object3D>(object: T, x: number, y: number, z: number): T => {
  for (const child of object.children) child.position.set(child.position.x + x, child.position.y + y, child.position.z + z)
  return object
}

/** Verse les morceaux d'un objet directement dans `parent`, déplacés de (x, y, z) : pour un objet dont le groupe ne porte rien. */
export const spread = (parent: THREE.Object3D, object: THREE.Object3D, x: number, y: number, z: number): void => {
  parent.add(...shifted(object, x, y, z).children)
}
