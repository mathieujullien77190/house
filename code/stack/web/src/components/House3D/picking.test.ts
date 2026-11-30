import * as THREE from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { WHEEL_STEP } from './constants'
import type { Actions } from './engine'
import { createPicking } from './picking'
import type { PickingDeps } from './picking'
import type { Tv } from './tv'
import type { Lighting } from './types'

type Target = 'none' | 'ac' | 'camera' | 'plug' | 'tv' | 'shutter' | 'screenInFront' | 'screenBehind'

const box = (size = 1): THREE.Mesh => new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshBasicMaterial())

/** Une scène d'un seul objet visé (au centre de la vue, la caméra à 5 m devant lui) ; `picked` : ce que `lighting.pick` voit. */
const stage = (target: Target = 'none', picked: string | null = null) => {
  const root = new THREE.Group()
  const hit = box()
  if (target === 'ac') hit.userData.acUnit = 'salon'
  if (target === 'plug') hit.userData.plug = true
  if (target === 'tv') {
    hit.userData.tv = true
    hit.userData.tvFacing = -1
  }
  // Une caméra de la scène au centre de la vue, et un écran : devant elle (2 m plus près de l'œil) ou derrière (2 m plus loin).
  const screen = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 0.1), new THREE.MeshBasicMaterial())
  screen.userData.tv = true
  screen.userData.tvFacing = 1
  if (target === 'screenInFront' || target === 'screenBehind') {
    screen.position.z = target === 'screenInFront' ? 2 : -2
    root.add(screen)
  }
  if (target === 'camera' || target === 'screenInFront' || target === 'screenBehind') {
    const model = new THREE.Group()
    model.userData.camera = 'portail'
    model.add(hit)
    root.add(model)
  } else if (target === 'shutter') {
    const windowGroup = new THREE.Group()
    const slats = new THREE.Group()
    slats.userData.shutter = 'cuisine'
    windowGroup.add(hit, slats)
    root.add(windowGroup)
  } else root.add(hit)
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100)
  camera.position.set(0, 0, 5)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld(true)
  root.updateMatrixWorld(true)
  const canvas = document.createElement('canvas')
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0, toJSON: () => ({}) })
  const host = document.createElement('div')
  const controls = { target: new THREE.Vector3(), update: vi.fn() } as unknown as OrbitControls
  const lighting = { pick: vi.fn(() => picked) } as unknown as Lighting
  // Trois caméras : l'écran est allumé aux deux premiers appels de `next`, éteint au troisième.
  let calls = 0
  const tv = { screens: target === 'tv' ? [hit] : target === 'screenInFront' || target === 'screenBehind' ? [screen] : [], active: vi.fn(() => calls % 3 !== 0), next: vi.fn(() => (calls += 1)) } as unknown as Tv
  const actions: Actions = { lamp: vi.fn(), ac: vi.fn(), camera: vi.fn(), plug: vi.fn(), shutter: vi.fn() }
  const invalidate = vi.fn()
  const deps: PickingDeps = { host, canvas, camera, controls, root, lighting, tv, warnings: [], actions: { current: actions }, invalidate }
  const picking = createPicking(deps)
  const pointer = (type: string, init: { x?: number; y?: number; button?: number; buttons?: number } = {}) =>
    canvas.dispatchEvent(Object.assign(new Event(type), { clientX: init.x ?? 50, clientY: init.y ?? 50, button: init.button ?? 0, buttons: init.buttons ?? 0 }))
  const click = (x = 50, y = 50) => {
    pointer('pointerdown', { x, y })
    pointer('pointerup', { x, y })
  }
  return { ...deps, tv, actions, picking, pointer, click, hit }
}

const wheel = (canvas: HTMLCanvasElement, deltaY: number): WheelEvent => {
  const event = Object.assign(new Event('wheel', { cancelable: true }), { clientX: 50, clientY: 50, deltaY }) as unknown as WheelEvent
  canvas.dispatchEvent(event)
  return event
}

describe('createPicking : la molette', () => {
  it('avance la caméra et le pivot d’un pas fixe vers ce qui est sous la souris, et redemande une image', () => {
    const { canvas, camera, controls, invalidate } = stage()
    const event = wheel(canvas, -100)
    expect(event.defaultPrevented).toBe(true)
    expect(camera.position.z).toBeCloseTo(5 - WHEEL_STEP)
    expect(controls.target.z).toBeCloseTo(-WHEEL_STEP)
    expect(controls.update).toHaveBeenCalledTimes(1)
    expect(invalidate).toHaveBeenCalledTimes(1)
  })
  it('recule dans l’autre sens, au plus trois pas par coup, et ne bouge pas sans cran', () => {
    const { canvas, camera } = stage()
    wheel(canvas, 100)
    expect(camera.position.z).toBeCloseTo(5 + WHEEL_STEP)
    wheel(canvas, 9000)
    expect(camera.position.z).toBeCloseTo(5 + WHEEL_STEP + 3 * WHEEL_STEP)
    const before = camera.position.z
    wheel(canvas, 0)
    expect(camera.position.z).toBe(before)
  })
  it('le clic du milieu ne lance pas le défilement automatique du navigateur', () => {
    const { host } = stage()
    const middle = Object.assign(new Event('mousedown', { cancelable: true }), { button: 1 })
    host.dispatchEvent(middle)
    expect(middle.defaultPrevented).toBe(true)
    const left = Object.assign(new Event('mousedown', { cancelable: true }), { button: 0 })
    host.dispatchEvent(left)
    expect(left.defaultPrevented).toBe(false)
  })
})

describe('createPicking : les clics', () => {
  it('une ampoule : sa lampe s’allume ou s’éteint', () => {
    const { click, actions, lighting } = stage('none', '18')
    click()
    expect(actions.lamp).toHaveBeenCalledWith('18')
    expect(lighting.pick).toHaveBeenCalled()
    expect(actions.ac).not.toHaveBeenCalled()
  })
  it('une clim', () => {
    const { click, actions } = stage('ac')
    click()
    expect(actions.ac).toHaveBeenCalledWith('salon')
  })
  it('une caméra ; sans action `camera`, rien', () => {
    const one = stage('camera')
    one.click()
    expect(one.actions.camera).toHaveBeenCalledWith('portail')
    const two = stage('camera')
    two.picking.dispose()
    const bare = stage('camera')
    bare.actions.camera = undefined
    expect(() => bare.click()).not.toThrow()
  })
  it('une caméra derrière un écran n’est pas visée : c’est l’écran, devant elle, qu’on clique ; derrière lui, c’est elle', () => {
    const front = stage('screenInFront')
    front.click()
    expect(front.actions.camera).not.toHaveBeenCalled()
    expect(front.tv.next).toHaveBeenCalledTimes(1)
    const behind = stage('screenBehind')
    behind.click()
    expect(behind.actions.camera).toHaveBeenCalledWith('portail')
    expect(behind.tv.next).not.toHaveBeenCalled()
  })
  it('le radiateur de la cage', () => {
    const { click, actions } = stage('plug')
    click()
    expect(actions.plug).toHaveBeenCalledTimes(1)
  })
  it('une fenêtre à volet', () => {
    const { click, actions } = stage('shutter')
    click()
    expect(actions.shutter).toHaveBeenCalledWith('cuisine')
  })
  it('rien sous la souris : aucune action', () => {
    const { click, actions } = stage('none')
    click(5, 5)
    for (const action of Object.values(actions)) expect(action).not.toHaveBeenCalled()
  })
  it('un glissé (plus de quelques pixels), un autre bouton ou un relâchement sans appui ne sont pas des clics', () => {
    const { pointer, actions } = stage('ac')
    pointer('pointerdown', { x: 50, y: 50 })
    pointer('pointerup', { x: 80, y: 50 })
    pointer('pointerdown', { x: 50, y: 50, button: 2 })
    pointer('pointerup', { x: 50, y: 50, button: 2 })
    pointer('pointerup', { x: 50, y: 50 })
    expect(actions.ac).not.toHaveBeenCalled()
  })
})

describe('createPicking : un écran', () => {
  it('le premier clic place la vue en face de l’écran et y montre une caméra ; le dernier éteint et rend la vue d’avant', () => {
    const { click, tv, camera, controls, invalidate } = stage('tv')
    const [position, target] = [camera.position.clone(), controls.target.clone()]
    click()
    expect(tv.next).toHaveBeenCalledTimes(1)
    // Face à l'écran (qui regarde vers −z), à 0,9 m au moins.
    expect(camera.position.z).toBeLessThan(0)
    expect(camera.position.distanceTo(new THREE.Vector3())).toBeGreaterThanOrEqual(0.9)
    expect(controls.target.length()).toBeCloseTo(0)
    // Cliquer le même écran ne bouge plus la vue.
    const placed = camera.position.clone()
    click()
    expect(camera.position.distanceTo(placed)).toBe(0)
    expect(tv.next).toHaveBeenCalledTimes(2)
    // Le troisième clic éteint l'écran : la vue d'avant revient.
    click()
    expect(tv.next).toHaveBeenCalledTimes(3)
    expect(invalidate).toHaveBeenCalled()
    expect(camera.position.distanceTo(position)).toBeCloseTo(0)
    expect(controls.target.distanceTo(target)).toBeCloseTo(0)
  })
  it('un écran sans orientation marquée regarde vers +z', () => {
    const { click, camera, hit } = stage('tv')
    delete hit.userData.tvFacing
    click()
    expect(camera.position.z).toBeGreaterThan(0)
  })
})

describe('createPicking : la souris devient une main', () => {
  it('au-dessus de ce qui se clique, sauf bouton enfoncé', () => {
    for (const target of ['ac', 'camera', 'tv', 'plug', 'shutter'] as const) {
      const { canvas, pointer } = stage(target)
      pointer('pointermove')
      expect(canvas.style.cursor).toBe('pointer')
      pointer('pointermove', { x: 5, y: 5 })
      expect(canvas.style.cursor).toBe('')
    }
    const lamp = stage('none', '3')
    lamp.pointer('pointermove')
    expect(lamp.canvas.style.cursor).toBe('pointer')
    const held = stage('ac')
    held.pointer('pointermove', { buttons: 1 })
    expect(held.canvas.style.cursor).toBe('')
  })
  it('dispose retire tous les écouteurs', () => {
    const { canvas, host, picking, actions, camera } = stage('ac')
    picking.dispose()
    canvas.dispatchEvent(Object.assign(new Event('pointerdown'), { clientX: 50, clientY: 50, button: 0 }))
    canvas.dispatchEvent(Object.assign(new Event('pointerup'), { clientX: 50, clientY: 50, button: 0 }))
    const move = wheel(canvas, -100)
    const middle = Object.assign(new Event('mousedown', { cancelable: true }), { button: 1 })
    host.dispatchEvent(middle)
    expect(actions.ac).not.toHaveBeenCalled()
    expect(move.defaultPrevented).toBe(false)
    expect(middle.defaultPrevented).toBe(false)
    expect(camera.position.z).toBe(5)
  })
})
