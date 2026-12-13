import * as THREE from 'three'
import { fakeContext2d, stubCanvasContext } from '@/test/canvas'
import { BULB_OFF, box, bulbBall, canvasTexture, cylinder, fixtureBulb, hueBase, noShadow, seeded, standard, wallSocket, wallSwitch, woodTexture } from './primitives'

describe('seeded', () => {
  it('rend la même suite pour la même graine, entre 0 et 1', () => {
    const first = seeded(11)
    const second = seeded(11)
    const other = seeded(12)
    const values = Array.from({ length: 50 }, () => first())
    expect(values).toEqual(Array.from({ length: 50 }, () => second()))
    expect(values).not.toEqual(Array.from({ length: 50 }, () => other()))
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
    expect(new Set(values).size).toBeGreaterThan(40)
  })
})

describe('canvasTexture', () => {
  it('dessine sur un canevas carré qui se répète', () => {
    const context = fakeContext2d()
    stubCanvasContext(context)
    const draw = vi.fn()
    const texture = canvasTexture(256, draw)
    expect(draw).toHaveBeenCalledExactlyOnceWith(context)
    const canvas = texture.image as HTMLCanvasElement
    expect(canvas.width).toBe(256)
    expect(canvas.height).toBe(256)
    expect(texture.wrapS).toBe(THREE.RepeatWrapping)
    expect(texture.wrapT).toBe(THREE.RepeatWrapping)
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.anisotropy).toBe(4)
  })

  it('sans contexte 2D, la texture reste vide', () => {
    stubCanvasContext(null)
    const draw = vi.fn()
    expect(canvasTexture(64, draw)).toBeInstanceOf(THREE.CanvasTexture)
    expect(draw).not.toHaveBeenCalled()
  })
})

describe('woodTexture', () => {
  it('le fond à la teinte donnée, six bandes, soixante-dix veines ondulées et deux nœuds de trois cernes', () => {
    const context = fakeContext2d()
    stubCanvasContext(context)
    const texture = woodTexture(0x804020, 7)
    expect((texture.image as HTMLCanvasElement).width).toBe(256)
    expect(context.fillRect).toHaveBeenCalledTimes(7)
    expect(context.fillRect).toHaveBeenNthCalledWith(1, 0, 0, 256, 256)
    // Chaque veine part du bord gauche et va jusqu'au bord droit, par pas de 8 px.
    expect(context.moveTo).toHaveBeenCalledTimes(70)
    expect(context.lineTo).toHaveBeenCalledTimes(70 * 32)
    expect((context.lineTo.mock.calls as [number, number][]).filter(([x]) => x === 256)).toHaveLength(70)
    expect(context.ellipse).toHaveBeenCalledTimes(6)
    expect(context.stroke).toHaveBeenCalledTimes(76)
  })

  it('le même dessin pour la même graine, un autre pour une autre', () => {
    const drawn = (seed: number) => {
      const context = fakeContext2d()
      stubCanvasContext(context)
      woodTexture(0x804020, seed)
      return context.fillRect.mock.calls
    }
    expect(drawn(7)).toEqual(drawn(7))
    expect(drawn(7)).not.toEqual(drawn(8))
  })
})

describe('standard', () => {
  it('une couleur : mat, d’un seul côté par défaut', () => {
    const material = standard(0x112233, 0.4)
    expect(material.color.getHex()).toBe(0x112233)
    expect(material.map).toBeNull()
    expect(material.roughness).toBe(0.4)
    expect(material.metalness).toBe(0)
    expect(material.side).toBe(THREE.FrontSide)
  })

  it('une texture, du métal, les deux côtés', () => {
    const texture = new THREE.Texture()
    const material = standard(texture, 0.3, 0.9, THREE.DoubleSide)
    expect(material.map).toBe(texture)
    expect(material.metalness).toBe(0.9)
    expect(material.side).toBe(THREE.DoubleSide)
  })
})

describe('box, cylinder', () => {
  it('un pavé centré à sa place', () => {
    const material = standard(0xffffff, 1)
    const mesh = box(1, 2, 3, material, 4, 5, 6)
    expect(mesh.material).toBe(material)
    expect(mesh.position.toArray()).toEqual([4, 5, 6])
    expect((mesh.geometry as THREE.BoxGeometry).parameters).toMatchObject({ width: 1, height: 2, depth: 3 })
  })

  it('un cylindre à 24 pans par défaut', () => {
    const material = standard(0xffffff, 1)
    const round = cylinder(0.1, 0.2, 0.5, material, 1, 2, 3)
    expect(round.position.toArray()).toEqual([1, 2, 3])
    expect((round.geometry as THREE.CylinderGeometry).parameters).toMatchObject({ radiusTop: 0.1, radiusBottom: 0.2, height: 0.5, radialSegments: 24 })
    expect((cylinder(0.1, 0.1, 1, material, 0, 0, 0, 12).geometry as THREE.CylinderGeometry).parameters.radialSegments).toBe(12)
  })
})

describe('bulbBall', () => {
  it('une boule à sa place', () => {
    const ball = bulbBall(0.05, 1, 2, 3)
    expect((ball.geometry as THREE.SphereGeometry).parameters.radius).toBe(0.05)
    expect(ball.position.toArray()).toEqual([1, 2, 3])
  })
})

describe('noShadow', () => {
  it('marque un objet qui ne porte pas d’ombre, et le rend', () => {
    const tuft = box(1, 1, 1, standard(0xffffff, 1), 0, 0, 0)
    expect(noShadow(tuft)).toBe(tuft)
    expect(tuft.userData.noShadow).toBe(true)
  })
})

describe('fixtureBulb', () => {
  it('marque l’ampoule et lui donne son propre matériau, éteint', () => {
    const shared = new THREE.MeshBasicMaterial({ color: 0xffe2b0 })
    const mesh = cylinder(0.05, 0.05, 0.1, shared, 0, 0, 0)
    expect(fixtureBulb(mesh)).toBe(mesh)
    expect(mesh.userData.fixture).toBe(true)
    expect(mesh.material).not.toBe(shared)
    expect((mesh.material as THREE.MeshBasicMaterial).color.getHex()).toBe(BULB_OFF)
    expect(mesh.userData.fixtureName).toBeUndefined()
  })

  it('retient le nom de la lampe Hue qui l’allume', () => {
    expect(fixtureBulb(bulbBall(0.05, 0, 0, 0), 'salon').userData).toEqual({ fixture: true, fixtureName: 'salon', lib: true })
  })

  it('un globe rond reçoit le culot d’une ampoule Hue et passe dans la bibliothèque ; une autre forme non', () => {
    const ball = fixtureBulb(bulbBall(0.05, 0, 0, 0))
    expect(ball.userData.lib).toBe(true)
    expect(ball.children.map((part) => part.position.y)).toEqual([expect.closeTo(0.0575), expect.closeTo(0.1025)])
    const tube = fixtureBulb(cylinder(0.05, 0.05, 0.1, standard(0xffffff, 1), 0, 0, 0))
    expect(tube.userData.lib).toBeUndefined()
    expect(tube.children).toHaveLength(0)
  })
})

describe('hueBase', () => {
  it('le col et le culot à vis au-dessus du globe, ou en dessous, sans ombre', () => {
    const [collar, screw] = hueBase(0.1)
    expect((collar.geometry as THREE.CylinderGeometry).parameters).toMatchObject({ radiusTop: 0.05, radiusBottom: expect.closeTo(0.087), height: 0.1 })
    expect((screw.material as THREE.MeshStandardMaterial).metalness).toBe(0.8)
    expect(screw.position.y).toBeGreaterThan(collar.position.y)
    expect(collar.rotation.x).toBe(0)
    expect([collar, screw].map((part) => part.userData.noShadow)).toEqual([true, true])
    const [under, low] = hueBase(0.1, -1)
    expect([under.position.y, low.position.y]).toEqual([expect.closeTo(-0.115), expect.closeTo(-0.205)])
    expect(under.rotation.x).toBe(Math.PI)
  })
})

describe('wallSocket, wallSwitch', () => {
  /** La direction vers laquelle regarde le devant d'une plaque (l'axe z de son groupe). */
  const frontOf = (plate: THREE.Group) => new THREE.Vector3(0, 0, 1).applyQuaternion(plate.quaternion)

  it('une prise : sa plaque blanche de 8 cm, le puits rond et deux trous sombres, à sa place et tournée vers la pièce', () => {
    const socket = wallSocket(1, 0.3, 2, new THREE.Vector3(-1, 0, 0))
    expect(socket.position.toArray()).toEqual([1, 0.3, 2])
    const [plate, well, ...holes] = socket.children as THREE.Mesh[]
    expect((plate.geometry as THREE.BoxGeometry).parameters).toMatchObject({ width: 0.08, height: 0.08, depth: 0.01 })
    expect(well.material).toBe(plate.material)
    expect((well.geometry as THREE.CylinderGeometry).parameters.radiusTop).toBe(0.022)
    expect(holes.map((hole) => hole.position.x)).toEqual([-0.01, 0.01])
    expect((holes[0].material as THREE.MeshStandardMaterial).color.getHex()).toBe(0x2a2c2f)
    expect(frontOf(socket).x).toBeCloseTo(-1)
    expect(frontOf(socket).z).toBeCloseTo(0)
  })

  it('un interrupteur : une touche large, ou deux étroites côte à côte ; toutes les plaques partagent le même matériau', () => {
    const single = wallSwitch(0, 1.15, 0, new THREE.Vector3(0, 0, 1))
    const double = wallSwitch(0, 1.25, 0, new THREE.Vector3(0, 0, 1), 2)
    const keys = (plate: THREE.Group) => (plate.children as THREE.Mesh[]).slice(1)
    expect(keys(single).map((key) => (key.geometry as THREE.BoxGeometry).parameters.width)).toEqual([0.052])
    expect(keys(single)[0].position.x).toBe(0)
    expect(keys(double).map((key) => (key.geometry as THREE.BoxGeometry).parameters.width)).toEqual([0.025, 0.025])
    expect(keys(double)[0].position.x).toBeCloseTo(-0.0135)
    expect(keys(double)[1].position.x).toBeCloseTo(0.0135)
    expect((double.children[0] as THREE.Mesh).material).toBe((single.children[0] as THREE.Mesh).material)
    expect((wallSocket(0, 0, 0, new THREE.Vector3(1, 0, 0)).children[0] as THREE.Mesh).material).toBe((single.children[0] as THREE.Mesh).material)
    expect(frontOf(double).z).toBeCloseTo(1)
  })
})
