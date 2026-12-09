import * as THREE from 'three'
import { tuftsAround } from './grass'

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
