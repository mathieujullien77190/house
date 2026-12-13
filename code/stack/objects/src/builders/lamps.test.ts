import * as THREE from 'three'
import { stubCanvasContext } from '@/test/canvas'
import { ceilingBulb, coneShadePendant, domePendant, juteSconce, underLamp, wickerBallLamp, wickerCeilingLamp } from './lamps'

const meshesOf = (root: THREE.Object3D): THREE.Mesh[] => {
  const meshes: THREE.Mesh[] = []
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh)
  })
  return meshes
}
/** L'ampoule que la maison allume. */
const bulbOf = (root: THREE.Object3D): THREE.Mesh => meshesOf(root).find((mesh) => mesh.userData.fixture === true)!
const boundsOf = (root: THREE.Object3D): THREE.Box3 => new THREE.Box3().setFromObject(root)

beforeEach(() => {
  stubCanvasContext(null)
})

describe('les luminaires au plafond', () => {
  const hung = [domePendant, wickerCeilingLamp, ceilingBulb, coneShadePendant]

  it('pendus au plafond voulu, leur ampoule au nom de la lampe Hue', () => {
    for (const build of hung) {
      expect(boundsOf(build()).max.y).toBeCloseTo(2.36)
      const lamp = build({}, { ceiling: 2.6, name: 'entrée' })
      expect(boundsOf(lamp).max.y).toBeCloseTo(2.6)
      expect(bulbOf(lamp).userData.fixtureName).toBe('entrée')
    }
  })

  it('le plafonnier en osier et l’ampoule nue descendent avec le plafond ; les suspensions gardent leur ampoule à sa hauteur', () => {
    const height = (lamp: THREE.Object3D) => bulbOf(lamp).position.y
    expect(height(wickerCeilingLamp({}, { ceiling: 2.6 })) - height(wickerCeilingLamp())).toBeCloseTo(0.24)
    expect(height(ceilingBulb({}, { ceiling: 2.6 })) - height(ceilingBulb())).toBeCloseTo(0.24)
    expect([height(domePendant({}, { ceiling: 2.6 })), height(coneShadePendant({}, { ceiling: 2.6 }))]).toEqual([1.9, 1.98])
  })

  it('avec les matières données', () => {
    const [lamp, shade] = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()]
    const uses = (root: THREE.Object3D, material: THREE.Material) => meshesOf(root).filter((mesh) => mesh.material === material).length
    expect(uses(domePendant({ lamp }), lamp)).toBe(2)
    expect([uses(wickerCeilingLamp({ lamp, shade }), lamp), uses(wickerCeilingLamp({ lamp, shade }), shade)]).toEqual([2, 1])
    expect(uses(ceilingBulb({ lamp }), lamp)).toBe(2)
    expect([uses(coneShadePendant({ black: lamp, wicker: shade }), lamp), uses(coneShadePendant({ black: lamp, wicker: shade }), shade)]).toEqual([3, 1])
    expect(uses(underLamp({ lamp }), lamp)).toBe(1)
    expect(uses(juteSconce({ black: lamp }), lamp)).toBe(2)
  })
})

describe('les autres luminaires', () => {
  it('l’applique sous plafond : sous la surface qui la porte', () => {
    const lamp = underLamp({}, { name: 'escalier' })
    expect(lamp.children[0].position.y).toBe(-0.008)
    expect(bulbOf(lamp).position.y).toBe(-0.05)
    expect(bulbOf(lamp).userData.fixtureName).toBe('escalier')
    // La platine affleure la surface.
    expect(boundsOf(underLamp().children[0]).max.y).toBeCloseTo(0, 2)
  })

  it('la boule d’osier : posée au sol, à claire-voie, sans ombre, l’ampoule au milieu', () => {
    const lamp = wickerBallLamp({ name: 'perruches', color: 0x112233 })
    const cage = lamp.children[0] as THREE.Mesh
    const material = cage.material as THREE.MeshStandardMaterial
    expect([material.wireframe, material.color.getHex(), cage.userData.noShadow]).toEqual([true, 0x112233, true])
    expect(bulbOf(lamp).position.y).toBe(cage.position.y)
    expect(bulbOf(lamp).userData.fixtureName).toBe('perruches')
    expect(boundsOf(wickerBallLamp()).min.y).toBeGreaterThanOrEqual(0)
  })

  it('l’applique à cage de jute : elle s’avance du mur vers −x, l’ampoule dans la cage', () => {
    const lamp = juteSconce({}, { name: 'sas' })
    const bounds = boundsOf(lamp)
    expect(bounds.max.x).toBeLessThan(0.001)
    expect(bounds.min.x).toBeCloseTo(-0.36)
    const cage = meshesOf(lamp).find((mesh) => mesh.geometry.type === 'OctahedronGeometry')!
    expect(bulbOf(lamp).position.toArray()).toEqual(cage.position.toArray())
    expect(bulbOf(lamp).userData.fixtureName).toBe('sas')
  })
})
