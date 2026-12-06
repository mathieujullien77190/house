import * as THREE from 'three'
import { markPerch, markRoof } from './perches'
import type { RoofMark } from './perches'

describe('markPerch', () => {
  it('un repère vide : les deux bouts, le rayon serré, le fil et l’étiquette ; une surface plate par défaut', () => {
    const group = new THREE.Group()
    markPerch(group, new THREE.Vector3(1, 2, 3), new THREE.Vector3(4, 5, 6))
    markPerch(group, new THREE.Vector3(), new THREE.Vector3(1, 0, 0), 0.01, true, 'pergola')
    expect(group.children.map((child) => child.userData.birdPerch)).toEqual([
      { from: [1, 2, 3], to: [4, 5, 6], radius: 0, wire: false, tag: null },
      { from: [0, 0, 0], to: [1, 0, 0], radius: 0.01, wire: true, tag: 'pergola' },
    ])
    expect(group.children.every((child) => !(child as THREE.Mesh).isMesh)).toBe(true)
  })
})

describe('markRoof', () => {
  it('un repère vide qui porte le toit', () => {
    const group = new THREE.Group()
    const roof: RoofMark = { x: [0, 1], z: [0, 1, 2], y: [3, 3, 2] }
    markRoof(group, roof)
    expect(group.children).toHaveLength(1)
    expect(group.children[0].userData.foxRoof).toBe(roof)
  })
})
