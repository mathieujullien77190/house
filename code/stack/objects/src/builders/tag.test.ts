import * as THREE from 'three'
import { buildAnimated } from './birds/model'
import { hueSensor, standard } from './primitives'
import { lib } from './tag'

const marksOf = (root: THREE.Object3D): unknown[] => {
  const marks: unknown[] = []
  root.traverse((child) => marks.push(child.userData.lib))
  return marks
}

describe('lib', () => {
  it('marque tout ce que le constructeur dessine, et rend son résultat avec les mêmes paramètres', () => {
    const child = new THREE.Object3D()
    const group = new THREE.Group().add(child)
    const build = vi.fn<(count: number, name: string) => THREE.Group>(() => group)
    expect(lib(build)(3, 'a')).toBe(group)
    expect(build).toHaveBeenCalledExactlyOnceWith(3, 'a')
    expect(marksOf(group)).toEqual([true, true])
  })

  it('marque chaque objet d’une liste', () => {
    const sensor = hueSensor(standard(0xffffff, 1), standard(0, 1), new THREE.Vector3(), new THREE.Vector3(0, 0, 1))
    expect(sensor.map((part) => part.userData.lib)).toEqual([true, true])
  })

  it('les animaux sont marqués aussi', () => {
    const marks = marksOf(buildAnimated('sparrow').bird)
    expect(marks.length).toBeGreaterThan(1)
    expect(marks.every((mark) => mark === true)).toBe(true)
  })
})
