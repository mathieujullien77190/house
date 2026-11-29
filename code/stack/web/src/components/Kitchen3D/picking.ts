import * as THREE from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CLICK_SLOP, WHEEL_STEP } from './constants'
import type { Actions } from './engine'
import { acMeshes, cameraMeshes } from './live'
import type { Tv } from './tv'
import type { Lighting } from './types'
import { shutterWindows } from './shutters'

/** Ce dont la souris a besoin pour viser et agir sur la scène. `invalidate` redemande une image. */
export interface PickingDeps {
  host: HTMLElement
  canvas: HTMLCanvasElement
  camera: THREE.PerspectiveCamera
  controls: OrbitControls
  root: THREE.Object3D
  lighting: Lighting
  tv: Tv
  /** Les warnings de mouvement (des `Sprite`, `userData.warning` : la caméra et le clip) : un clic ouvre le clip. */
  warnings: THREE.Sprite[]
  actions: { current: Actions }
  invalidate: () => void
}

/**
 * La souris dans la scène : la molette avance la caméra d'un pas fixe vers ce qui est sous le curseur, un clic sans glisser agit sur ce qu'il vise (une lampe ou une clim s'allume ou
 * s'éteint, une caméra s'ouvre, le radiateur commande la prise, un écran montre la vue d'une caméra, un volet monte ou descend), et la souris devient une main au-dessus d'une cible.
 * `dispose` retire tous les écouteurs.
 */
export const createPicking = ({ host, canvas, camera, controls, root, lighting, tv, warnings, actions, invalidate }: PickingDeps): { dispose: () => void } => {
  const noAutoscroll = (e: MouseEvent) => {
    if (e.button === 1) e.preventDefault()
  }
  host.addEventListener('mousedown', noAutoscroll)

  // Les ampoules se cliquent : la souris devient une main au-dessus d'une ampoule, un clic sans glisser l'allume ou l'éteint.
  const raycaster = new THREE.Raycaster()
  // Un `Sprite` ne se vise qu'avec la caméra (il lui fait face).
  raycaster.camera = camera
  // Les clics visent la maison comme le jardin.
  raycaster.layers.enableAll()
  const aim = new THREE.Vector2()
  // La molette avance ou recule la caméra d'un pas fixe vers ce qui est sous la souris, sans limite : le pas ne dépend pas de la distance
  // (le zoom de OrbitControls est un facteur : plus on s'approche, moins il avance). Le pivot suit la caméra, la distance au pivot ne change pas.
  const heading = new THREE.Vector3()
  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    e.stopImmediatePropagation()
    const rect = canvas.getBoundingClientRect()
    raycaster.setFromCamera(aim.set(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2), camera)
    heading.copy(raycaster.ray.direction).multiplyScalar((-Math.sign(e.deltaY) * WHEEL_STEP * Math.min(3, Math.abs(e.deltaY) / 100)) || 0)
    camera.position.add(heading)
    controls.target.add(heading)
    controls.update()
    invalidate()
  }
  canvas.addEventListener('wheel', onWheel, { capture: true, passive: false })
  const lampUnder = (e: PointerEvent): string | null => {
    const rect = canvas.getBoundingClientRect()
    raycaster.setFromCamera(aim.set(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2), camera)
    return lighting.pick(raycaster.ray)
  }
  // La clim se clique aussi : son bloc, visé pour de bon par le rayon.
  const acParts = acMeshes(root)
  const acUnder = (): string | null => acParts.find((part) => raycaster.intersectObject(part.object, false).length > 0)?.id ?? null
  // Les caméras aussi : leur modèle (fût, face, casquette, rotule).
  const cameraParts = cameraMeshes(root)
  // La caméra visée est la plus proche du regard : avec deux modèles sur le même rayon, c'est celle de devant qui s'ouvre.
  // Une caméra derrière un écran (la télé, un écran du bureau) n'est pas visée : c'est l'écran, devant elle, qu'on clique.
  const cameraUnder = (): string | null => {
    let nearest: { name: string; distance: number } | null = null
    for (const part of cameraParts) {
      const hit = raycaster.intersectObject(part.object, true)[0]
      if (hit && (!nearest || hit.distance < nearest.distance)) nearest = { name: part.name, distance: hit.distance }
    }
    const screen = raycaster.intersectObjects(tv.screens, false)[0]
    return nearest && (!screen || nearest.distance < screen.distance) ? nearest.name : null
  }
  // La télé du salon : un clic sur son écran (ou sur un écran du bureau) y montre la vue 3D d'une caméra de la scène, puis de la suivante, puis l'éteint.
  let before: { position: THREE.Vector3; target: THREE.Vector3 } | null = null
  let shown: THREE.Mesh | null = null
  const tvUnder = (): THREE.Mesh | null => (raycaster.intersectObjects(tv.screens, false)[0]?.object as THREE.Mesh | undefined) ?? null
  // Le radiateur de la cage (marqué `userData.plug`) : un clic allume ou éteint la prise connectée.
  const heaters: THREE.Object3D[] = []
  root.traverse((object) => {
    if (object.userData.plug === true) heaters.push(object)
  })
  const plugUnder = (): boolean => raycaster.intersectObjects(heaters, true).length > 0
  // Les fenêtres à volet aussi : la plus proche de l'œil sous le rayon.
  const windows = shutterWindows(root)
  const shutterUnder = (): string | null => {
    let best: string | null = null
    let nearest = Infinity
    for (const { key, object } of windows) {
      const hit = raycaster.intersectObject(object, true)[0]
      if (hit && hit.distance < nearest) {
        nearest = hit.distance
        best = key
      }
    }
    return best
  }
  // Un warning de mouvement montré (il passe devant tout : il se voit à travers les murs) : la caméra et le clip à ouvrir.
  const warningUnder = (): { camera: string; id: string } | null => {
    const hit = raycaster.intersectObjects(warnings.filter((sprite) => sprite.visible), false)[0]
    return (hit?.object.userData.warning as { camera: string; id: string } | undefined) ?? null
  }
  let pressed: { x: number; y: number } | null = null
  const onPointerDown = (e: PointerEvent) => {
    pressed = e.button === 0 ? { x: e.clientX, y: e.clientY } : null
  }
  const onPointerMove = (e: PointerEvent) => {
    if (e.buttons === 0) canvas.style.cursor = lampUnder(e) || warningUnder() !== null || acUnder() !== null || cameraUnder() !== null || tvUnder() !== null || plugUnder() || shutterUnder() ? 'pointer' : ''
  }
  const onPointerUp = (e: PointerEvent) => {
    const start = pressed
    pressed = null
    if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > CLICK_SLOP) return
    const lamp = lampUnder(e)
    // Le warning d'abord : il est dessiné par-dessus tout.
    const warning = warningUnder()
    if (warning) actions.current.camera?.(warning.camera, warning.id)
    else if (lamp) actions.current.lamp(lamp)
    else {
      const unit = acUnder()
      if (unit) {
        actions.current.ac(unit)
        return
      }
      const name = cameraUnder()
      if (name) {
        actions.current.camera?.(name)
        return
      }
      if (plugUnder()) {
        actions.current.plug()
        return
      }
      const screen = tvUnder()
      if (screen) {
        // Au premier clic, la vue vient se placer en face de la télé (à sa hauteur) ; la place d'avant est gardée, et retrouvée quand on a fait le tour des caméras (l'écran s'éteint).
        if (!tv.active()) before = { position: camera.position.clone(), target: controls.target.clone() }
        // La vue se place en face de l'écran cliqué (au premier clic, ou si on change d'écran en cours de route).
        if (shown !== screen) {
          shown = screen
          const center = screen.getWorldPosition(new THREE.Vector3())
          const facing = new THREE.Vector3(0, 0, (screen.userData.tvFacing as number | undefined) ?? 1).applyQuaternion(screen.getWorldQuaternion(new THREE.Quaternion()))
          // Plus l'écran est petit, plus on s'en approche (2,20 m pour la télé, 1 m environ pour un écran du bureau).
          const wide = (screen.geometry as THREE.BoxGeometry).parameters.width
          camera.position.copy(center).addScaledVector(facing, Math.max(0.9, wide * 1.8))
          controls.target.copy(center)
        }
        tv.next(screen)
        if (!tv.active()) shown = null
        if (!tv.active() && before) {
          camera.position.copy(before.position)
          controls.target.copy(before.target)
          before = null
        }
        controls.update()
        invalidate()
        return
      }
      const shutter = shutterUnder()
      if (shutter) actions.current.shutter(shutter)
    }
  }
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)

  const dispose = () => {
    host.removeEventListener('mousedown', noAutoscroll)
    canvas.removeEventListener('wheel', onWheel, { capture: true })
    canvas.removeEventListener('pointerdown', onPointerDown)
    canvas.removeEventListener('pointermove', onPointerMove)
    canvas.removeEventListener('pointerup', onPointerUp)
  }
  return { dispose }
}
