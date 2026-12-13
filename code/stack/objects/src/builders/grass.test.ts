import * as THREE from 'three'
import { grassField, tuftsAround } from './grass'
import { seeded } from './primitives'

describe('tuftsAround', () => {
  it('des bouquets en anneau autour d’un point, toujours les mêmes, sans ombre', () => {
    const center = new THREE.Vector3(1, 0.5, 2)
    const tufts = tuftsAround(center, 12, 0.1, 0.3, 1, 5)
    expect(tufts.count).toBe(12)
    expect(tufts.userData.noShadow).toBe(true)
    const matrix = new THREE.Matrix4()
    for (let index = 0; index < tufts.count; index += 1) {
      tufts.getMatrixAt(index, matrix)
      const at = new THREE.Vector3().setFromMatrixPosition(matrix)
      expect(Math.hypot(at.x - center.x, at.z - center.z)).toBeLessThanOrEqual(0.3 + 1e-6)
      expect(at.y).toBeCloseTo(0.5)
    }
  })
})

describe('grassField', () => {
  it('un seul maillage : un bouquet à chaque place donnée, chacun de son vert', () => {
    const places = [new THREE.Matrix4().makeTranslation(1, 0, 2), new THREE.Matrix4().makeTranslation(3, 0, 4)]
    const field = grassField(places, seeded(5))
    expect(field.count).toBe(2)
    expect(field.userData.lib).toBe(true)
    const matrix = new THREE.Matrix4()
    field.getMatrixAt(1, matrix)
    expect(matrix.elements).toEqual(places[1].elements)
    const [one, two] = [0, 1].map((index) => {
      const tint = new THREE.Color()
      field.getColorAt(index, tint)
      return tint.getHex()
    })
    expect(one).not.toBe(two)
  })
})
