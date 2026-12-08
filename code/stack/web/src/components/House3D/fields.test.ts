import * as THREE from 'three'
import { APPLE_BACK_CAMERA, APPLE_CAMERA, CAGE_CAMERA, CAMERA_FIELD_ARC, CAMERA_FIELD_TOP, GARDEN_CAMERA, GATE_CAMERA, INNER_CAGE_CAMERA, MAST_CAMERA, POTAGER_CAMERA } from './constants'
import { createFields, cutFaces, facesGeometry, facesOutline, fieldFaces, fieldLimits, ownLimits } from './fields'
import { GRASS, LOT } from './garden/constants'
import { gardenX, gardenZ } from './garden/plan'

/** Un cube de 2 m centré sur l'origine, en faces. */
const cube = () => {
  const p = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  return [
    [p(-1, -1, -1), p(1, -1, -1), p(1, 1, -1), p(-1, 1, -1)],
    [p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)],
    [p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)],
    [p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1)],
    [p(-1, -1, -1), p(-1, 1, -1), p(-1, 1, 1), p(-1, -1, 1)],
    [p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), p(1, -1, 1)],
  ]
}
const xs = (faces: THREE.Vector3[][]) => faces.flat().map((point) => point.x)

describe('fieldFaces', () => {
  it('une pyramide : quatre côtés partant de l’objectif et le fond à la portée', () => {
    const faces = fieldFaces(90, 60, 10)
    expect(faces).toHaveLength(5)
    expect(faces.slice(0, 4).every((face) => face.length === 3 && face[0].length() === 0)).toBe(true)
    expect(faces[4].every((corner) => corner.z === 10)).toBe(true)
    expect(Math.max(...xs(faces))).toBeCloseTo(10)
    expect(Math.min(...xs(faces))).toBeCloseTo(-10)
  })

  it('`trimRight` rogne le côté −x (la droite de la caméra), `trimLeft` le côté +x', () => {
    const half = (degrees: number) => Math.tan(THREE.MathUtils.degToRad(degrees)) * 10
    const faces = fieldFaces(90, 60, 10, 15, 5)
    expect(Math.min(...xs(faces))).toBeCloseTo(-half(30))
    expect(Math.max(...xs(faces))).toBeCloseTo(half(40))
  })
})

describe('cutFaces', () => {
  it('garde le côté de la normale et ferme la coupe par une face neuve', () => {
    const faces = cutFaces(cube(), new THREE.Plane(new THREE.Vector3(1, 0, 0), 0))
    expect(Math.min(...xs(faces))).toBeCloseTo(0)
    // Cinq faces du cube restent (celle de x = −1 disparaît), plus la coupe : un carré dans le plan.
    expect(faces).toHaveLength(6)
    const cap = faces[faces.length - 1]
    expect(cap).toHaveLength(4)
    expect(cap.every((point) => Math.abs(point.x) < 1e-9)).toBe(true)
  })

  it('tout du bon côté : rien n’est ajouté ; tout de l’autre : plus rien', () => {
    expect(cutFaces(cube(), new THREE.Plane(new THREE.Vector3(1, 0, 0), 5))).toHaveLength(6)
    expect(cutFaces(cube(), new THREE.Plane(new THREE.Vector3(1, 0, 0), -5))).toEqual([])
  })
})

describe('facesGeometry et facesOutline', () => {
  it('deux triangles par carré pour le remplissage ; chaque arête commune tracée une seule fois', () => {
    expect(facesGeometry(cube()).getAttribute('position').count).toBe(6 * 2 * 3)
    // Les douze arêtes du cube, deux sommets chacune.
    expect(facesOutline(cube()).getAttribute('position').count).toBe(12 * 2)
  })
})

describe('fieldLimits', () => {
  it('le sol, le haut de la maison, trois haies et l’arc en cordes', () => {
    const limits = fieldLimits()
    expect(limits).toHaveLength(5 + CAMERA_FIELD_ARC)
    expect(limits[0].distanceToPoint(new THREE.Vector3(0, GRASS, 0))).toBeCloseTo(0)
    expect(limits[1].distanceToPoint(new THREE.Vector3(0, CAMERA_FIELD_TOP, 0))).toBeCloseTo(0)
  })

  it('les cordes de l’arc gardent le dedans du terrain, du côté du coin autour duquel il tourne', () => {
    const corner = new THREE.Vector3(gardenX(LOT.centerY), 1, gardenZ(LOT.centerX))
    for (const chord of fieldLimits().slice(5)) expect(chord.distanceToPoint(corner)).toBeGreaterThan(0)
  })

  it('par-dessus la haie de l’est : la limite de propriété, plus loin ; un autre sol pour le portail', () => {
    // La normale de la limite de l'est regarde vers −z : plus la constante est grande, plus la limite est loin.
    expect(fieldLimits(true)[4].constant).toBeGreaterThan(fieldLimits()[4].constant)
    expect(fieldLimits(false, -1)[0].distanceToPoint(new THREE.Vector3(0, -1, 0))).toBeCloseTo(0)
  })
})

describe('ownLimits', () => {
  const at = new THREE.Vector3(0, 2, 0)
  const forward = new THREE.Vector3(0, 0, 1)

  it('une limite pour le portail, le pommier, le pommier inversé ; deux pour le salon de jardin et le mât ; aucune pour le potager', () => {
    const count = (name: string) => ownLimits(name, at, forward).length
    expect([GATE_CAMERA, APPLE_CAMERA, APPLE_BACK_CAMERA, GARDEN_CAMERA, MAST_CAMERA, POTAGER_CAMERA].map(count)).toEqual([1, 1, 1, 2, 2, 0])
  })

  it('le plan d’un bord d’obstacle passe par la caméra et garde le côté où elle regarde', () => {
    for (const direction of [forward, forward.clone().negate(), new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0)]) {
      const [edge] = ownLimits(APPLE_BACK_CAMERA, at, direction)
      expect(edge.distanceToPoint(at)).toBeCloseTo(0)
      expect(edge.normal.dot(direction)).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('createFields', () => {
  const setup = () => {
    const root = new THREE.Group()
    const camera = (name: string, x: number, y: number, z: number) => {
      const model = new THREE.Group()
      model.userData.camera = name
      model.position.set(x, y, z)
      root.add(model)
    }
    camera('camera-libre', 0, 2, 0)
    camera(POTAGER_CAMERA, 0, 2, 0)
    camera(MAST_CAMERA, 0, 2, 0)
    camera(GATE_CAMERA, 0, 2, 0)
    camera(CAGE_CAMERA, 0, 2, 0)
    camera(INNER_CAGE_CAMERA, 0, 2, 0)
    // Très loin hors du terrain : tout son champ est coupé.
    camera('trop-loin', 0, 500, 0)
    return { root, show: createFields(root) }
  }
  const fieldsOf = (root: THREE.Object3D) => root.children.filter((child) => child.children.some((part) => part.userData.field === true))

  it('rien n’est calculé tant qu’on ne le demande pas', () => {
    const { root, show } = setup()
    show(false)
    expect(fieldsOf(root)).toHaveLength(0)
  })

  it('une seule fois : un champ par caméra, sauf celles de la volière et celle dont il ne reste rien, puis montré ou caché', () => {
    const { root, show } = setup()
    show(true)
    const [group] = fieldsOf(root)
    expect(group.visible).toBe(true)
    expect(group.children).toHaveLength(4)
    for (const field of group.children as THREE.Mesh[]) {
      expect(field.userData.field).toBe(true)
      expect((field.material as THREE.MeshBasicMaterial).transparent).toBe(true)
      expect(field.children[0]).toBeInstanceOf(THREE.LineSegments)
      // Un clic le traverse.
      const hits: THREE.Intersection[] = []
      field.raycast(new THREE.Raycaster(), hits)
      expect(hits).toHaveLength(0)
    }
    show(false)
    expect(group.visible).toBe(false)
    show(true)
    expect(fieldsOf(root)).toHaveLength(1)
    expect(group.children).toHaveLength(4)
  })
})
