import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import type * as THREE from 'three'
import { boxPoll, eventsPoll, livePoll, powerPoll, spotlightsPoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'
import type { BoxState, CameraPower, CameraRow, EventRow, Spotlight } from '@/types'
import type { Cable } from '@/lib/api'
import { CAMERA_SWITCH } from './constants'
import { HOUSE_LATITUDE, HOUSE_LONGITUDE } from '@/components/Weather/constants'
import { applyAcLed } from './live'
import { motionKindsOf } from './sceneState'
import type { MotionWarning } from './warnings'
import type { CameraState } from './matrix'
import { applyShutters } from './shutters'
import { sunPosition } from './sunPosition'
import type { LightMode, Reach, SceneHandle, SceneLamp } from './types'

/** La cadence des états des caméras et des warnings ; tout s'arrête quand la Home est cachée (`PollActive`) ou la page aussi. */
const POLL_MS = 5000
/** La box (le signal WiFi du Player) : relue toutes les 30 s, dans la lecture partagée `boxPoll`. */
const BOX_POLL_MS = 30_000
const NO_POWER: CameraPower[] = []
const NO_SPOTLIGHTS: Spotlight[] = []
const SPOTLIGHT_POLL_MS = 10_000
const NO_EVENTS: EventRow[] = []
const NO_CAMERAS: CameraRow[] = []

/**
 * Ce que la maison dit, à répercuter dans la scène. Les états sont déjà en texte (JSON) : une valeur qui ne change pas ne relance aucun effet.
 * `animateUntil` : jusqu'à quand le changement d'état d'un volet qu'on vient de cliquer est animé (en millisecondes de `performance.now()`).
 */
export interface SceneState {
  lampsKey: string
  closedKey: string
  acKey: string
  acTempsKey: string
  /** Le signal WiFi de chaque appareil de la scène (`signalsOf`), en texte JSON. */
  signalsKey?: string
  /** Ce que la box relie et qui répond (`reachOf`), en texte JSON. */
  reachKey?: string
  /** Les câbles dessinés (`Cable[]`, le brouillon compris), en texte JSON. */
  cablesKey?: string
  /** Le mode édition des câbles est allumé. */
  cablesEditing?: boolean
  /** L'instant (millisecondes) d'où vient la place du soleil en « Heure actuelle » : pris à l'ouverture de la vue, jamais rafraîchi (recharger la page). */
  sunAt?: number
  /** L'état des ports des deux switchs PoE (`usePortStates`), en texte JSON. */
  portsKey?: string
  plugOn: boolean | null
  matrixOn: boolean
  light: LightMode
  sky: number
  animateUntil: RefObject<number>
  supported: boolean
}

/** Le projecteur des caméras (`spotlightsPoll`, partagé avec les caméras : un clic ailleurs se voit tout de suite ; relu toutes les 10 s) en texte JSON : nom de la caméra, puis allumé, éteint ou null. */
export const useSpotlights = (apiKey: string): string => {
  const { data = NO_SPOTLIGHTS } = usePoll(spotlightsPoll, apiKey, SPOTLIGHT_POLL_MS)
  return JSON.stringify(Object.fromEntries(data.map((item) => [item.camera, item.on])))
}

/** Le projecteur des caméras suit son état. */
export const useSpotlightBinding = (scene: RefObject<SceneHandle | null>, states: string, supported: boolean): void => {
  useEffect(() => {
    scene.current?.spotlights(JSON.parse(states) as Record<string, boolean | null>)
  }, [scene, states, supported])
}

/** L'état des caméras, lu sur le switch PoE (`powerPoll`, partagé, demandé toutes les 5 s) en texte JSON : nom de la caméra, puis on, starting ou off. Une lecture ratée garde le dernier état. */
export const useCameraStates = (apiKey: string): string => {
  const { data = NO_POWER } = usePoll(powerPoll, apiKey, POLL_MS)
  return JSON.stringify(Object.fromEntries(data.map((item) => [item.camera, item.streaming ? 'on' : item.powered ? 'starting' : 'off'])))
}

/** L'état des ports des deux switchs PoE (`/poe`, la même lecture partagée), en texte JSON : `<switch>:<port>` (`1:3`), vrai si le switch alimente la caméra du port. */
export const usePortStates = (apiKey: string): string => {
  const { data = NO_POWER } = usePoll(powerPoll, apiKey, POLL_MS)
  return JSON.stringify(Object.fromEntries(data.map((item) => [`${CAMERA_SWITCH[item.camera] ?? 1}:${item.port}`, item.powered])))
}

/**
 * Les warnings de mouvement des caméras (texte JSON : nom de la caméra, puis `eyes` ou `motion`), d'après les derniers événements (`eventsPoll`, la lecture partagée avec la page)
 * et les caméras (`GET /direct` : leur mode pluie ou vent qui s'applique), demandés toutes les 5 s, sans recharger la page. Une lecture ratée garde le dernier état connu de sa source
 * (au départ : aucun événement, aucune caméra cachée).
 */
export const useMotionKinds = (apiKey: string): string => {
  const { data: events = NO_EVENTS } = usePoll(eventsPoll, apiKey, POLL_MS)
  const { data: cameras = NO_CAMERAS } = usePoll(livePoll, apiKey, POLL_MS)
  return JSON.stringify(motionKindsOf(events, cameras))
}

/** La Freebox (`boxPoll`, partagée, demandée toutes les 30 s) : ses appareils et leur signal WiFi ; undefined avant la première lecture réussie. */
export const useBoxState = (apiKey: string): BoxState | undefined => usePoll(boxPoll, apiKey, BOX_POLL_MS).data

/** Le thème de la WebApp (l'attribut `data-theme` de la page, posé par son bouton) : `light` par défaut, suivi quand il change. */
export const usePageTheme = (): string => {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? 'light')
  useEffect(() => {
    const watcher = new MutationObserver(() => setTheme(document.documentElement.dataset.theme ?? 'light'))
    watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => watcher.disconnect()
  }, [])
  return theme
}

/**
 * Fait suivre la scène à la maison : chaque effet lit la scène du moment (`scene.current`, rien tant qu'elle n'est pas construite) et la règle d'après un état. Les lampes éclairent
 * (et un peu de leur lumière sort par les fenêtres aux volets ouverts), les volets et le ciel dosent le jour, les voyants et les cercles de la vue Matrix suivent la clim, la prise et les caméras.
 */
export const useSceneBindings = (scene: RefObject<SceneHandle | null>, state: SceneState, cameraStates: string, pageTheme: string, motionKinds = '{}'): void => {
  const { lampsKey, closedKey, acKey, acTempsKey, signalsKey = '{}', reachKey = '{}', cablesKey = '[]', cablesEditing = false, sunAt = 0, portsKey = '{}', plugOn, matrixOn, light, sky, animateUntil, supported } = state

  // Les lampes du pont éclairent la scène : à chaque changement d'état (allumée, intensité, couleur) ou de place.
  useEffect(() => {
    const current = scene.current
    if (!current) return
    current.lighting.apply(JSON.parse(lampsKey) as SceneLamp[], matrixOn)
    current.tintLamps()
    // Par les fenêtres aux volets ouverts, un peu de la lumière des lampes sort dehors.
    current.spill.apply(current.lighting.sources(), JSON.parse(closedKey) as Record<string, number>)
    current.invalidate()
  }, [scene, lampsKey, closedKey, supported, matrixOn])

  // Les volets de la scène se règlent, et le jour qui entre avec eux : la part de vitre découverte, fois la clarté du ciel, éclaire toute
  // la pièce d'une manière générale (ambiance et soleil), sans rayon par fenêtre.
  useEffect(() => {
    const current = scene.current
    if (!current) return
    const open = applyShutters(current.root, JSON.parse(closedKey) as Record<string, number>, performance.now() < animateUntil.current)
    // « Jour » : plein jour, quels que soient l'heure et les volets ; « Heure actuelle » : le jour qui entre vraiment.
    const daylight = light === 'day' ? 1 : open * sky
    // « Heure actuelle » : le soleil à sa vraie place (saison et heure), donc les ombres aussi ; « Jour » : le soleil fixe.
    current.setSun(light === 'day' ? null : sunPosition(new Date(sunAt), HOUSE_LATITUDE, HOUSE_LONGITUDE))
    current.setDaylight(daylight)
    // En vue Matrix, la couleur des volets suit leur état.
    current.tintLamps()
    current.invalidate(true)
  }, [scene, animateUntil, closedKey, sky, light, sunAt, supported])

  // Le voyant de la clim suit la vraie.
  useEffect(() => {
    const current = scene.current
    if (!current) return
    applyAcLed(current.root, JSON.parse(acKey) as Record<string, boolean | null>)
    current.labels.apply(JSON.parse(acTempsKey) as Record<string, number | null>, JSON.parse(acKey) as Record<string, boolean | null>)
    current.invalidate()
  }, [scene, acKey, acTempsKey, supported])

  // Les barres de signal WiFi (vue Matrix) suivent les clims, la prise et la box.
  useEffect(() => {
    const current = scene.current
    if (!current) return
    current.signals.apply(JSON.parse(signalsKey) as Record<string, number | null>, JSON.parse(acKey) as Record<string, boolean | null>)
    current.invalidate()
  }, [scene, signalsKey, acKey, supported])

  // Les traits de la box (vue Matrix) prennent la couleur de l'état de ce qu'elle relie.
  useEffect(() => {
    const current = scene.current
    if (!current) return
    current.reach(JSON.parse(reachKey) as Record<string, Reach>)
    current.invalidate()
  }, [scene, reachKey, supported])

  // Les voyants de port des deux switchs suivent le PoE réel.
  useEffect(() => {
    const current = scene.current
    if (!current) return
    current.ports.apply(JSON.parse(portsKey) as Record<string, boolean>)
    current.invalidate()
  }, [scene, portsKey, supported])

  // Le mode édition montre les câbles (sinon ils n'apparaissent qu'avec les traits de la box).
  useEffect(() => {
    scene.current?.cableEdit(cablesEditing)
  }, [scene, cablesEditing, supported])

  // Les câbles dessinés (et celui qu'on est en train de dessiner) suivent le mode édition.
  useEffect(() => {
    const current = scene.current
    if (!current) return
    current.cables.apply(JSON.parse(cablesKey) as Cable[])
    current.invalidate()
  }, [scene, cablesKey, supported])

  // Les cercles des caméras, en vue Matrix, suivent leur état.
  useEffect(() => {
    const current = scene.current
    if (!current) return
    current.tintCameras(JSON.parse(cameraStates) as Record<string, CameraState>)
    current.invalidate()
  }, [scene, cameraStates, supported])

  // Les warnings de mouvement, au-dessus des caméras qui ont des clips non lus.
  useEffect(() => {
    const current = scene.current
    if (!current) return
    current.warnings.apply(JSON.parse(motionKinds) as Record<string, MotionWarning>)
    current.invalidate()
  }, [scene, motionKinds, supported])

  // La vue Matrix suit le thème de la WebApp : clair, gris sur fond clair ; sombre, verts sur fond noir.
  useEffect(() => {
    scene.current?.matrixTheme(pageTheme !== 'dark')
  }, [scene, pageTheme, supported])

  // Les cercles des clims et du radiateur, en vue Matrix : verts en marche, rouges à l'arrêt.
  useEffect(() => {
    const current = scene.current
    if (!current) return
    current.tintDevices({ ...(JSON.parse(acKey) as Record<string, boolean | null>), plug: plugOn })
    current.invalidate()
  }, [scene, acKey, plugOn, matrixOn, supported])

  // Le voyant du radiateur suit la prise : rouge allumée, gris éteinte ou inconnue ; en vue Matrix, vert allumée, rouge éteinte (comme ceux des clims).
  useEffect(() => {
    const current = scene.current
    if (!current) return
    current.root.traverse((object) => {
      if (object.userData.plugLed === true) ((object as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(matrixOn ? (plugOn ? 0x2fd45a : 0xd43a2f) : plugOn ? 0xff3b30 : 0x4a4640)
    })
    current.invalidate()
  }, [scene, plugOn, matrixOn, supported])
}
