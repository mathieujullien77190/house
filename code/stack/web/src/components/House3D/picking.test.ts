import * as THREE from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { ESP_LINK_COLOR, HEAT_PUMP_UNIT, HUE_LINK_COLORS, PIVOT_GLIDE_MS, REACH_COLORS, ZOOM } from './constants'
import type { Actions } from './engine'
import { MATRIX_SHUTTER } from './matrix'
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
  it('avance la caméra et le pivot d’une part de la distance vers ce qui est sous la souris, et redemande une image', () => {
    const { canvas, camera, controls, invalidate } = stage()
    const event = wheel(canvas, -100)
    expect(event.defaultPrevented).toBe(true)
    // Le pas est une part de la distance à ce qui est sous la souris, entre les bornes.
    const step = 5 - camera.position.z
    expect(step).toBeGreaterThanOrEqual(ZOOM.least - 1e-9)
    expect(step).toBeLessThanOrEqual(ZOOM.most)
    expect(controls.target.z).toBeCloseTo(-step)
    expect(controls.update).toHaveBeenCalledTimes(1)
    expect(invalidate).toHaveBeenCalledTimes(1)
  })
  it('recule dans l’autre sens, au plus trois pas par coup, et ne bouge pas sans cran', () => {
    const { canvas, camera } = stage()
    wheel(canvas, 100)
    const step = camera.position.z - 5
    expect(step).toBeGreaterThan(0)
    wheel(canvas, 9000)
    expect(camera.position.z).toBeCloseTo(5 + step + 3 * step)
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

describe('createPicking : le pivot', () => {
  const touch = (canvas: HTMLCanvasElement) => canvas.dispatchEvent(Object.assign(new Event('pointerdown'), { clientX: 50, clientY: 50, button: 0, buttons: 1, pointerType: 'touch' }))

  it('au doigt, l’appui replace le pivot sur ce qui est au centre de l’écran, sans bouger la caméra', () => {
    const { canvas, camera, controls } = stage()
    controls.target.set(0, 0, -50)
    touch(canvas)
    // La face avant du cube (1 m de côté, au centre) est à 4,5 m de la caméra.
    expect(controls.target.distanceTo(new THREE.Vector3(0, 0, 0.5))).toBeCloseTo(0)
    expect(camera.position.z).toBe(5)
  })
  it('au doigt, sans rien au centre de l’écran : le pivot à la distance `far`', () => {
    const { canvas, controls, hit } = stage()
    hit.visible = false
    touch(canvas)
    expect(controls.target.z).toBeCloseTo(5 - ZOOM.far)
  })
  it('un clic sur le décor fait glisser le pivot vers le point touché ; sans rien sous le clic, ou après le démontage, rien', () => {
    const frames: (() => void)[] = []
    const cancelled: number[] = []
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => cancelled.push(id))
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000)
    try {
      const { click, controls, invalidate, hit, picking } = stage()
      controls.target.set(2, 0, 0.5)
      click()
      expect(frames).toHaveLength(1)
      // À mi-durée : en chemin (la course ralentit à l'arrivée), une image de plus est demandée.
      now.mockReturnValue(1000 + PIVOT_GLIDE_MS / 2)
      frames[0]()
      expect(controls.target.x).toBeCloseTo(0.5)
      expect(invalidate).toHaveBeenCalled()
      expect(frames).toHaveLength(2)
      // À la fin : le pivot est sur la face avant du cube, plus rien n'est demandé.
      now.mockReturnValue(1000 + 2 * PIVOT_GLIDE_MS)
      frames[1]()
      expect(controls.target.distanceTo(new THREE.Vector3(0, 0, 0.5))).toBeCloseTo(0)
      expect(frames).toHaveLength(2)
      // Rien sous le clic : pas de glissement.
      hit.visible = false
      click()
      expect(frames).toHaveLength(2)
      // Un nouvel appui et le démontage arrêtent le glissement en cours.
      picking.dispose()
      expect(cancelled).toContain(2)
    } finally {
      vi.unstubAllGlobals()
    }
  })
  it('à la souris, l’appui ne touche pas au pivot', () => {
    const { pointer, controls } = stage()
    controls.target.set(0, 0, -50)
    pointer('pointerdown')
    expect(controls.target.z).toBe(-50)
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
  it('ce qu’on ne voit pas ne se clique pas : un mur opaque devant la caméra la cache ; une vitre, un grillage, un oiseau ou un objet caché laissent passer', () => {
    /** Un panneau posé entre l’œil (z = 5) et la caméra (au centre). */
    const behindPanel = (change: (panel: THREE.Mesh) => void = () => undefined) => {
      const made = stage('camera')
      const panel = box()
      panel.position.z = 2
      change(panel)
      made.root.add(panel)
      made.root.updateMatrixWorld(true)
      made.click()
      return made.actions.camera
    }
    expect(behindPanel()).not.toHaveBeenCalled()
    expect(behindPanel((panel) => (panel.material = Array.from({ length: 6 }, (_, face) => new THREE.MeshBasicMaterial({ transparent: face % 2 === 0 }))))).not.toHaveBeenCalled()
    expect(behindPanel((panel) => (panel.material = new THREE.MeshBasicMaterial({ transparent: true })))).toHaveBeenCalledWith('portail')
    expect(behindPanel((panel) => (panel.userData.bird = true))).toHaveBeenCalledWith('portail')
    expect(behindPanel((panel) => (panel.visible = false))).toHaveBeenCalledWith('portail')
    // Un objet de la bibliothèque caché par son bouton (plus aucune couche) ne fait plus écran.
    expect(behindPanel((panel) => (panel.layers.mask = 0))).toHaveBeenCalledWith('portail')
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

/** Une scène de sources de traits (cartes ESP32, box, pont Hue, box de la télé) et de leurs cibles, chacune à 10 m de la suivante sur l'axe x ; `bare` : sans les cibles de la box ni l'écran. */
const wiredStage = (bare = false) => {
  const root = new THREE.Group()
  const at = (x: number, userData: Record<string, unknown>): THREE.Mesh => {
    const mesh = box()
    mesh.position.x = x
    Object.assign(mesh.userData, userData)
    root.add(mesh)
    return mesh
  }
  const sources = {
    shutters: at(0, { espBoard: 'shutters' }),
    servos: at(10, { espBoard: 'servos' }),
    freebox: at(20, { freebox: true }),
    hue: at(30, { hueBridge: true }),
    player: at(40, { tvBox: true }),
    zigbee: at(45, { zigbeeKey: true }),
  }
  if (!bare) {
    // Deux détecteurs d’ouverture.
    at(46, { zigbeeEnd: true })
    at(47, { zigbeeEnd: true })
    at(50, { acUnit: 'salon' })
    at(60, { plug: true })
    // Le groupe extérieur de la pompe à chaleur (deux morceaux marqués : un seul trait).
    at(65, { heatPump: true })
    at(66, { heatPump: true })
    at(68, { fridge: true })
    at(70, { googleHome: true })
    at(80, { laptop: true })
    at(90, { phone: true })
    // Le répéteur WiFi (deux morceaux marqués : un seul trait).
    at(92, { wifiExtender: true })
    at(93, { wifiExtender: true })
    at(100, { tv: true })
  }
  // Les quatre volets : fermé (cuisine) ou ouvert (les autres).
  ;['cuisine', 'salon', 'pc', 'porte'].forEach((key, index) => {
    const window = new THREE.Group()
    window.position.x = 110 + index * 10
    const slats = new THREE.Group()
    slats.userData.shutter = key
    // Le volet du PC n'a encore aucun ordre : il compte comme ouvert.
    if (key !== 'pc') slats.userData.goal = key === 'cuisine' ? 1 : 0
    window.add(slats)
    root.add(window)
  })
  root.updateMatrixWorld(true)
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100)
  const canvas = document.createElement('canvas')
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0, toJSON: () => ({}) })
  const lamps = [
    { id: '1', position: new THREE.Vector3(1, 1, 1), on: true, reachable: true },
    { id: '2', position: new THREE.Vector3(2, 1, 1), on: false, reachable: true },
    { id: '3', position: new THREE.Vector3(3, 1, 1), on: false, reachable: false },
  ]
  const lighting = { pick: vi.fn(() => null), lamps: vi.fn(() => lamps) } as unknown as Lighting
  const onBox = vi.fn()
  const tv = { screens: [], active: vi.fn(() => false), next: vi.fn() } as unknown as Tv
  const actions: Actions = { lamp: vi.fn(), ac: vi.fn(), camera: vi.fn(), plug: vi.fn(), shutter: vi.fn() }
  const invalidate = vi.fn()
  const controls = { target: new THREE.Vector3(), update: vi.fn() } as unknown as OrbitControls
  const picking = createPicking({ host: document.createElement('div'), canvas, camera, controls, root, lighting, tv, warnings: [], actions: { current: actions }, invalidate, onBox })
  const links = root.children.find((child) => child.renderOrder === 11 && child.type === 'Group') as THREE.Group
  const pointer = (type: string) => canvas.dispatchEvent(Object.assign(new Event(type), { clientX: 50, clientY: 50, button: 0, buttons: 0 }))
  /** Clique sur un objet : l'œil à 5 m devant lui, qui le regarde. */
  const click = (object: THREE.Object3D) => {
    camera.position.set(object.position.x, 0, 5)
    camera.lookAt(object.position.x, 0, 0)
    camera.updateMatrixWorld(true)
    pointer('pointerdown')
    pointer('pointerup')
  }
  const lines = () => links.children.filter((child): child is THREE.Line => (child as THREE.Line).isLine)
  const colors = () => lines().map((line) => (line.material as THREE.LineBasicMaterial).color.getHex())
  const sprites = () => links.children.filter((child) => (child as THREE.Sprite).isSprite)
  return { ...sources, picking, click, links, lines, colors, sprites, onBox, actions, canvas, pointer, camera, root }
}

describe('createPicking : les traits de la vue Matrix', () => {
  it('les sources ne se cliquent pas, ni hors de la vue Matrix ni dedans, et la souris reste une flèche', () => {
    const { freebox, picking, click, links, onBox, canvas, pointer } = wiredStage()
    expect(links.visible).toBe(false)
    click(freebox)
    picking.setMatrix(true)
    click(freebox)
    pointer('pointermove')
    expect(canvas.style.cursor).toBe('')
    expect(links.children).toHaveLength(0)
    expect(onBox).not.toHaveBeenCalled()
  })
  it('« ESP32 » : les deux cartes à la fois, un trait par volet commandé, à la couleur du volet (violet fermé, bleu ciel ouvert), avec la roue crantée ; « Rien » les enlève', () => {
    const { picking, colors, sprites, links } = wiredStage()
    picking.setMatrix(true)
    expect(links.visible).toBe(true)
    picking.showLinks('esp')
    expect(colors()).toEqual([MATRIX_SHUTTER.closed, MATRIX_SHUTTER.open, MATRIX_SHUTTER.open, MATRIX_SHUTTER.open])
    expect(sprites()).toHaveLength(4)
    picking.showLinks('none')
    expect(links.children).toHaveLength(0)
  })
  it('la box : un trait WiFi par appareil, vert s’il répond, orange pour une clim éteinte, rouge sinon ; la couleur suit `setReach`', () => {
    const { picking, colors, onBox, links } = wiredStage()
    picking.setMatrix(true)
    // Sans état connu : tout est rouge (dix appareils : une clim, deux cartes, le radiateur, le groupe extérieur de la pompe à chaleur, le frigo, la Google Home, le portable, le téléphone, le répéteur WiFi).
    picking.showLinks('freebox')
    expect(colors()).toEqual(Array.from({ length: 10 }, () => REACH_COLORS.down))
    expect(onBox).toHaveBeenLastCalledWith(true)
    // Le trait du groupe extérieur suit la clim qui le relaie (`HEAT_PUMP_UNIT`), ici éteinte.
    picking.setReach({ 'ac:salon': 'on', [`ac:${HEAT_PUMP_UNIT}`]: 'off', 'esp-shutters': 'off', plug: 'on', fridge: 'on', 'google-home': 'on', laptop: 'down', phone: 'on', extender: 'on' })
    expect(colors()).toEqual([REACH_COLORS.on, REACH_COLORS.off, REACH_COLORS.down, REACH_COLORS.on, REACH_COLORS.off, REACH_COLORS.on, REACH_COLORS.on, REACH_COLORS.down, REACH_COLORS.on, REACH_COLORS.on])
    picking.showLinks('none')
    expect(onBox).toHaveBeenLastCalledWith(false)
    expect(links.children).toHaveLength(0)
    // Sans traits montrés, un nouvel état ne dessine rien.
    picking.setReach({})
    picking.refreshLinks()
    expect(links.children).toHaveLength(0)
  })
  it('le pont Hue : un trait vers chaque lampe, jaune allumée, gris éteinte, rouge injoignable ; un autre choix remplace les traits d’avant', () => {
    const { picking, colors, lines } = wiredStage()
    picking.setMatrix(true)
    picking.showLinks('hue')
    expect(lines()).toHaveLength(3)
    expect(colors()).toEqual([HUE_LINK_COLORS.on, HUE_LINK_COLORS.off, HUE_LINK_COLORS.unreachable])
    picking.showLinks('player')
    expect(lines()).toHaveLength(1)
  })
  it('le pont Hue relie aussi le détecteur de mouvement de dehors : un seul trait pour son boîtier, pas pour sa lentille', () => {
    const { picking, colors, root } = wiredStage()
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial())
    const body = box()
    for (const part of [body, lens]) part.userData.hueSensor = true
    root.add(body, lens)
    picking.setMatrix(true)
    picking.showLinks('hue')
    expect(colors()).toEqual([HUE_LINK_COLORS.on, HUE_LINK_COLORS.on, HUE_LINK_COLORS.off, HUE_LINK_COLORS.unreachable])
  })
  it('« Capteurs » : un trait blanc de la clé Zigbee à chaque détecteur d’ouverture ; sans détecteur dans la scène, rien', () => {
    const wired = wiredStage()
    wired.picking.setMatrix(true)
    wired.picking.showLinks('zigbee')
    expect(wired.colors()).toEqual([ESP_LINK_COLOR, ESP_LINK_COLOR])
    expect(wired.lines().map((line) => line.geometry.getAttribute('position').getX(1))).toEqual([46, 47])
    const bare = wiredStage(true)
    bare.picking.setMatrix(true)
    bare.picking.showLinks('zigbee')
    expect(bare.links.children).toHaveLength(0)
  })
  it('la box de la télé : un trait blanc vers l’écran, ou rien sans écran', () => {
    const wired = wiredStage()
    wired.picking.setMatrix(true)
    wired.picking.showLinks('player')
    expect(wired.colors()).toEqual([ESP_LINK_COLOR])
    const bare = wiredStage(true)
    bare.picking.setMatrix(true)
    bare.picking.showLinks('player')
    expect(bare.links.children).toHaveLength(0)
    // La box sans clim, radiateur ni autre appareil : seulement les deux cartes.
    bare.picking.showLinks('freebox')
    expect(bare.lines()).toHaveLength(2)
  })
  it('quitter la vue Matrix enlève les traits et cache le groupe', () => {
    const { picking, links } = wiredStage()
    picking.setMatrix(true)
    picking.showLinks('freebox')
    expect(links.children.length).toBeGreaterThan(0)
    picking.setMatrix(false)
    expect(links.visible).toBe(false)
    expect(links.children).toHaveLength(0)
  })
  it('dispose enlève les traits sans redemander de câbles', () => {
    const { picking, links, onBox } = wiredStage()
    picking.setMatrix(true)
    picking.showLinks('freebox')
    onBox.mockClear()
    picking.dispose()
    expect(links.children).toHaveLength(0)
    expect(onBox).not.toHaveBeenCalled()
  })
})

describe('createPicking : les oiseaux du jardin', () => {
  const withBird = (on: boolean) => {
    const made = stage('ac')
    made.picking.dispose()
    const bird = { under: vi.fn(() => on), click: vi.fn() }
    createPicking({ ...made, actions: { current: made.actions }, bird })
    return { ...made, bird }
  }

  it('sur un oiseau : la souris devient une main, et le clic ne fait que le suivre', () => {
    const { bird, canvas, pointer, click, actions } = withBird(true)
    pointer('pointermove', { x: 40, y: 60 })
    expect(bird.under).toHaveBeenLastCalledWith(40, 60)
    expect(canvas.style.cursor).toBe('pointer')
    click()
    expect(bird.click).toHaveBeenCalledExactlyOnceWith(true)
    expect(actions.ac).not.toHaveBeenCalled()
  })

  it('ailleurs : le clic le dit (l’oiseau suivi est lâché), puis agit comme d’habitude ; glisser n’est pas cliquer', () => {
    const { bird, click, pointer, actions } = withBird(false)
    click()
    expect(bird.click).toHaveBeenCalledExactlyOnceWith(false)
    expect(actions.ac).toHaveBeenCalledExactlyOnceWith('salon')
    pointer('pointerdown')
    pointer('pointerup', { x: 90 })
    expect(bird.click).toHaveBeenCalledTimes(1)
  })
})
