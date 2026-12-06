import * as THREE from 'three'

export type PerchTag = 'pergola' | 'table'

/** Un perchoir marqué sur un objet du jardin : ses deux bouts (repère du groupe qui le porte) et le rayon de ce que l'oiseau y serre (0 : une surface plate). */
export interface PerchMark {
  from: [number, number, number]
  to: [number, number, number]
  radius: number
  /** Le fil électrique (un oiseau peut ne se poser que là). */
  wire: boolean
  /** Ce que c'est, quand les oiseaux ont à le choisir. */
  tag: PerchTag | null
}

/** Le toit de la cage où marche le renard (repère du groupe) : sa largeur (x), son bord, son arête et son autre bord (z), et la hauteur de chacun des trois. */
export interface RoofMark {
  x: [number, number]
  z: [number, number, number]
  y: [number, number, number]
}

/** Marque ce toit (`userData.foxRoof`, un repère vide, comme `markPerch`). */
export const markRoof = (group: THREE.Object3D, roof: RoofMark): void => {
  const marker = new THREE.Object3D()
  marker.userData.foxRoof = roof
  group.add(marker)
}

/**
 * Marque un endroit où les oiseaux peuvent se poser, de `from` à `to` (repère de `group`) : le dessus d'une planche, d'un câble, d'un rebord. Un repère vide
 * (`userData.birdPerch` ; `wire` : c'est le fil électrique) est ajouté au groupe : il ne se dessine pas et n'empêche pas de fondre le décor.
 */
export const markPerch = (group: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, radius = 0, wire = false, tag: PerchTag | null = null): void => {
  const marker = new THREE.Object3D()
  const mark: PerchMark = { from: [from.x, from.y, from.z], to: [to.x, to.y, to.z], radius, wire, tag }
  marker.userData.birdPerch = mark
  group.add(marker)
}
