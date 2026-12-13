import type { LinkGroup } from './constants'
import * as THREE from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CLICK_SLOP, ESP_CONTROLS, ESP_LINK_COLOR, HEAT_PUMP_UNIT, HUE_LINK_COLORS, PIVOT_GLIDE_MS, REACH_COLORS, ZOOM } from './constants'
import type { Actions } from './engine'
import { acMeshes, cameraMeshes } from './live'
import type { Tv } from './tv'
import type { Lighting, Reach } from './types'
import { linkIconOf, type LinkKind } from './linkIcons'
import { MATRIX_SHUTTER } from './matrix'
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
  /** La box est cliquée (ses traits sont montrés) ou ne l'est plus : les câbles dessinés se montrent avec elle. */
  onBox?: (on: boolean) => void
  /** Les oiseaux du jardin : `under` dit si ce point de l'écran (pixels de la fenêtre) est sur l'un d'eux, `click` est appelé à chaque clic sans glisser (vrai : sur un oiseau). Un clic sur un oiseau ne fait rien d'autre. */
  bird?: { under: (x: number, y: number) => boolean; click: (hit: boolean) => void }
}

/**
 * La souris dans la scène : la molette avance la caméra d'une part de la distance à ce qui est sous le curseur (`ZOOM`), un clic sans glisser agit sur ce qu'il vise (une lampe ou une clim s'allume ou
 * s'éteint, une caméra s'ouvre, le radiateur commande la prise, un écran montre la vue d'une caméra, un volet monte ou descend), et la souris devient une main au-dessus d'une cible.
 * `dispose` retire tous les écouteurs.
 */
export const createPicking = ({ host, canvas, camera, controls, root, lighting, tv, warnings, actions, invalidate, onBox, bird }: PickingDeps): { dispose: () => void; setMatrix: (on: boolean) => void; refreshLinks: () => void; setReach: (reach: Record<string, Reach>) => void; showLinks: (group: LinkGroup) => void } => {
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
  // La molette avance ou recule la caméra vers ce qui est sous la souris, d'une part de sa distance (`ZOOM`) : le pas suit l'échelle de la scène (le jardin se traverse en peu de crans,
  // de près le pas reste fin). Le pivot suit la caméra, la distance au pivot ne change pas.
  const heading = new THREE.Vector3()
  // La distance au premier objet visé par le rayon (les oiseaux, lignes et sprites ne comptent pas), `far` sans rien ; gardée un instant : le rayon coûte.
  let measured = { at: -Infinity, distance: ZOOM.far }
  const distanceAlong = (): number => {
    const now = performance.now()
    if (now - measured.at < 120) return measured.distance
    const hit = raycaster.intersectObject(root, true).find(({ object }) => (object as THREE.Mesh).isMesh && object.visible && object.userData.bird !== true)
    measured = { at: now, distance: Math.min(ZOOM.far, hit?.distance ?? ZOOM.far) }
    return measured.distance
  }
  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    e.stopImmediatePropagation()
    const rect = canvas.getBoundingClientRect()
    raycaster.setFromCamera(aim.set(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2), camera)
    const step = THREE.MathUtils.clamp(distanceAlong() * ZOOM.share, ZOOM.least, ZOOM.most)
    heading.copy(raycaster.ray.direction).multiplyScalar((-Math.sign(e.deltaY) * step * Math.min(3, Math.abs(e.deltaY) / 100)) || 0)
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
  // Vrai si un mur, un meuble ou un arbre opaque est devant la caméra visée : ce qu'on ne voit pas ne se clique pas (les vitres et le grillage laissent passer).
  const hidden = (name: string, distance: number): boolean =>
    raycaster.intersectObject(root, true).some((hit) => {
      const mesh = hit.object as THREE.Mesh
      if (hit.distance >= distance - 0.02 || !mesh.isMesh || mesh.userData.bird === true) return false
      if ((Array.isArray(mesh.material) ? mesh.material : [mesh.material]).every((material) => material.transparent)) return false
      for (let node: THREE.Object3D | null = mesh; node; node = node.parent) if (!node.visible || node.userData.camera === name) return false
      return true
    })
  // La caméra visée est la plus proche du regard : avec deux modèles sur le même rayon, c'est celle de devant qui s'ouvre.
  // Une caméra derrière un écran (la télé, un écran du bureau) n'est pas visée : c'est l'écran, devant elle, qu'on clique.
  const cameraUnder = (): string | null => {
    let nearest: { name: string; distance: number } | null = null
    for (const part of cameraParts) {
      const hit = raycaster.intersectObject(part.object, true)[0]
      if (hit && (!nearest || hit.distance < nearest.distance)) nearest = { name: part.name, distance: hit.distance }
    }
    const screen = raycaster.intersectObjects(tv.screens, false)[0]
    if (!nearest || (screen && screen.distance <= nearest.distance)) return null
    return hidden(nearest.name, nearest.distance) ? null : nearest.name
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
  // Les deux cartes ESP32 du bureau (`userData.espBoard`) et la box (`userData.freebox`) : un clic tire un trait blanc vers ce qu'elles commandent ou relient (à travers les murs), un second clic l'enlève.
  // Les cartes commandent des volets (`ESP_CONTROLS`) ; la box relie les clims, les deux cartes et le radiateur de la cage (le Player de la télé, branché par câble, a son propre trait vers la télé).
  const sources: { id: string; object: THREE.Object3D }[] = []
  const wired = { ac: new Map<string, THREE.Object3D>(), plug: null as THREE.Object3D | null, heatPump: null as THREE.Object3D | null, fridge: null as THREE.Object3D | null, desk: null as THREE.Object3D | null, screen: null as THREE.Object3D | null, google: null as THREE.Object3D | null, laptop: null as THREE.Object3D | null, phone: null as THREE.Object3D | null, extender: null as THREE.Object3D | null }
  root.traverse((object) => {
    if (typeof object.userData.espBoard === 'string') sources.push({ id: object.userData.espBoard, object })
    if (object.userData.freebox === true) sources.push({ id: 'freebox', object })
    if (object.userData.hueBridge === true) sources.push({ id: 'hue', object })
    if (object.userData.zigbeeKey === true) sources.push({ id: 'zigbee', object })
    if (object.userData.tvBox === true) sources.push({ id: 'player', object })
    if (object.userData.googleHome === true && !wired.google) wired.google = object
    if (object.userData.laptop === true && !wired.laptop) wired.laptop = object
    if (object.userData.phone === true && !wired.phone) wired.phone = object
    if (object.userData.tv === true && object.userData.tvFacing === undefined && !wired.screen) wired.screen = object
    if (typeof object.userData.acUnit === 'string' && !wired.ac.has(object.userData.acUnit)) wired.ac.set(object.userData.acUnit, object)
    if (object.userData.plug === true && !wired.plug) wired.plug = object
    if (object.userData.heatPump === true && !wired.heatPump) wired.heatPump = object
    if (object.userData.fridge === true && !wired.fridge) wired.fridge = object
    if (object.userData.desk === true && !wired.desk) wired.desk = object
    if (object.userData.wifiExtender === true && !wired.extender) wired.extender = object
  })
  // Les volets (la fenêtre et ses lames) : un trait d'une carte vers un volet prend sa couleur de la vue Matrix, violet fermé, bleu ciel ouvert.
  const slatted: { key: string; object: THREE.Object3D; slats: THREE.Object3D }[] = []
  root.traverse((object) => {
    if (typeof object.userData.shutter === 'string' && object.parent) slatted.push({ key: object.userData.shutter, object: object.parent, slats: object })
  })
  // Ce que la box relie répond ou non (`handle.reach`) : vert joignable, rouge sinon.
  let reach: Record<string, Reach> = {}
  const reachColor = (key: string): number => REACH_COLORS[reach[key] ?? 'down']
  const targetsOf = (id: string): { object: THREE.Object3D; color: number; kind: LinkKind }[] => {
    if (id === 'player') return wired.screen ? [{ object: wired.screen, color: ESP_LINK_COLOR, kind: 'hdmi' }] : []
    if (id === 'freebox') {
      const wifi = (object: THREE.Object3D, key: string) => ({ object, color: reachColor(key), kind: 'wifi' as const })
      return [
        ...[...wired.ac].map(([unit, object]) => wifi(object, `ac:${unit}`)),
        ...sources.filter((source) => source.id in ESP_CONTROLS).map((source) => wifi(source.object, `esp-${source.id}`)),
        ...(wired.plug ? [wifi(wired.plug, 'plug')] : []),
        // Le groupe extérieur de la pompe à chaleur : pas de WiFi à lui, mais sa puissance et sa température du dehors arrivent à la box par le module de la clim
        // qui le porte ; le trait suit donc l'état de cette clim.
        ...(wired.heatPump ? [wifi(wired.heatPump, `ac:${HEAT_PUMP_UNIT}`)] : []),
        // Le frigo, par sa prise connectée.
        ...(wired.fridge ? [wifi(wired.fridge, 'fridge')] : []),
        // Le PC fixe du bureau (et ses deux écrans), par sa prise connectée.
        ...(wired.desk ? [wifi(wired.desk, 'desk')] : []),
        // L'enceinte Google Home près de la télé est sur le WiFi de la box.
        ...(wired.google ? [wifi(wired.google, 'google-home')] : []),
        // Le portable ouvert sur la table basse est sur le WiFi de la box.
        ...(wired.laptop ? [wifi(wired.laptop, 'laptop')] : []),
        // Le téléphone sur la table ronde est sur le WiFi de la box.
        ...(wired.phone ? [wifi(wired.phone, 'phone')] : []),
        // Le répéteur WiFi posé sur le micro-ondes est relié à la box par le WiFi.
        ...(wired.extender ? [wifi(wired.extender, 'extender')] : []),
        // Le câble réseau (RJ45) de la box à la box de la télé est un câble dessiné (rose-rouge) : il se montre avec les traits de la box, pas de trait droit ici.
      ]
    }
    // Une carte ESP32 commande des volets (la carte Somfy par radio, la carte des servos par ses moteurs) : la roue crantée dans les deux cas, ce n'est pas du WiFi.
    return slatted
      .filter(({ key }) => ESP_CONTROLS[id].includes(key))
      .map(({ object, slats }) => ({ object, color: ((slats.userData.goal as number | undefined) ?? 0) >= 0.5 ? MATRIX_SHUTTER.closed : MATRIX_SHUTTER.open, kind: 'servo' as const }))
  }
  const links = new THREE.Group()
  links.renderOrder = 11
  // Les traits n'existent qu'en vue Matrix : le moteur dit quand la vue change. Ce qui est montré se choisit au-dessus de la vue (`showLinks`), pas en cliquant les appareils.
  links.visible = false
  root.add(links)
  let linked: LinkGroup = 'none'
  const clearLinks = (): void => {
    for (const part of [...links.children] as (THREE.Line | THREE.Sprite)[]) {
      part.geometry.dispose()
      ;(part.material as THREE.Material).dispose()
      links.remove(part)
    }
  }
  // Les traits d'une source (la box, une carte, le pont, la box de la télé).
  const drawFrom = (source: { id: string; object: THREE.Object3D }): void => {
    // Le milieu de ce qu'elle dessine (le groupe de la box est à l'origine : ses pièces ont leur place à elles).
    const from = root.worldToLocal(new THREE.Box3().setFromObject(source.object).getCenter(new THREE.Vector3()))
    // Un trait et, à son milieu, l'icône du type de liaison (WiFi, Zigbee, PoE, RJ45…) : un `Sprite` dessiné par-dessus tout.
    const draw = (to: THREE.Vector3, color: number, kind: LinkKind): void => {
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, to]), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true }))
      line.renderOrder = 11
      links.add(line)
      const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: linkIconOf(kind), depthTest: false, transparent: true }))
      icon.scale.set(0.16, 0.16, 1)
      icon.renderOrder = 12
      icon.position.copy(from).add(to).multiplyScalar(0.5)
      links.add(icon)
    }
    // Le pont Hue relie toutes les lampes, chaque trait à la couleur de l'état de la sienne : jaune allumée, gris éteinte, rouge injoignable.
    if (source.id === 'hue') {
      // Et le détecteur de mouvement de dehors (`userData.hueSensor`).
      root.traverse((object) => {
        if (object.userData.hueSensor === true && (object as THREE.Mesh).geometry.type !== 'CylinderGeometry') draw(root.worldToLocal(object.getWorldPosition(new THREE.Vector3())), HUE_LINK_COLORS.on, 'zigbee')
      })
      for (const lamp of lighting.lamps()) draw(root.worldToLocal(lamp.position), !lamp.reachable ? HUE_LINK_COLORS.unreachable : lamp.on ? HUE_LINK_COLORS.on : HUE_LINK_COLORS.off, 'zigbee')
      return
    }
    // La clé Zigbee et les détecteurs d'ouverture à venir : en blanc, ils ne sont pas encore branchés.
    if (source.id === 'zigbee') {
      root.traverse((object) => {
        if (object.userData.zigbeeEnd === true) draw(root.worldToLocal(object.getWorldPosition(new THREE.Vector3())), ESP_LINK_COLOR, 'zigbee')
      })
      return
    }
    for (const { object, color, kind } of targetsOf(source.id)) draw(root.worldToLocal(new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3())), color, kind)
  }
  const showLinks = (group: LinkGroup): void => {
    linked = group
    onBox?.(group === 'freebox')
    clearLinks()
    // « ESP32 » : les deux cartes à la fois.
    for (const source of sources) if (group === 'esp' ? source.id in ESP_CONTROLS : source.id === group) drawFrom(source)
    invalidate()
  }
  // Un warning de mouvement montré (il passe devant tout : il se voit à travers les murs) : la caméra et le clip à ouvrir.
  const warningUnder = (): { camera: string; id: string } | null => {
    const hit = raycaster.intersectObjects(warnings.filter((sprite) => sprite.visible), false)[0]
    return (hit?.object.userData.warning as { camera: string; id: string } | undefined) ?? null
  }
  let pressed: { x: number; y: number } | null = null
  // Au doigt, le pincement et le glisser à deux doigts avancent d'une part de la distance au pivot : un pivot resté loin devant bloque le zoom, et rend le déplacement minuscule de près.
  // Au début du geste, le pivot est donc replacé sur ce qui est au centre de l'écran (la caméra ne bouge pas).
  const repivot = (): void => {
    raycaster.setFromCamera(aim.set(0, 0), camera)
    measured = { at: -Infinity, distance: ZOOM.far }
    const distance = Math.max(ZOOM.least, distanceAlong())
    controls.target.copy(camera.position).addScaledVector(raycaster.ray.direction, distance)
  }
  // Un clic sur le décor (rien d'autre à faire) en fait le centre de rotation : le pivot glisse vers le point touché, la vue se recentre dessus (le rayon est celui du clic).
  let glide = 0
  const pivotOn = (): void => {
    const hit = raycaster.intersectObject(root, true).find(({ object }) => (object as THREE.Mesh).isMesh && object.visible && object.userData.bird !== true)
    if (!hit) return
    const from = controls.target.clone()
    const start = performance.now()
    cancelAnimationFrame(glide)
    const step = (): void => {
      const t = Math.min(1, (performance.now() - start) / PIVOT_GLIDE_MS)
      controls.target.lerpVectors(from, hit.point, t * (2 - t))
      controls.update()
      invalidate()
      if (t < 1) glide = requestAnimationFrame(step)
    }
    glide = requestAnimationFrame(step)
  }
  const onPointerDown = (e: PointerEvent) => {
    cancelAnimationFrame(glide)
    pressed = e.button === 0 ? { x: e.clientX, y: e.clientY } : null
    if (e.pointerType === 'touch') repivot()
  }
  const onPointerMove = (e: PointerEvent) => {
    if (e.buttons === 0) canvas.style.cursor = bird?.under(e.clientX, e.clientY) || lampUnder(e) || warningUnder() !== null || acUnder() !== null || cameraUnder() !== null || tvUnder() !== null || plugUnder()  || shutterUnder() ? 'pointer' : ''
  }
  const onPointerUp = (e: PointerEvent) => {
    const start = pressed
    pressed = null
    if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > CLICK_SLOP) return
    // Les oiseaux d'abord : un clic sur l'un d'eux le fait suivre par la vue (un clic ailleurs arrête de le suivre, et agit comme d'habitude).
    const onBird = bird?.under(e.clientX, e.clientY) ?? false
    bird?.click(onBird)
    if (onBird) return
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
      else pivotOn()
    }
  }
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)

  const setMatrix = (on: boolean): void => {
    links.visible = on
    if (!on) showLinks('none')
  }
  // Les lampes ont changé d'état : les traits du pont Hue (s'ils sont montrés) reprennent les bonnes couleurs.
  const refreshLinks = (): void => {
    if (linked !== 'none') showLinks(linked)
  }
  const setReach = (next: Record<string, Reach>): void => {
    reach = next
    refreshLinks()
  }
  const dispose = () => {
    cancelAnimationFrame(glide)
    clearLinks()
    root.remove(links)
    host.removeEventListener('mousedown', noAutoscroll)
    canvas.removeEventListener('wheel', onWheel, { capture: true })
    canvas.removeEventListener('pointerdown', onPointerDown)
    canvas.removeEventListener('pointermove', onPointerMove)
    canvas.removeEventListener('pointerup', onPointerUp)
  }
  return { dispose, setMatrix, refreshLinks, setReach, showLinks }
}
