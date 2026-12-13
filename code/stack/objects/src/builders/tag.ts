import type * as THREE from 'three'

type Made = THREE.Object3D | readonly THREE.Object3D[]

const tag = (made: Made): void => {
  for (const object of Array.isArray(made) ? made : [made as THREE.Object3D]) object.traverse((child: THREE.Object3D) => (child.userData.lib = true))
}

/**
 * Marque tout ce qu'un constructeur de la bibliothèque dessine (`userData.lib`) : la vue 3D de la maison peut le cacher, pour voir ce qui n'est
 * pas encore dans la bibliothèque. Le type du constructeur est rendu tel quel (ses valeurs par défaut gardent le leur).
 */
export const lib = <F>(build: F): F =>
  ((...args: unknown[]) => {
    const made = (build as (...all: unknown[]) => Made)(...args)
    tag(made)
    return made
  }) as F
