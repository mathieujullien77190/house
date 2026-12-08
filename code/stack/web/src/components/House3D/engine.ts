import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { disposeObject } from '@/lib/three'
import { BASE, DAYLIGHT, REST, START, START_TARGET, TARGET, TOP, VIEW_HEIGHT } from './constants'
import type { Quality } from './constants'
import { SITE } from './garden/layout'
import { buildScene } from './helpers'
import { OUTDOOR, renderLayers, splitLayers } from './layers'
import { applyClock } from './live'
import { createLighting } from './lighting'
import { createCables } from './cables'
import type { SunPosition } from './sunPosition'
import { createFields } from './fields'
import { createSpotlights } from './spotlights'
import { createAcLabels, createMatrix, createSignalLabels } from './matrix'
import { createLegend } from './legend'
import { createSpill } from './spill'
import { shutterSlats, stepShutters } from './shutters'
import { onPhotoLoad } from './textures'
import { createPortLights } from './ports'
import { createTv } from './tv'
import { createPicking } from './picking'
import { createMotionWarnings } from './warnings'
import type { SceneHandle } from './types'
import { createFlock } from '@/components/House3D/garden/birds'
import { createBirdFollow } from './birdFollow'

/** Les oiseaux du jardin sont redessinés au plus 30 fois par seconde. */
const BIRD_FRAME_MS = 1000 / 30

/** Ce qu'un clic dans la scène déclenche : l'allumage d'une lampe ou d'une clim, l'ouverture d'une caméra, la prise du radiateur, l'ordre d'un volet. */
export interface Actions {
  lamp: (id: string) => void
  ac: (id: string) => void
  /** Ouvre une caméra ; avec `eventId`, sur ce clip (un warning de mouvement cliqué). */
  camera?: (name: string, eventId?: string) => void
  plug: () => void
  shutter: (key: string) => void
}

/** Ce que le moteur demande au composant : les actions du moment (relues à chaque clic, pas figées à la création), et l'heure de la pendule. */
export interface EngineHooks {
  actions: { current: Actions }
  onHour: (hour: number) => void
}

export interface Engine {
  /** Ce que la scène expose au composant pour réagir aux boutons et à la maison. */
  handle: SceneHandle
  /** Détruit la scène : minuteurs, écouteurs, géométries, rendu, contexte WebGL. */
  dispose: () => void
}

/**
 * Le moteur de la vue 3D, sans React : le rendu à la demande, la caméra et ses commandes (molette à pas fixe, clic molette), les clics sur la scène (lampes, clims, caméras,
 * télé, radiateur, volets), la pendule, les voyants du switch, la vue Matrix. Le composant le crée à l'ouverture, le règle par son `handle`, et le détruit (`dispose`).
 */

export const createEngine = (host: HTMLDivElement, quality: Quality, hooks: EngineHooks): Engine => {
  const renderer = new THREE.WebGLRenderer({ antialias: quality.antialias, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.pixelRatio))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  // L'ombre du soleil n'est refaite que sur demande (`invalidate(true)`) : la scène n'est pas dessinée deux fois par image.
  renderer.shadowMap.autoUpdate = false
  host.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const parts = buildScene(quality)
  scene.add(parts.root)
  // Une lumière d'ambiance faible, et le soleil : dosés plus bas selon le jour qui entre ; le reste vient des lampes de la maison.
  const ambient = new THREE.HemisphereLight(0xffffff, 0xb59a7a, DAYLIGHT.night)
  // L'ambiance et le soleil éclairent la maison et le jardin (les deux couches).
  ambient.layers.enable(OUTDOOR)
  scene.add(ambient)
  const sun = new THREE.DirectionalLight(0xfff4e0, 0)
  sun.position.set(3, 9, 7)
  sun.castShadow = true
  sun.shadow.mapSize.set(quality.shadowMap, quality.shadowMap)
  sun.shadow.camera.left = -8
  sun.shadow.camera.right = 8
  sun.shadow.camera.top = 8
  sun.shadow.camera.bottom = -8
  sun.shadow.camera.near = 0.5
  sun.shadow.camera.far = 30
  sun.shadow.bias = -0.0005
  sun.layers.enable(OUTDOOR)
  scene.add(sun)
  // Les oiseaux du jardin, avant le rangement en couches : ils sont dessinés avec le jardin.
  const flock = createFlock(parts.root)
  parts.root.add(flock.group)
  splitLayers(parts.root)
  const lighting = createLighting(parts.root)
  const tv = createTv(parts.root)
  applyClock(parts.root, new Date())

  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 260)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  const follow = createBirdFollow({ camera, controls, canvas: renderer.domElement, flock, invalidate: () => invalidate() })
  // La molette zoome vers ce qui est sous la souris, pas vers le point de pivot : sinon son pas dépend de la distance à ce pivot (qui
  // bouge quand on déplace la vue), et le zoom bute dessus sans raison apparente.
  controls.zoomToCursor = true
  // Pas de limite de zoom (la molette avance d'un pas fixe : `onWheel`).
  controls.minDistance = 0
  controls.maxDistance = Infinity
  controls.maxPolarAngle = Math.PI / 2 - 0.02
  // Le clic molette tourne la vue comme le clic gauche (par défaut il zoomait) ; sans preventDefault, le navigateur lance son défilement automatique.
  controls.mouseButtons.MIDDLE = THREE.MOUSE.ROTATE

  // Rendu à la demande : une image n'est dessinée que si quelque chose a changé (`invalidate`), ou tant que quelque chose bouge
  // (un volet, la caméra qui finit sa course). Au repos, rien ne tourne : ni boucle, ni rendu.
  let visible = true
  let frame = 0
  let last = 0
  let dirty = false
  // L'ombre du soleil est à refaire (à la première image, puis quand ce qui la porte change).
  let stale = true
  const shutters = shutterSlats(parts.root)
  // `birdAt` : l'heure de la dernière image des oiseaux.
  let birdAt = 0
  // Une lame de volet apparaît ou disparaît : il faut une image, et son ombre change aussi.
  const onSlat = () => {
    dirty = true
    stale = true
  }
  const tick = () => {
    frame = 0
    const now = performance.now()
    // Les volets en mouvement avancent du temps écoulé (au plus un quart de seconde, après une pause de l'onglet), même hors de l'écran.
    const elapsed = Math.min(0.25, (now - last) / 1000)
    last = now
    const moving = stepShutters(shutters, elapsed, onSlat)
    // Les oiseaux du jardin vivent : une image toutes les 33 ms (30 par seconde) tant que la vue est à l'écran et qu'ils sont montrés (pas en vue Matrix) ;
    // la vue suit celui qu'on a cliqué.
    const alive = visible && flock.group.visible && flock.birds.length > 0
    if (alive && now - birdAt >= BIRD_FRAME_MS) {
      flock.update(Math.min(0.25, (now - birdAt) / 1000))
      follow.step()
      birdAt = now
      dirty = true
    }
    // Hors de l'écran, rien n'est dessiné.
    if (visible) {
      // La caméra finit sa course (amortissement) : tant qu'elle bouge, son `change` redemande une image.
      controls.update()
      if (dirty) {
        dirty = false
        const shadows = stale
        stale = false
        // La télé allumée est redessinée d'abord : elle montre la vue d'une caméra de la scène.
        if (tv.active()) tv.render(renderer, scene, !sun.visible)
        // Le jardin puis la maison, chacun avec ses lampes (elles ne traversent pas les murs).
        renderLayers(renderer, scene, camera, shadows)
        legend.update()
      }
    }
    if ((moving || alive) && frame === 0) frame = requestAnimationFrame(tick)
  }
  const invalidate = (shadows = false) => {
    dirty = true
    if (shadows) stale = true
    if (frame !== 0) return
    // Après un repos, le temps repart de maintenant : le premier pas ne compte pas la pause.
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  // La caméra a bougé (à la souris, au doigt, ou en finissant sa course) : une image.
  const onMove = () => invalidate()
  controls.addEventListener('change', onMove)
  // Une photo accrochée au mur finit de se charger : une image pour la montrer.
  const unwatch = onPhotoLoad(invalidate)
  // La pendule de la cuisine donne l'heure, remise à jour quatre fois par minute (ses aiguilles portent une ombre).
  const clockTimer = setInterval(() => {
    const now = new Date()
    applyClock(parts.root, now)
    hooks.onHour(now.getHours())
    invalidate(true)
  }, 15_000)
  const ports = createPortLights(parts.root)
  const canvas = renderer.domElement
  // La légende des plantes : des étiquettes HTML posées sur la scène, replacées après chaque image.
  const legend = createLegend(host, parts.root, camera)
  const warnings = createMotionWarnings(parts.root)
  // Les câbles dessinés (rose-rouge) : montrés en mode édition, ou avec les traits de la box quand on la clique.
  const cableMode = { editing: false, box: false }
  // Un clic sur un oiseau : la vue le suit (voir `createBirdFollow`).
  const picking = createPicking({ host, canvas, camera, controls, root: parts.root, lighting, tv, warnings: warnings.sprites, actions: hooks.actions, invalidate, bird: follow, onBox: (on) => {
    cableMode.box = on
    refreshCables()
  } })

  const lookFrom = (from: { x: number; y: number; z: number }, target: { x: number; y: number; z: number }) => {
    camera.position.set(from.x, from.y, from.z)
    controls.target.set(target.x, target.y, target.z)
    controls.update()
    invalidate()
  }
  lookFrom(START, START_TARGET)
  // Le zoom sur un point (le bout d'un câble) : la vue le prend pour cible et s'en approche à 1,2 m, sans changer de direction.
  const focusOn = (point: [number, number, number]) => {
    const back = camera.position.clone().sub(controls.target).setLength(1.2)
    controls.target.set(point[0], point[1], point[2])
    camera.position.copy(controls.target).add(back)
    controls.update()
    invalidate()
  }

  const resize = () => {
    const width = host.clientWidth
    if (width === 0) return
    renderer.setSize(width, VIEW_HEIGHT)
    camera.aspect = width / VIEW_HEIGHT
    camera.updateProjectionMatrix()
    invalidate()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()

  // Pas de rendu quand la vue est hors de l'écran ; à son retour, une image.
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) invalidate()
  })
  visibility.observe(host)

  invalidate()

  // La vue Matrix : fond noir opaque et arêtes vertes ; à la sortie, le fond redevient transparent.
  const showMatrix = createMatrix(parts.root)
  // En vue Matrix, la température de chaque pièce s'affiche à côté de sa clim (une étiquette toujours tournée vers l'utilisateur).
  const labels = createAcLabels(parts.root, [
    { id: 'sdb', at: new THREE.Vector3(REST.bathSouth + 0.6, 1.85, REST.bathWest + 0.13) },
    // Dans la cage : dans le coin du fond (les deux pans de bois, côté haie). Dehors : juste au-dessus de la caméra « volière extérieur ».
    { id: 'cage-in', at: new THREE.Vector3(SITE.cageX2 - 0.85 * 1.5, 1.9 - BASE.rise, SITE.cageZ2 - 0.25) },
    { id: 'cage-out', at: new THREE.Vector3(SITE.cageX2 - 0.2, 1.95 - BASE.rise, SITE.cageZ1 + 0.14 + 0.85) },
  ])
  // Et les barres de signal WiFi des appareils (clims, prise du radiateur, Player), au-dessus des étiquettes.
  const signals = createSignalLabels(parts.root)
  // Les câbles du mode édition, dessinés par-dessus la scène construite (la vue Matrix les laisse tels quels).
  const cables = createCables(parts.root)
  const refreshCables = (): void => {
    cables.show(cableMode.editing || cableMode.box)
    invalidate()
  }
  let matrixShown = false
  let background = 0x000000
  const showFields = createFields(parts.root)
  const showSpotlights = createSpotlights(parts.root)
  const matrix = (on: boolean) => {
    matrixShown = on
    // Pas d'oiseau en vue Matrix : cachés, immobiles, et la vue n'en suit plus.
    flock.show(!on)
    follow.release()
    picking.setMatrix(on)
    showMatrix(on)
    showMatrix.tint()
    // Le champ des caméras n'existe qu'en vue Matrix.
    if (!on) showFields(false)
    labels.show(on)
    signals.show(on)
    renderer.setClearColor(background, on ? 1 : 0)
    invalidate(true)
  }
  const matrixTheme = (day: boolean) => {
    background = showMatrix.theme(day)
    renderer.setClearColor(background, matrixShown ? 1 : 0)
    invalidate(true)
  }
  // Le soleil : fixe en « Jour » (en haut, vers le sud-est, une zone d'ombre de 16 m), ou à sa vraie place (« Heure actuelle ») avec une zone d'ombre plus grande : en hiver, soleil bas, les ombres font trois fois la hauteur des objets.
  const sunFixed = new THREE.Vector3(3, 9, 7)
  let daylightNow = 0
  let sunScale = 1
  const lightSun = () => {
    sun.intensity = DAYLIGHT.sun * daylightNow * sunScale
    sun.visible = sun.intensity > 0
  }
  const setSun = (position: SunPosition | null) => {
    const reach = position ? 14 : 8
    if (position) {
      // x vers le nord, z vers l'est : l'azimut part du nord vers l'est ; sous l'horizon le soleil n'éclaire plus (il s'éteint un peu avant, au crépuscule).
      const altitude = Math.max(position.altitude, 0.05)
      sun.position.set(Math.cos(altitude) * Math.cos(position.azimuth), Math.sin(altitude), Math.cos(altitude) * Math.sin(position.azimuth)).multiplyScalar(40)
      sunScale = Math.min(1, Math.max(0, position.altitude / 0.17))
    } else {
      sun.position.copy(sunFixed)
      sunScale = 1
    }
    sun.shadow.camera.left = -reach
    sun.shadow.camera.right = reach
    sun.shadow.camera.top = reach
    sun.shadow.camera.bottom = -reach
    sun.shadow.camera.far = position ? 90 : 30
    sun.shadow.camera.updateProjectionMatrix()
    lightSun()
  }
  const handle: SceneHandle = { root: parts.root, ambient, sun, setSun, setDaylight: (daylight) => {
    ambient.intensity = DAYLIGHT.night + DAYLIGHT.day * daylight
    daylightNow = daylight
    lightSun()
  }, controls, lighting, spill: createSpill(parts.root), labels, signals, cables, cableEdit: (on) => {
      cableMode.editing = on
      refreshCables()
    }, ports, warnings, invalidate, resetView: () => lookFrom(START, START_TARGET), focus: focusOn, reach: picking.setReach, topView: () => lookFrom(TOP, TARGET), matrix, matrixTheme, links: picking.showLinks, spotlights: (states) => {
      showSpotlights(states)
      invalidate()
    }, fields: (on) => {
      showFields(on)
      invalidate()
    }, projects: (on) => {
      parts.root.traverse((object) => {
        if (object.userData.project === true) object.visible = on
      })
      // Leur ombre part ou revient avec eux.
      invalidate(true)
    }, legend: (on) => {
      legend.show(on)
      invalidate()
    }, tintLamps: () => {
      showMatrix.tint()
      picking.refreshLinks()
    }, tintCameras: showMatrix.cameras, tintDevices: showMatrix.devices }
  if (quality.matrixStart) matrix(true)

  const dispose = () => {
    cancelAnimationFrame(frame)
    unwatch()
    clearInterval(clockTimer)
    controls.removeEventListener('change', onMove)
    observer.disconnect()
    picking.dispose()
    legend.dispose()
    visibility.disconnect()
    tv.dispose()
    controls.dispose()
    disposeObject(scene)
    sun.shadow.map?.dispose()
    renderer.dispose()
    // Libère le contexte WebGL tout de suite au lieu d'attendre le ramasse-miettes.
    renderer.forceContextLoss()
    renderer.domElement.remove()
  }
  return { handle, dispose }
}
