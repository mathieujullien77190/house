import type * as THREE from 'three'

// La pose dans la scène des objets du paquet `@house/objects`, construits autour de leur propre origine.

/** Déplace les morceaux d'un objet de (x, y, z) ; son groupe reste à l'origine, avec ses marques. */
export const shifted = <T extends THREE.Object3D>(object: T, x: number, y: number, z: number): T => {
  for (const child of object.children) child.position.set(child.position.x + x, child.position.y + y, child.position.z + z)
  return object
}

/**
 * Accroche un objet tourné vers +z : ses morceaux, tournés de `turn` autour de la verticale puis posés en (x, y, z), vont dans `parent`.
 * (Calcul direct, sans quaternion : un quart de tour reste exact.)
 */
export const hung = (parent: THREE.Object3D, object: THREE.Object3D, x: number, y: number, z: number, turn: number): void => {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  for (const child of object.children) {
    const { x: across, y: up, z: out } = child.position
    child.position.set(x + across * cos + out * sin, y + up, z + out * cos - across * sin)
    child.rotation.y += turn
  }
  parent.add(...object.children)
}

/** Verse les morceaux d'un objet directement dans `parent`, déplacés de (x, y, z) : pour un objet dont le groupe ne porte rien. */
export const spread = (parent: THREE.Object3D, object: THREE.Object3D, x: number, y: number, z: number): void => {
  parent.add(...shifted(object, x, y, z).children)
}
