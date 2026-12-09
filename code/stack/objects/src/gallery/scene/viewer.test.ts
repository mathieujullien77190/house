import * as THREE from 'three'
import { createViewer } from './viewer'

const loop = vi.hoisted(() => ({ run: null as ((now: number) => void) | null, resize: null as (() => void) | null, rendered: vi.fn(), controls: null as { mouseButtons?: object } | null }))

vi.mock('three', async (original) => {
  const real = await original<typeof import('three')>()
  class FakeRenderer {
    domElement = document.createElement('canvas')
    setPixelRatio = () => undefined
    setSize = () => undefined
    setAnimationLoop = (run: ((now: number) => void) | null) => {
      loop.run = run
    }
    render = loop.rendered
    dispose = () => undefined
  }
  return { ...real, WebGLRenderer: FakeRenderer }
})
vi.mock('three/examples/jsm/controls/OrbitControls.js', async () => {
  const { Vector3 } = await vi.importActual<typeof import('three')>('three')
  return {
    OrbitControls: class {
      constructor() {
        loop.controls = this as typeof loop.controls
      }
      target = new Vector3()
      update = () => undefined
      dispose = () => undefined
    },
  }
})

const cube = (side: number): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(side, side, side), new THREE.MeshStandardMaterial())
  mesh.position.set(5, 5, 5)
  return mesh
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(resize: () => void) {
        loop.resize = resize
      }
      observe = () => undefined
      disconnect = () => undefined
    },
  )
})

describe('createViewer', () => {
  it('pose l’objet au milieu, son bas au sol, et rend sa taille ; le suivant remplace le précédent', () => {
    const host = document.createElement('div')
    const viewer = createViewer(host)
    expect(host.querySelector('canvas')).not.toBeNull()
    const first = cube(1)
    const gone = vi.spyOn(first.geometry, 'dispose')
    expect(viewer.show(first, true).toArray()).toEqual([1, 1, 1])
    expect(first.getWorldPosition(new THREE.Vector3()).toArray()).toEqual([0, 0.5, 0])
    expect(viewer.show(cube(3), false).x).toBe(3)
    expect(gone).toHaveBeenCalled()
    // Une grille à la mesure : petits, moyens et grands objets.
    for (const side of [0.01, 3, 12]) viewer.show(cube(side), true)
    loop.resize?.()
    viewer.dispose()
    expect(host.querySelector('canvas')).toBeNull()
    expect(loop.run).toBeNull()
  })

  it('le clic molette tourne comme le clic gauche, sans le défilement automatique du navigateur', () => {
    const host = document.createElement('div')
    const viewer = createViewer(host)
    expect(loop.controls?.mouseButtons).toEqual({ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.PAN })
    const press = (button: number) => {
      const event = new MouseEvent('mousedown', { button, cancelable: true })
      host.querySelector('canvas')!.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(press(1)).toBe(true)
    expect(press(0)).toBe(false)
    viewer.dispose()
  })

  it('anime à la vitesse voulue, à l’arrêt en pause', () => {
    const viewer = createViewer(document.createElement('div'))
    const play = vi.fn()
    viewer.show(cube(1), true, play)
    loop.run?.(0)
    loop.run?.(50)
    expect(play).toHaveBeenLastCalledWith(expect.closeTo(0.05))
    viewer.pace(0)
    loop.run?.(100)
    expect(play).toHaveBeenLastCalledWith(expect.closeTo(0.05))
    viewer.show(cube(1), false)
    play.mockClear()
    loop.run?.(150)
    expect(play).not.toHaveBeenCalled()
    expect(loop.rendered).toHaveBeenCalled()
  })
})
