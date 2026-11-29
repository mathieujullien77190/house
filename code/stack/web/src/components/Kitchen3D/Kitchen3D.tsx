import { useCameraStates, usePageTheme, useSceneBindings } from './bindings'
import { createEngine } from './engine'
import Kitchen3DUI from './UI'
import type { Actions } from './engine'
import { parseView } from './view'
import { useEffect, useRef, useState } from 'react'
import { LAMP_PLACES } from '@/components/Lights/constants'
import { supportsWebGL } from '@/lib/three'
import { setPlug } from '@/lib/api'
import { useAcUnits } from '@/lib/useAcUnits'
import { usePlug } from '@/lib/usePlug'
import { useSensors } from '@/lib/useSensors'
import { useMobile } from '@/lib/useMobile'
import { useLampPlan } from '@/lib/useLampPlan'
import { useShutters } from '@/lib/useShutters'
import { useWeather } from '@/lib/useWeather'
import { HOUSE_LATITUDE, HOUSE_LONGITUDE } from '@/components/Weather/constants'
import { SHUTTER_ANIMATE_MS, QUALITY } from './constants'
import { loadLight, saveLight } from './light'
import { acPowersOf, closedStatesOf, sceneLampsOf, shutterOf, temperaturesOf } from './sceneState'
import { skyOf } from './shutters'
import type { Kitchen3DProps, LightMode, SceneHandle } from './types'

/**
 * La maison et le jardin en 3D (la vue de Home), éclairés par les vraies lampes Hue : chaque lampe
 * placée sur le plan de la maison dans ces pièces allume la scène avec son intensité et sa couleur du moment (relues toutes les 5 s).
 */
const Kitchen3D = ({ apiKey, onOpenCamera }: Kitchen3DProps) => {
  const hostRef = useRef<HTMLDivElement>(null)
  // Les paramètres de la vue (position, cible, cap…), écrits directement dans ce bloc à chaque mouvement de la caméra, sans repasser par React.
  const readoutRef = useRef<HTMLPreElement>(null)
  const [copied, setCopied] = useState(false)
  // Le texte d'une vue à rejoindre (collé depuis « Copier la vue ») et si on a pu le lire.
  const [goText, setGoText] = useState('')
  const [goBad, setGoBad] = useState(false)
  const sceneRef = useRef<SceneHandle | null>(null)
  const [supported] = useState(supportsWebGL)
  // La qualité du rendu est choisie une fois, à l'ouverture, selon l'appareil : un téléphone qu'on tourne (ou une fenêtre qu'on
  // rétrécit) garde celle du départ, la scène n'est pas reconstruite.
  const mobile = useMobile()
  const [quality] = useState(() => (mobile ? QUALITY.phone : QUALITY.desktop))
  // La lumière : plein jour forcé, ou le jour qu'il fait vraiment ; choisie au-dessus de la vue, gardée sur l'appareil.
  const [light, setLight] = useState(loadLight)
  // La vue « Matrix » : éteinte à chaque ouverture (rien n'est gardé).
  // Sur téléphone, la scène ne se montre qu'en vue Matrix (pas de bouton pour en sortir).
  const [matrixOn, setMatrixOn] = useState(mobile)
  // La légende des plantes (vue normale seulement) : éteinte à chaque ouverture, et quand on passe en vue Matrix.
  const [legendOn, setLegendOn] = useState(false)
  const toggleLegend = () => {
    sceneRef.current?.legend(!legendOn)
    setLegendOn(!legendOn)
  }
  const toggleMatrix = () => {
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
  const { lamps, toggle } = useLampPlan(apiKey, LAMP_PLACES, true)
  // La clim du salon (au-dessus du bureau) : en marche, à l'arrêt, ou inconnue (pas encore lue, injoignable).
  const ac = useAcUnits(apiKey)
  const acPowers = acPowersOf(ac.units)
  const acKey = JSON.stringify(acPowers)
  // La prise connectée (le chauffage de la cage) : son état, relu toutes les 5 s ; un clic sur le radiateur de la scène l'allume ou l'éteint.
  const plug = usePlug(apiKey, true)
  const plugOn = plug ? plug.on : null
  const togglePlug = () => {
    if (plugOn !== null) void setPlug(apiKey, !plugOn).catch(() => undefined)
  }
  // La température de chaque pièce (clims et détecteurs Hue).
  const sensors = useSensors(apiKey, true)
  const acTempsKey = JSON.stringify(temperaturesOf(ac.units, sensors))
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

  // Crée la scène à l'ouverture et la détruit ensuite (le moteur, `engine.ts`).
  useEffect(() => {
    const host = hostRef.current
    if (!host || !supported) return
    const engine = createEngine(host, quality, {
      actions,
      onHour: setHour,
      // Le bloc du texte est toujours là quand la scène existe (il est dessiné avec la vue).
      onView: (text) => {
        ;(readoutRef.current as HTMLPreElement).textContent = text
      },
    })
    sceneRef.current = engine.handle
    return () => {
      engine.dispose()
      sceneRef.current = null
    }
  }, [supported, quality])

  const cameraStates = useCameraStates(apiKey)
  const pageTheme = usePageTheme()
  useSceneBindings(sceneRef, { lampsKey, closedKey, acKey, acTempsKey, plugOn, matrixOn, light, sky, animateUntil, supported }, cameraStates, pageTheme)

  const lit = sceneLamps.filter((lamp) => lamp.on && lamp.reachable).length
  // Copie le texte des paramètres de la vue (celui que le moteur écrit sous la scène).
  const copyView = () => {
    const text = `${(readoutRef.current as HTMLPreElement).textContent}`
    navigator.clipboard
      .writeText(text)
      .then(() => setCopied(true))
      .catch(() => undefined)
    setTimeout(() => setCopied(false), 1500)
  }
  // Rejoint la vue décrite par le texte collé (position et cible, champ facultatif), ou le dit s'il n'est pas lisible.
  const goToView = () => {
    const view = parseView(goText)
    setGoBad(view === null)
    if (view) sceneRef.current?.setView(view.position, view.target, view.fov)
  }
  return (
    <Kitchen3DUI
      supported={supported}
      phone={quality.matrixOnly}
      light={light}
      onLight={chooseLight}
      matrixOn={matrixOn}
      onMatrix={toggleMatrix}
      legendOn={legendOn}
      onLegend={toggleLegend}
      onTop={() => sceneRef.current?.topView()}
      onReset={() => sceneRef.current?.resetView()}
      lit={lit}
      lamps={sceneLamps.length}
      hostRef={hostRef}
      readoutRef={readoutRef}
      copied={copied}
      onCopy={copyView}
      goText={goText}
      goBad={goBad}
      onGoText={(text) => {
        setGoText(text)
        setGoBad(false)
      }}
      onGo={goToView}
    />
  )
}

export default Kitchen3D
