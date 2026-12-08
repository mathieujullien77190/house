import { FRIDGE_POLL_MS } from './constants'
import { fridgePoll } from '@/lib/polls'
import { usePoll } from '@/lib/sharedPoll'
import type { LinkGroup } from './constants'
import { useBoxState, useCameraStates, useMotionKinds, usePageTheme, usePortStates, useSceneBindings, useSpotlightBinding, useSpotlights } from './bindings'
import { createEngine } from './engine'
import House3DUI from './UI'
import type { Actions } from './engine'
import { useEffect, useRef, useState } from 'react'
import { LAMP_PLACES } from '@/components/Lights/constants'
import type { Cable } from '@/lib/api'
import { supportsWebGL } from '@/lib/three'
import { useCables } from '@/lib/useCables'
import { useAcUnits } from '@/lib/useAcUnits'
import { usePlugControl } from '@/lib/usePlug'
import { useSensors } from '@/lib/useSensors'
import { useMobile } from '@/lib/useMobile'
import { useLampPlan } from '@/lib/useLampPlan'
import { useShutters } from '@/lib/useShutters'
import { useWeather } from '@/lib/useWeather'
import { HOUSE_LATITUDE, HOUSE_LONGITUDE } from '@/components/Weather/constants'
import { extendCable, shortenCable } from './cables'
import { CABLE_START, SHUTTER_ANIMATE_MS, QUALITY } from './constants'
import { loadLight, saveLight } from './light'
import { acPowersOf, closedStatesOf, reachOf, sceneLampsOf, shutterOf, signalsOf, temperaturesOf } from './sceneState'
import { skyOf } from './shutters'
import type { House3DProps, LightMode, SceneHandle } from './types'

/**
 * La maison et le jardin en 3D (la vue de Home), éclairés par les vraies lampes Hue : chaque lampe
 * placée sur le plan de la maison dans ces pièces allume la scène avec son intensité et sa couleur du moment (relues toutes les 5 s).
 */
const House3D = ({ apiKey, onOpenCamera }: House3DProps) => {
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<SceneHandle | null>(null)
  const [supported] = useState(supportsWebGL)
  // La qualité du rendu est choisie une fois, à l'ouverture, selon l'appareil : un téléphone qu'on tourne (ou une fenêtre qu'on
  // rétrécit) garde celle du départ, la scène n'est pas reconstruite.
  const mobile = useMobile()
  const [quality] = useState(() => (mobile ? QUALITY.phone : QUALITY.desktop))
  // La lumière : plein jour forcé, ou le jour qu'il fait vraiment ; choisie au-dessus de la vue, gardée sur l'appareil.
  const [light, setLight] = useState(loadLight)
  // La vue « Matrix » : éteinte à chaque ouverture (rien n'est gardé).
  // Sur téléphone, la scène s'ouvre en vue Matrix (la plus légère) ; sur ordinateur, en vue normale ; le bouton passe de l'une à l'autre.
  const [matrixOn, setMatrixOn] = useState(quality.matrixStart)
  // La légende des plantes (vue normale seulement) : éteinte à chaque ouverture, et quand on passe en vue Matrix.
  const [legendOn, setLegendOn] = useState(false)
  const toggleLegend = () => {
    sceneRef.current?.legend(!legendOn)
    setLegendOn(!legendOn)
  }
  // Le champ de vision des caméras (vue Matrix seulement) : éteint à chaque ouverture, et quand on quitte la vue Matrix.
  const [fieldsOn, setFieldsOn] = useState(false)
  const toggleFields = () => {
    sceneRef.current?.fields(!fieldsOn)
    setFieldsOn(!fieldsOn)
  }
  // Les projets (pergola, terrasse en ipé et salon de jardin, mobilier de la chambre de Matou) : montrés à chaque ouverture.
  const [projectsOn, setProjectsOn] = useState(true)
  const toggleProjects = () => {
    sceneRef.current?.projects(!projectsOn)
    setProjectsOn(!projectsOn)
  }
  // Les liaisons montrées en vue Matrix : aucune au départ, et en revenant à la vue normale.
  const [links, setLinks] = useState<LinkGroup>('none')
  const chooseLinks = (group: LinkGroup) => {
    setLinks(group)
    sceneRef.current?.links(group)
  }
  const toggleMatrix = () => {
    if (matrixOn) {
      setFieldsOn(false)
      setLinks('none')
    }
    if (!matrixOn && legendOn) {
      sceneRef.current?.legend(false)
      setLegendOn(false)
    }
    sceneRef.current?.matrix(!matrixOn)
    setMatrixOn(!matrixOn)
  }
  const chooseLight = (next: LightMode) => {
    setLight(next)
    saveLight(next)
  }
  // L'heure du moment, remise à jour avec la pendule : sans météo, c'est elle qui dit s'il fait jour.
  const [hour, setHour] = useState(() => new Date().getHours())
  // L'instant d'où vient la place du soleil (« Heure actuelle ») : pris une fois à l'ouverture, les ombres n'évoluent pas avec l'heure ; il faut recharger la page pour les remettre à jour.
  const [sunAt] = useState(() => Date.now())
  const { lamps, toggle } = useLampPlan(apiKey, LAMP_PLACES, true)
  // La clim du salon (au-dessus du bureau) : en marche, à l'arrêt, ou inconnue (pas encore lue, injoignable).
  const ac = useAcUnits(apiKey)
  const acPowers = acPowersOf(ac.units)
  const acKey = JSON.stringify(acPowers)
  // La prise connectée (le chauffage de la cage) : son état, relu toutes les 5 s ; un clic sur le radiateur de la scène l'allume (pendant la durée de l'onglet Volière) ou l'éteint.
  const { plug, toggle: togglePlug } = usePlugControl(apiKey, true)
  const plugOn = plug ? plug.on : null
  // La température de chaque pièce (clims et détecteurs Hue).
  const sensors = useSensors(apiKey, true)
  const acTempsKey = JSON.stringify(temperaturesOf(ac.units, sensors))
  // Le signal WiFi des clims, de la prise et du Player (vue Matrix : trois barres au-dessus de chacun).
  const box = useBoxState(apiKey)
  const { data: fridge = null } = usePoll(fridgePoll, apiKey, FRIDGE_POLL_MS)
  const signalsKey = JSON.stringify(signalsOf(ac.units, plug, box))
  // Ce que la box relie répond-il ? (les traits de la box en vue Matrix : vert joignable, rouge sinon.)
  const reachKey = JSON.stringify(reachOf(ac.units, plug, box, fridge))
  // Un clic sur la clim de la scène l'allume ou l'éteint (rien si son état n'est pas connu).
  const toggleAc = (id: string) => {
    const power = acPowers[id] ?? null
    if (power !== null) ac.change(id, { on: !power })
  }
  // La clarté du ciel du moment (météo de la maison, relue toutes les 15 min).
  const weather = useWeather(HOUSE_LATITUDE, HOUSE_LONGITUDE)
  const sky = skyOf(weather, hour)
  const sceneLamps = sceneLampsOf(lamps)
  const lampsKey = JSON.stringify(sceneLamps)
  // Les volets roulants : la part fermée de chacun d'après le dernier ordre de la maison.
  const shutters = useShutters(apiKey)
  // Un clic sur une fenêtre de la scène envoie l'ordre contraire du dernier à son vrai volet : descendu, il monte ; sinon il descend.
  const animateUntil = useRef(0)
  const toggleShutter = (key: string) => {
    const shutter = shutterOf(shutters.state?.shutters, key)
    if (!shutter) return
    // Seul un volet cliqué ici bouge à l'écran : pendant un moment, le changement d'état qui suit est animé.
    animateUntil.current = performance.now() + SHUTTER_ANIMATE_MS
    shutters.send(shutter.id, shutter.lastCommand === 'down' ? 'up' : 'down')
  }
  // Ce qu'un clic sur la scène déclenche : la scène est construite une fois, elle lit toujours les actions du moment par cette référence (un clic sur une caméra ouvre la vraie, rien sans `onOpenCamera`).
  const actions = useRef<Actions>({ lamp: toggle, ac: toggleAc, camera: onOpenCamera, plug: togglePlug, shutter: toggleShutter })
  useEffect(() => {
    actions.current = { lamp: toggle, ac: toggleAc, camera: onOpenCamera, plug: togglePlug, shutter: toggleShutter }
  })
  const closedKey = JSON.stringify(closedStatesOf(shutters.state?.shutters))
  // Le mode édition des câbles : tous partent du même coin et avancent d'un pas à chaque flèche ; « Fini » garde le câble (l'API les range avec la maison).
  const cableStore = useCables(apiKey)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Cable | null>(null)
  // Un câble repris (`onEditCable`) garde son identifiant : « Fini » le remet à sa place ; réduit à son départ, il disparaît.
  const finishCable = (current: Cable | null) => {
    if (current) {
      const kept = current.points.length >= 2
      const known = cableStore.cables.some((cable) => cable.id === current.id)
      if (known) cableStore.save(cableStore.cables.flatMap((cable) => (cable.id !== current.id ? [cable] : kept ? [current] : [])))
      else if (kept) cableStore.save([...cableStore.cables, current])
    }
    setDraft(null)
  }
  // « Supprimer » : le câble en cours disparaît, et s'il était déjà gardé, il est retiré des câbles de la maison.
  const deleteCable = () => {
    if (draft && cableStore.cables.some((cable) => cable.id === draft.id)) cableStore.save(cableStore.cables.filter((cable) => cable.id !== draft.id))
    setDraft(null)
  }
  const toggleEditing = () => {
    if (editing) finishCable(draft)
    setEditing(!editing)
  }
  // Le câble en cours de dessin (ou repris) remplace sa version gardée à l'écran.
  const cablesKey = JSON.stringify(draft ? [...cableStore.cables.filter((cable) => cable.id !== draft.id), draft] : cableStore.cables)

  // Crée la scène à l'ouverture et la détruit ensuite (le moteur, `engine.ts`).
  useEffect(() => {
    const host = hostRef.current
    if (!host || !supported) return
    const engine = createEngine(host, quality, {
      actions,
      onHour: setHour,
    })
    sceneRef.current = engine.handle
    return () => {
      engine.dispose()
      sceneRef.current = null
    }
  }, [supported, quality])

  const cameraStates = useCameraStates(apiKey)
  // Le projecteur des caméras qui en ont un (commandé dans l'onglet Lumière) : montré sur leur modèle.
  useSpotlightBinding(sceneRef, useSpotlights(apiKey), supported)
  const portsKey = usePortStates(apiKey)
  const pageTheme = usePageTheme()
  // Un warning au-dessus de chaque caméra qui a vu du mouvement (orange, ou violet pour des yeux), tant que son dernier clip n'est pas lu ; aucun pour une caméra
  // dont le mode pluie ou vent s'applique en ce moment (`useMotionKinds`).
  const motionKinds = useMotionKinds(apiKey)
  useSceneBindings(sceneRef, { lampsKey, closedKey, acKey, acTempsKey, signalsKey, reachKey, cablesKey, cablesEditing: editing, sunAt, portsKey, plugOn, matrixOn, light, sky, animateUntil, supported }, cameraStates, pageTheme, motionKinds)

  const lit = sceneLamps.filter((lamp) => lamp.on && lamp.reachable).length
  return (
    <House3DUI
      supported={supported}
      light={light}
      onLight={chooseLight}
      matrixOn={matrixOn}
      onMatrix={toggleMatrix}
      projectsOn={projectsOn}
      onProjects={toggleProjects}
      links={links}
      onLinks={chooseLinks}
      fieldsOn={fieldsOn}
      onFields={toggleFields}
      legendOn={legendOn}
      onLegend={toggleLegend}
      onTop={() => sceneRef.current?.topView()}
      onReset={() => sceneRef.current?.resetView()}
      lit={lit}
      lamps={sceneLamps.length}
      canEdit={!mobile}
      editing={editing}
      drawing={draft !== null}
      cableIds={cableStore.cables.map((cable) => cable.id)}
      onEditCable={(id) =>
        cableStore.cables
          .filter((cable) => cable.id === id)
          .forEach((cable) => {
            setDraft(cable)
            sceneRef.current?.focus(cable.points[cable.points.length - 1])
          })
      }
      onEdit={toggleEditing}
      onAddCable={() => setDraft({ id: `c${Date.now().toString(36)}`, points: [CABLE_START] })}
      onMoveCable={(direction) => setDraft((current) => current && { ...current, points: extendCable(current.points, direction) })}
      onUndoCable={() => setDraft((current) => current && { ...current, points: shortenCable(current.points) })}
      onFocusCable={() => draft && sceneRef.current?.focus(draft.points[draft.points.length - 1])}
      onDeleteCable={deleteCable}
      onFinishCable={() => finishCable(draft)}
      hostRef={hostRef}
    />
  )
}

export default House3D
