import * as THREE from 'three'
import { fakeContext2d, stubCanvasContext } from '@/test/canvas'
import { createCables, extendCable, shortenCable } from './cables'
import { CABLE_COLOR, CABLE_START, CABLE_STEP } from './constants'

type Points = [number, number, number][]

describe('extendCable', () => {
  it('le premier pas ajoute un sommet, dans la direction demandée (haut : +y)', () => {
    const points = extendCable([CABLE_START], 'up')
    expect(points).toHaveLength(2)
    expect(points[1][1]).toBeCloseTo(CABLE_START[1] + CABLE_STEP)
    expect(points[1][0]).toBeCloseTo(CABLE_START[0])
  })
  it('un pas dans le prolongement rallonge le dernier tronçon sans ajouter de sommet', () => {
    let points: Points = [CABLE_START]
    for (let step = 0; step < 3; step += 1) points = extendCable(points, 'up')
    expect(points).toHaveLength(2)
    expect(points[1][1]).toBeCloseTo(CABLE_START[1] + 3 * CABLE_STEP)
  })
  it('un changement de direction (ou le sens contraire) ajoute un sommet', () => {
    const up = extendCable([CABLE_START], 'up')
    const turn = extendCable(up, 'left')
    expect(turn).toHaveLength(3)
    expect(turn[2][0]).toBeCloseTo(CABLE_START[0] + CABLE_STEP)
    const back = extendCable(up, 'down')
    expect(back).toHaveLength(3)
    expect(back[2][1]).toBeCloseTo(CABLE_START[1])
    // Une direction qui garde une composante hors de l'axe du tronçon n'est pas un prolongement.
    expect(extendCable(turn, 'forward')).toHaveLength(4)
  })
})

describe('shortenCable', () => {
  it('un câble réduit à son départ ne change pas', () => {
    const points: Points = [CABLE_START]
    expect(shortenCable(points)).toBe(points)
  })
  it('retire un pas du dernier tronçon, ou son sommet quand il n’a plus qu’un pas ; l’inverse d’extendCable', () => {
    let points: Points = [CABLE_START]
    for (const direction of ['up', 'up', 'left'] as const) points = extendCable(points, direction)
    expect(points).toHaveLength(3)
    const shorter = shortenCable(points)
    expect(shorter).toHaveLength(2)
    expect(shorter[1][1]).toBeCloseTo(CABLE_START[1] + 2 * CABLE_STEP)
    const shortest = shortenCable(shorter)
    expect(shortest).toHaveLength(2)
    expect(shortest[1][1]).toBeCloseTo(CABLE_START[1] + CABLE_STEP)
    expect(shortenCable(shortest)).toEqual([CABLE_START])
  })
})

describe('createCables', () => {
  beforeEach(() => {
    stubCanvasContext(fakeContext2d())
  })
  const cableOf = (points: Points) => ({ id: 'c1', points })
  const meshes = (root: THREE.Object3D) => {
    const found: THREE.Mesh[] = []
    root.traverse((object) => {
      if (object.userData.cable === true) found.push(object as THREE.Mesh)
    })
    return found
  }
  const sprites = (root: THREE.Object3D) => {
    const found: THREE.Sprite[] = []
    root.traverse((object) => {
      if ((object as THREE.Sprite).isSprite) found.push(object as THREE.Sprite)
    })
    return found
  }

  it('cachés au départ ; `show` les montre ou les cache', () => {
    const root = new THREE.Group()
    const layer = createCables(root)
    const group = root.getObjectByName('cables') as THREE.Group
    expect(group.visible).toBe(false)
    layer.show(true)
    expect(group.visible).toBe(true)
    layer.show(false)
    expect(group.visible).toBe(false)
  })
  it('un tronçon par paire de sommets, un nœud par sommet, une icône RJ45 au milieu de chaque câble, tous de la couleur des câbles', () => {
    const root = new THREE.Group()
    const layer = createCables(root)
    layer.apply([cableOf([[0, 0, 0], [0, 1, 0], [1, 1, 0]]), { id: 'c2', points: [[5, 0, 0], [5, 0, 1]] }])
    // Cable 1 : 2 tronçons et 3 nœuds ; câble 2 : 1 tronçon et 2 nœuds.
    expect(meshes(root)).toHaveLength(8)
    expect(sprites(root)).toHaveLength(2)
    expect((meshes(root)[0].material as THREE.MeshBasicMaterial).color.getHex()).toBe(CABLE_COLOR)
    // Le premier tronçon : de (0,0,0) à (0,1,0), son milieu à 0,5 m, long de 1 m.
    const segment = meshes(root).find((mesh) => mesh.scale.y === 1 && mesh.position.y === 0.5) as THREE.Mesh
    expect(segment.position.toArray()).toEqual([0, 0.5, 0])
    // L'icône : à la moitié de la longueur totale (2 m) : au bout du premier tronçon.
    expect(sprites(root)[0].position.toArray()).toEqual([0, 1, 0])
    // Le second câble : au milieu de son tronçon.
    expect(sprites(root)[1].position.toArray()).toEqual([5, 0, 0.5])
    // Appliquer de nouveau remplace tout.
    layer.apply([])
    expect(meshes(root)).toHaveLength(0)
    expect(sprites(root)).toHaveLength(0)
  })
  it('l’icône est au milieu de la longueur, même dans un tronçon plus loin', () => {
    const root = new THREE.Group()
    createCables(root).apply([cableOf([[0, 0, 0], [0, 1, 0], [0, 1, 3]])])
    expect(sprites(root)[0].position.toArray()).toEqual([0, 1, 1])
  })
  it('un câble dont tous les sommets sont au même point : l’icône est à ce point', () => {
    const root = new THREE.Group()
    createCables(root).apply([cableOf([[1, 2, 3], [1, 2, 3]])])
    expect(sprites(root)[0].position.toArray()).toEqual([1, 2, 3])
  })
})
