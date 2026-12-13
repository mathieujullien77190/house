import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { stubCanvasContext } from '@/test/canvas'
import { buildAnimated, clipNames } from '../../builders/birds/model'
import { CATALOG } from '../catalog/catalog'
import { valuesOf } from '../catalog/params'
import type { Entry } from '../catalog/types'
import { bakeClips, poseAt } from './birdClips'
import { applyMode } from './displayMode'
import { bakeInstances, download, edgesOnly, exportGlb } from './exportGlb'
import { boxOf } from './measure'

const entryOf = (id: string): Entry => CATALOG.find((item) => item.id === id)!
/** La description lisible d'un fichier .glb (son premier bloc). */
const describeGlb = (data: ArrayBuffer) => {
  const view = new DataView(data)
  return JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, view.getUint32(12, true)))) as {
    meshes: { primitives: { mode?: number }[] }[]
    animations?: { name: string }[]
    nodes: { name?: string; extras?: Record<string, unknown> }[]
    images?: unknown[]
  }
}
const batchOf = (count: number, tinted: boolean): THREE.InstancedMesh => {
  const batch = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), count)
  for (let index = 0; index < count; index += 1) {
    batch.setMatrixAt(index, new THREE.Matrix4().makeTranslation(index * 2, 0, 0))
    if (tinted) batch.setColorAt(index, new THREE.Color(0xff0000))
  }
  return batch
}

beforeEach(() => {
  stubCanvasContext(null)
})

describe('applyMode', () => {
  it('avec textures : rien ne change', () => {
    const material = new THREE.MeshStandardMaterial()
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material)
    applyMode(mesh, 'textured')
    expect(mesh.material).toBe(material)
  })

  it('sans texture et en fil de fer : d’autres matières, partagées de la même façon, sans toucher aux premières', () => {
    for (const mode of ['plain', 'wire'] as const) {
      const material = new THREE.MeshStandardMaterial({ color: 0xff0000, flatShading: true, side: THREE.DoubleSide })
      const root = new THREE.Group()
      const batch = batchOf(2, true)
      batch.material = material
      root.add(new THREE.Mesh(new THREE.BoxGeometry(), material), batch, new THREE.Mesh(new THREE.BoxGeometry(), [material, material]))
      applyMode(root, mode)
      const [one, two, three] = root.children as THREE.Mesh[]
      expect(one.material).not.toBe(material)
      expect(two.material).toBe(one.material)
      expect(three.material).toBe(one.material)
      expect(three.geometry.groups).toHaveLength(0)
      expect(batch.instanceColor).toBeNull()
      expect((one.material as THREE.MeshBasicMaterial).wireframe).toBe(mode === 'wire')
      expect(material.color.getHex()).toBe(0xff0000)
    }
  })
})

describe('la vue Matrix', () => {
  const dressed = (device: boolean) => {
    const material = new THREE.MeshStandardMaterial({ color: 0xff0000 })
    const single = new THREE.Mesh(new THREE.BoxGeometry(), material)
    const shared = new THREE.BoxGeometry()
    const multi = new THREE.Mesh(shared, [material, material])
    const batch = batchOf(2, true)
    applyMode(new THREE.Group().add(single, multi, batch), 'matrix', device)
    return { material, shared, single, multi, batch }
  }
  const colorOf = (object: THREE.Object3D) => ((object as THREE.Mesh).material as THREE.MeshBasicMaterial).color.getHex()

  it('arêtes vertes sur fond noir, sans toucher aux matières ni aux géométries d’origine', () => {
    const { material, shared, single, multi, batch } = dressed(false)
    expect([single, multi, batch].map(colorOf)).toEqual([0x05070a, 0x05070a, 0x05070a])
    for (const mesh of [single, multi]) {
      const [lines] = mesh.children as THREE.LineSegments[]
      expect(lines.isLineSegments).toBe(true)
      expect(colorOf(lines)).toBe(0x2fd45a)
      // Une boîte : ses douze arêtes, deux sommets chacune.
      expect(lines.geometry.getAttribute('position').count).toBe(24)
    }
    expect(multi.geometry).not.toBe(shared)
    expect(multi.geometry.groups).toHaveLength(0)
    expect(shared.groups).toHaveLength(6)
    expect(material.color.getHex()).toBe(0xff0000)
    // Un lot de copies reste plein, sans arêtes ni teintes.
    expect(batch.children).toHaveLength(0)
    expect(batch.instanceColor).toBeNull()
  })

  it('un appareil connecté : blanc plein, arêtes grises', () => {
    const { single } = dressed(true)
    expect(colorOf(single)).toBe(0xffffff)
    expect(colorOf(single.children[0])).toBe(0x6b737d)
  })
})

describe('l’export', () => {
  it('les lots deviennent des maillages ordinaires, leurs teintes des couleurs de sommets', () => {
    const root = new THREE.Group()
    const tinted = batchOf(2, true)
    tinted.userData.noShadow = true
    root.add(tinted, batchOf(3, false), batchOf(0, false), new THREE.Mesh(new THREE.BoxGeometry()))
    bakeInstances(root)
    const meshes = root.children as THREE.Mesh[]
    expect(meshes).toHaveLength(3)
    expect(meshes.some((mesh) => (mesh as THREE.InstancedMesh).isInstancedMesh)).toBe(false)
    const [, colored, plain] = meshes
    expect(colored.userData).toEqual({ noShadow: true })
    expect(colored.geometry.getAttribute('color').getX(0)).toBeCloseTo(1)
    expect((colored.material as THREE.MeshStandardMaterial).vertexColors).toBe(true)
    expect(plain.geometry.getAttribute('position').count).toBe(72)
  })

  it('le fil de fer garde chaque arête une fois, avec ou sans index', () => {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry())
    const loose = new THREE.Mesh(new THREE.PlaneGeometry().toNonIndexed())
    const root = new THREE.Group().add(quad, loose)
    edgesOnly(root)
    expect(quad.geometry.index!.count).toBe(10)
    expect(loose.geometry.index!.count).toBe(12)
  })

  it('un .glb nommé, avec les marques de l’objet ; en fil de fer, des segments', async () => {
    const entry = entryOf('heatpump')
    const plain = describeGlb(await exportGlb(entry, valuesOf(entry), 'plain'))
    expect(plain.nodes.some((node) => node.name === entry.name)).toBe(true)
    expect(plain.nodes.some((node) => node.extras?.heatPump === true)).toBe(true)
    expect(plain.images).toBeUndefined()
    const wire = describeGlb(await exportGlb(entry, valuesOf(entry), 'wire'))
    expect(wire.meshes.every((mesh) => mesh.primitives.every((primitive) => primitive.mode === 1))).toBe(true)
  })

  it('un oiseau part avec ses animations', async () => {
    const entry = entryOf('sparrow')
    const glb = describeGlb(await exportGlb(entry, valuesOf(entry), 'plain'))
    expect(glb.animations?.map((animation) => animation.name)).toEqual(clipNames('sparrow'))
    // Les ailes ouvertes et fermées : leurs interrupteurs.
    expect(glb.nodes.some((node) => node.name?.startsWith('visible-'))).toBe(true)
  })

  it('le fichier est proposé au téléchargement', () => {
    const create = vi.fn(() => 'blob:objet')
    const revoke = vi.fn()
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    download('objet.glb', new ArrayBuffer(4))
    expect(click).toHaveBeenCalledTimes(1)
    expect(revoke).toHaveBeenCalledWith('blob:objet')
  })

  it('l’exporteur reçoit un fichier binaire', async () => {
    const parse = vi.spyOn(GLTFExporter.prototype, 'parseAsync').mockResolvedValue(new ArrayBuffer(1))
    const entry = entryOf('stump')
    await exportGlb(entry, valuesOf(entry), 'textured')
    expect(parse.mock.calls[0][1]).toEqual({ binary: true, animations: [] })
  })
})

describe('les animations des animaux', () => {
  it('une pose tourne en boucle, avec la posture voulue', () => {
    expect(poseAt('fox', 'idle', 0).posture).toBeUndefined()
    expect(poseAt('fox', 'idle', 1000, 'sit')).toMatchObject({ posture: { kind: 'sit', share: 1 } })
  })

  it('une animation par rôle ; un renard n’a pas d’interrupteur, un oiseau en a', () => {
    for (const kind of ['fox', 'sparrow', 'pigeon'] as const) {
      const model = buildAnimated(kind)
      const clips = bakeClips(kind, model)
      expect(clips.map((clip) => clip.name)).toEqual(clipNames(kind))
      for (const clip of clips) expect(clip.validate()).toBe(true)
      const switches: THREE.Object3D[] = []
      model.bird.traverse((object) => {
        if (object.name.startsWith('visible-')) switches.push(object)
      })
      expect(switches.length > 0).toBe(kind !== 'fox')
    }
  })
})

describe('boxOf', () => {
  it('ne compte que ce qui se voit, copies des lots comprises', () => {
    const root = new THREE.Group()
    const hidden = new THREE.Mesh(new THREE.BoxGeometry(50, 50, 50))
    hidden.visible = false
    root.add(hidden, batchOf(3, false), batchOf(0, false), new THREE.Mesh(new THREE.BoxGeometry()))
    expect(boxOf(root).getSize(new THREE.Vector3()).toArray()).toEqual([5, 1, 1])
  })
})
