import * as THREE from 'three'
import type { Perch, Places } from '@/components/House3D/garden/birds/types'

// Les lieux d'un petit jardin factice, pour les tests des oiseaux.

/** Un perchoir d'un mètre le long de x, à 1 m de haut. */
export const alongPerch = (over: Partial<Perch> = {}): Perch => ({
  a: new THREE.Vector3(0, 1, 0),
  b: new THREE.Vector3(1, 1, 0),
  ra: 0.02,
  rb: 0.02,
  heading: Math.PI / 2,
  slope: 1,
  marked: false,
  wire: false,
  tag: null,
  ...over,
})

const between = (a: [number, number, number], b: [number, number, number], over: Partial<Perch> = {}): Perch => alongPerch({ a: new THREE.Vector3(...a), b: new THREE.Vector3(...b), ...over })

/** Une mangeoire à 1,30 m au-dessus de l'origine, un fil, une pergola, une table, une branche d'arbre proche et le toit d'une cage. */
export const garden = (): Places => ({
  perches: [
    between([-1, 3, -3], [1, 3, -3], { marked: true, wire: true }),
    between([-1, 2.2, 2], [1, 2.2, 2], { marked: true, tag: 'pergola' }),
    between([-1, 2.2, 6], [1, 2.2, 6], { marked: true, tag: 'pergola' }),
    between([2, 0.74, 0], [3, 0.74, 0], { marked: true, tag: 'table' }),
    between([-3, 1.5, 0], [-2, 1.5, 0]),
    // Trop loin de la mangeoire, puis trop bas.
    between([30, 1.5, 0], [31, 1.5, 0]),
    between([-2, 0.4, 1], [-1, 0.4, 1]),
  ],
  trunks: [],
  roof: { x: [4, 8], z: [-2, 0, 2], y: [2, 2, 1.5] },
  feeder: { matrix: new THREE.Matrix4().makeTranslation(0, 1.3, 0), side: 0.28, above: 1.3, rim: 0.02, wall: 0.01 },
})
