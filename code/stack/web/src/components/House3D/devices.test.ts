import * as THREE from 'three'
import { showLibrary } from './devices'

const stage = () => {
  const root = new THREE.Group()
  const object = new THREE.Group()
  object.userData.lib = true
  // Ce qui est accroché à un objet de la bibliothèque part avec lui, même sans la marque (les cercles de la vue Matrix).
  const hung = new THREE.Mesh()
  hung.layers.set(1)
  object.add(hung)
  const own = new THREE.Mesh()
  root.add(object, own)
  return { root, object, hung, own }
}

describe('showLibrary', () => {
  it('caché : plus aucune couche pour les objets de la bibliothèque, sans toucher à `visible` ; le reste ne bouge pas', () => {
    const { root, object, hung, own } = stage()
    showLibrary(root, false)
    expect([object.layers.mask, hung.layers.mask, own.layers.mask]).toEqual([0, 0, 1])
    expect([object.visible, hung.visible]).toEqual([true, true])
  })

  it('remontré : chacun retrouve sa couche, même après deux masquages', () => {
    const { root, object, hung } = stage()
    showLibrary(root, false)
    showLibrary(root, false)
    showLibrary(root, true)
    expect([object.layers.mask, hung.layers.mask]).toEqual([1, 2])
    expect(object.userData).toEqual({ lib: true })
    expect(hung.userData).toEqual({})
  })

  it('montrer ce qui n’a jamais été caché ne change rien', () => {
    const { root, hung } = stage()
    showLibrary(root, true)
    expect(hung.layers.mask).toBe(2)
  })
})
