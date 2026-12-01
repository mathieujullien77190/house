import { useCallback, useEffect, useState } from 'react'
import { Button, CameraCard as CameraCardUI, SnapshotImage as ImageBox, Tabs, ValueChips, ZoneEditor } from '@house/ui'
import ClipPlayer from '@/components/ClipPlayer'
import CameraIndicators from '@/components/CameraIndicators'
import RecordButton from '@/components/RecordButton'
import RotatedMedia from '@/components/RotatedMedia'
import { setCameraPower, setClipSaved } from '@/lib/api'
import { rememberClipDuration } from '@/lib/clipDurations'
import { describeEvent } from '@/lib/format'
import { liveSrc, useLiveSources } from '@/lib/live'
import { SiClaude } from 'react-icons/si'
import { CLAUDE_ICON_CLASS } from '@/components/App/constants'
import { usePageVisible } from '@/lib/usePageVisible'
import { useBigView } from '@/lib/useBigView'
import CameraMarkers from '@/components/CameraMarkers'
import LiveAudio from '@/components/LiveAudio'
import CleanToggle from '@/components/CleanToggle'
import MarkersToggle from '@/components/MarkersToggle'
import { useMarkers } from '@/lib/useMarkers'
import { useMarkersVisible } from '@/lib/useMarkersVisible'
import { useOffCameras } from '@/lib/useOffCameras'
import { useMobile } from '@/lib/useMobile'
import { formatClock, useClock } from '@/lib/useClock'
import { usePinchZoom } from '@/lib/usePinchZoom'
import { useOpticalZoom } from '@/lib/useOpticalZoom'
import { useLampControl } from '@/lib/useLamp'
import { usePlugControl } from '@/lib/usePlug'
import { useSensors } from '@/lib/useSensors'
import { useRecording } from '@/lib/useRecording'
import { useZone } from '@/lib/useZone'
import { usePower } from '@/lib/usePower'
import ShareButton from '@/components/ShareButton'
import SnapshotImage from '@/components/SnapshotImage'
import Timeline from '@/components/Timeline'
import type { EventRow } from '@/types'
import {
  CAMERA_OFF_TEXT,
  CAMERA_STARTING_TEXT,
  CAMERA_TITLE_PREFIX,
  HD_PRELOAD_CLASS,
  HIDDEN_PLAYER_CLASS,
  LIVE_OFF_OPTION,
  POWER_ERROR_TEXT,
  LIVE_QUALITY_LABEL,
  OPTICAL_ZOOM_LABEL,
  OPTICAL_ZOOM_OPTIONS,
  LIVE_QUALITY_OPTIONS_SHORT,
  CLIP_WAIT_SECONDS,
  NEVER_CLIP_TEXT,
  NO_CLIP_TEXT,
  NO_IMAGE_TEXT,
  ONGOING_CLIP_TEXT,
  SAVE_LABEL,
  SAVE_OPTIONS,
  CAMERA_LAMP,
  CAMERA_WITH_PLUG,
  CAMERA_SENSOR,
  MEDIA_HOST_CLASS,
  CONTROLS_OVERLAY_CLASS,
  TOP_LEFT_CLASS,
  RECORD_FAILED_TEXT,
  RECORD_NOTE_CLASS,
  RECORD_STOPPED_DETAIL,
  RECORD_STOPPED_TEXT,
  AI_BUTTON_TITLE,
  NEXT_ICON_CLASS,
  NEXT_ICON_PATH,
  NEXT_TITLE,
  CLIP_FILTER_KEY,
  CLIP_FILTER_LABEL,
  CLIP_FILTER_OPTIONS,
  NO_CLAUDE_SCAN,
  CONTROLS_CLASS,
  QUALITY_ROW_CLASS,
  ZONE_BUTTON_LABEL,
  ZONE_FAILED_CLASS,
  ZONE_FAILED_TEXT,
  ZONE_RESET_LABEL,
  ZOOM_LEVEL_CLASS,
  ZOOM_LEVEL_HIDDEN_CLASS,
} from './constants'
import { clipLead, fadeFor, clipPathOf, orientationShown, temperatureItems, zoomLabel } from './helpers'
import type { CameraCardProps, LiveChoice, LiveQuality } from './types'

/**
 * Une caméra : en haut le direct (flux MJPEG relayé par l'API depuis go2rtc), remplacée par l'image gardée
 * à l'instant choisi sur la frise ou par le clip de l'événement choisi ; puis la frise.
 * La carte elle-même (@house/ui) ne sait rien de tout ça : elle reçoit le média et la frise déjà rendus.
 */
const CameraCard = ({
  apiKey,
  camera,
  events,
  onBack,
  onAskAi,
  next,
  initialEventId,
  initialCursor,
  initialSound,
  onRead,
  others = [],
  onOpenCamera,
}: CameraCardProps) => {
  // Sur téléphone (sous 1024 px) : un écran fixe, la vidéo sur la moitié du haut, la frise sur le reste.
  const mobile = useMobile()
  const [cursor, setCursor] = useState<number | null>(initialCursor ?? null)
  // L'événement cliqué ; sa version à jour (clip copié, fin du mouvement) vient de la liste relue chaque seconde.
  const [picked, setSelected] = useState<EventRow | null>(() => events.find((event) => event.id === initialEventId && event.clip) ?? null)
  const selected = picked ? (events.find((event) => event.id === picked.id) ?? picked) : null
  const [playhead, setPlayhead] = useState<number | null>(() => (picked ? (picked.clip_started_at ?? picked.started_at) : null))
  // La durée réelle de la vidéo, une fois connue.
  // Compte les clics sur un événement : chaque clic relance le clip depuis son début.
  const [plays, setPlays] = useState(0)
  const [videoDuration, setVideoDuration] = useState<number | null>(null)
  // La version du clip à lire (la légère par défaut : tous les appareils la lisent) et d'où la reprendre quand on en change.
  const [resumeAt, setResumeAt] = useState(0)
  // La résolution réelle du direct, lue dans l'image du navigateur à la première image reçue.
  // Le direct en 4K par défaut (le 4K est recodé en MJPEG par le mini PC : lourd) ; « Léger » reste au choix.
  const [liveQuality, setLiveQuality] = useState<LiveQuality>('hd')
  // Le 4K est lourd à démarrer : on montre d'abord le flux léger, le 4K se charge caché derrière et le remplace dès que sa première image est là (au lieu d'un « chargement »).
  const [hdReady, setHdReady] = useState(false)
  // Le clip dont la vidéo est téléchargée : tant que ce n'est pas celui de l'événement choisi, on garde l'image.
  const [readyClip, setReadyClip] = useState<string | null>(null)
  // Le clip que l'appareil n'arrive pas à lire : son message (et « Fermer ») doivent se voir, pas rester dans le lecteur caché.
  const [failedClip, setFailedClip] = useState('')
  // L'alimentation lue sur le switch : coupée, le direct laisse place à une image noire.
  const { power, setPower } = usePower(apiKey, camera.name)
  // « Afficher en grand » : le média en plein écran, en paysage.
  // Caméra posée de côté : tout son média (direct, image, clip, zone) est tourné d'un quart de tour horaire, donc en portrait ; la vue en grand reste en portrait.
  // L'orientation de ce qu'on regarde : celle de l'événement (un clip pris avant que la caméra soit tournée reste en paysage), celle de l'événement le plus récent avant l'instant d'une image gardée, sinon celle de la caméra.
  const look = orientationShown(camera, selected, cursor, events)
  const turned = look === 'portrait'
  // Une caméra déjà en portrait (tournée dans ses réglages) : cadre en portrait, image non tournée.
  const straight = look === 'upright'
  const bigView = useBigView(turned || straight)
  // Le zoom au doigt de la vue en grand (pincer, déplacer, double toucher).
  // Zoom au doigt : en vue en grand, et sur la vidéo de l'écran du téléphone (où elle n'est pas tournée) ; un autre média (direct, image, autre clip) ou l'entrée et la sortie de la vue en grand le remettent à zéro.
  // Le zoom optique (caméra à objectif motorisé) : seulement en vue en grand et sur le direct d'une caméra allumée. Molette et pincement le montent avant le zoom numérique et le baissent après lui.
  // Une caméra sans objectif motorisé (l'API répond 404) n'a pas d'étage optique : rien ne change pour elle.
  // Lu aussi hors de la vue en grand : les boutons ×1 à ×5 sont posés sur le direct.
  const optical = useOpticalZoom(apiKey, camera.name, picked === null && cursor === null && (power === null || (power.on && power.streaming)))
  const pinchZoom = usePinchZoom(
    bigView.big || mobile,
    bigView.big && !turned,
    `${selected?.id ?? (cursor !== null ? 'image' : 'live')}${bigView.big ? ':big' : ''}`,
    !mobile && bigView.big,
  )
  // L'heure défile en vue en grand et tant qu'on est au direct (le bloc heure de la frise) ; sur une image ou un clip c'est celle du curseur, fixe.
  const now = useClock(bigView.big || cursor === null)
  // L'heure montrée : pendant un clip, celle de la lecture (le début du clip, puis `playhead` qui suit la vidéo) ; sur une image, celle du curseur ; au direct, maintenant.
  const shownTime = selected ? (playhead ?? selected.clip_started_at ?? selected.started_at) : (cursor ?? now)
  // La température du détecteur de la caméra (« motion exterieur » pour voliere-exterieur, « motion interieur » pour voliere-interieur), sur la vidéo.
  const sensorId = CAMERA_SENSOR[camera.name]
  const showTemperatures = sensorId !== undefined
  const sensors = useSensors(apiKey, showTemperatures)
  // La température ne se montre qu'en direct : pas pendant un clip ni sur l'image d'un instant passé (elle serait celle d'aujourd'hui).
  const isLive = picked === null && cursor === null
  // Les icône de caméra des autres caméras : montrés ou cachés (le bouton à côté de l'icône du son), sur grand écran comme sur téléphone (où un repère hors de l'image se colle au bord).
  const markersVisible = useMarkersVisible()
  // Les repères se voient en direct, sur une image d'un instant passé et pendant un clip : un clic ouvre l'autre caméra, **sur son image** à la même seconde (celle de l'image, ou l'endroit où en est le clip).
  // Sur téléphone, pas de repères (icônes des autres caméras) : le bouton « Suivante » les remplace.
  const markersAvailable = !mobile && onOpenCamera !== undefined && others.length > 0
  const temperatures = showTemperatures && isLive ? temperatureItems(sensors, [sensorId]) : []
  // Le rond de la lampe de la caméra (« Perruche » pour voliere-interieur), à côté de la température et seulement en direct comme elle.
  const lampId = CAMERA_LAMP[camera.name]
  const { lamp, toggle: toggleLamp } = useLampControl(apiKey, lampId, lampId !== undefined && isLive)
  // Le carré de la prise connectée, à côté du rond de la lampe (vert allumée, rouge éteinte), en direct aussi.
  const { plug, toggle: togglePlug } = usePlugControl(apiKey, CAMERA_WITH_PLUG.includes(camera.name) && isLive)
  const indicators =
    isLive && (temperatures.length > 0 || lamp !== null || plug !== null || (camera.rain ?? 'off') !== 'off' || camera.eyes || camera.motion) ? (
      <CameraIndicators
        temperatures={temperatures.map((item) => item.value)}
        lamp={lamp}
        plug={plug}
        onLamp={toggleLamp}
        onPlug={togglePlug}
        rain={camera.rain}
        eyes={camera.eyes}
        motion={camera.motion}
      />
    ) : undefined
  const off = power !== null && !power.on
  // Courant mis mais flux pas encore reçu : la caméra démarre (environ une minute), le direct reviendra tout seul.
  const starting = power !== null && power.on && !power.streaming
  const placeholder = off ? CAMERA_OFF_TEXT : starting ? CAMERA_STARTING_TEXT : ''

  // La zone de surveillance du mouvement : un polygone (par défaut toute l'image) qu'on réduit en glissant ses sommets sur le direct ; House API le garde.
  // Tout ce qui est posé sur la vidéo (repères, indicateurs, heure, barre d'avancement, contours) est-il montré ? Le bouton en haut à gauche le cache ou le remontre.
  const [shown, setShown] = useState(true)
  // Le filtre de la frise (à côté de l'heure) : seulement les clips repérés par Claude ; le choix est gardé sur l'appareil, pour toutes les caméras.
  const [claudeOnly, setClaudeOnly] = useState(() => {
    try {
      return localStorage.getItem(CLIP_FILTER_KEY) === 'claude'
    } catch {
      return false
    }
  })
  // Le scan de Claude ne regarde pas les caméras des perruches : pas de filtre pour elles.
  const scanned = !NO_CLAUDE_SCAN.includes(camera.name)
  const changeClaudeOnly = (next: boolean) => {
    setClaudeOnly(next)
    try {
      localStorage.setItem(CLIP_FILTER_KEY, next ? 'claude' : 'all')
    } catch {
      // stockage refusé : le choix reste le temps de la page
    }
  }
  const [editingZone, setEditingZone] = useState(false)
  const zone = useZone(apiKey, camera.name)
  const zoneEditing = editingZone && isLive && !placeholder && !mobile
  // Les icône de caméra des autres caméras sur l'image du direct (grand écran et téléphone) : on les déplace, un clic ouvre la caméra.
  const markers = useMarkers(apiKey, camera.name, others)
  // Les caméras éteintes (PoE coupé) : leur repère sur la vidéo est grisé et ne fait rien.
  const offCameras = useOffCameras(apiKey, markersAvailable)
  const showMarkers = markersAvailable && !placeholder && markersVisible.visible && !zoneEditing && shown
  // Plus de défilement des images : un clic sur la frise montre l'image de cet instant, qui reste (vitesse 0).
  // Le son du direct est-il ouvert ? (gardé d'une caméra à l'autre, comme la vitesse.)
  const [soundOn, setSoundOn] = useState(initialSound ?? false)
  // Le clip enregistré à la main : le bouton « Enregistrer un clip » (en direct, caméra allumée, pas sur téléphone : ni lui ni la zone de surveillance n'y sont proposés).
  const recorder = useRecording(apiKey, camera.name, isLive && !placeholder)
  // Caméra tournée : les commandes natives de la vidéo tourneraient avec elle ; le lecteur les pose ici, sous la vidéo, droites (hors vue en grand, où il n'y a pas de place).
  const [controlsHost, setControlsHost] = useState<HTMLDivElement | null>(null)
  const uprightControls = turned

  // Un clip ouvert est un clip lu.
  const selectedId = selected?.id
  useEffect(() => {
    if (selectedId && onRead) onRead(selectedId)
  }, [selectedId, onRead])

  const lead = selected ? clipLead(selected, videoDuration) : 0
  // Ce que la vidéo couvre sur la frise : elle commence `lead` avant l'événement et dure `videoDuration`.
  const clipRange =
    selected?.clip && videoDuration !== null
      ? {
          start: selected.started_at - lead,
          end: selected.started_at - lead + videoDuration,
        }
      : null
  // Sur PC les clips se lisent en H.265 (l'original) ; le téléphone ne lit pas le 4K : la copie légère H.264, sans choix.
  const clipPath = selected ? clipPathOf(selected, mobile ? 'h264' : 'original') : null
  const onReady = useCallback(() => setReadyClip(clipPath), [clipPath])
  const selectedForDuration = selected?.id
  const onDuration = useCallback(
    (seconds: number) => {
      setVideoDuration(seconds)
      // Le lecteur n'existe que pour un événement choisi : l'identifiant est toujours là (garde pour TypeScript).
      /* v8 ignore next */
      if (selectedForDuration) rememberClipDuration(selectedForDuration, seconds)
    },
    [selectedForDuration],
  )
  // Le direct : un flux MJPEG que l'API relaie depuis go2rtc ; une seule requête, les images arrivent toutes seules.
  // Page cachée (onglet en arrière-plan, téléphone verrouillé) : les flux sont libérés (`ImageBox` sans adresse coupe la requête), ils reviennent au retour.
  const pageVisible = usePageVisible()
  // La démo : une nouvelle vue 3D de la caméra redessine le direct.
  useLiveSources()
  const live = pageVisible ? liveSrc(camera.name, liveQuality === 'hd', mobile) : ''

  // Changer de direct : la résolution lue à la première image n'est plus valable.
  const changeLiveQuality = (next: LiveQuality) => {
    if (next === liveQuality) return
    setHdReady(false)
    setLiveQuality(next)
  }

  // Allumer ou éteindre la caméra au niveau du PoE (API /poe) ; le switch qui ne répond pas est signalé.
  const [powerBusy, setPowerBusy] = useState(false)
  const [powerError, setPowerError] = useState(false)
  const powerTo = async (on: boolean) => {
    setPowerBusy(true)
    setPowerError(false)
    try {
      setPower(await setCameraPower(apiKey, camera.name, on))
    } catch {
      setPowerError(true)
    } finally {
      setPowerBusy(false)
    }
  }
  // Le sélecteur L / 4K / Off : « Off » coupe le PoE de la caméra ; L ou 4K la rallume si elle est éteinte, puis règlent la qualité du direct.
  const changeLiveChoice = (next: LiveChoice) => {
    if (powerBusy) return
    if (next === 'off') {
      if (power?.on) void powerTo(false)
      return
    }
    if (power && !power.on) void powerTo(true)
    changeLiveQuality(next)
  }

  // Le clip sauvegardé : l'état de la liste d'événements, ou celui qu'on vient de choisir (la liste se relit plus tard). Un échec remet l'état d'avant.
  const [savedChoice, setSavedChoice] = useState<Record<string, boolean>>({})
  const isSaved = selected ? (savedChoice[selected.id] ?? selected.saved) : false
  const changeSaved = (next: string) => {
    if (!selected || (next === 'yes') === isSaved) return
    const id = selected.id
    const before = isSaved
    setSavedChoice((current) => ({ ...current, [id]: next === 'yes' }))
    setClipSaved(apiKey, id, next === 'yes').catch(() => setSavedChoice((current) => ({ ...current, [id]: before })))
  }

  // L'interrupteur « Sauvegardé » n'existe que sur grand écran : sur téléphone on ne sauvegarde pas un clip .
  const saveToggle = <Tabs label={SAVE_LABEL} options={[...SAVE_OPTIONS]} value={isSaved ? 'yes' : 'no'} onChange={changeSaved} compact />

  // Le niveau du zoom optique (« Zoom ×3,2 »), en bas à gauche de la vue en grand : montré pendant le geste, effacé en fondu un moment après.
  const zoomLevel =
    optical.stage && optical.level !== null ? (
      <div className={optical.changing ? ZOOM_LEVEL_CLASS : ZOOM_LEVEL_HIDDEN_CLASS} aria-hidden={!optical.changing}>
        <ValueChips values={[zoomLabel(optical.level)]} />
      </div>
    ) : null

  const back = () => {
    setFailedClip('')
    setCursor(null)
    setSelected(null)
    setPlayhead(null)
  }

  // Ce qui est montré en haut, dans l'ordre de priorité : le clip, l'événement en cours, l'image d'un instant, la dernière image.
  const ongoing = selected !== null && selected.ended_at === null
  const clipReady = clipPath !== null && clipPath === readyClip
  const clipFailed = clipPath !== null && clipPath === failedClip
  // Un événement choisi dont la vidéo n'est pas encore là (en cours, ou fini mais pas encore copié) : un cadre noir et ce qu'on attend.
  const neverClip = selected !== null && selected.ended_at !== null && now - selected.ended_at > CLIP_WAIT_SECONDS
  const pendingText = selected && !selected.clip ? (ongoing ? ONGOING_CLIP_TEXT : neverClip ? NEVER_CLIP_TEXT : NO_CLIP_TEXT) : ''
  // Le direct. En 4K : le flux 4K, chargé caché (`HD_PRELOAD_CLASS`) tant que sa première image n'est pas arrivée, avec le flux léger par-dessus ; en léger : le flux léger seul.
  const lightImage = () => (
    <ImageBox src={placeholder || !pageVisible ? '' : liveSrc(camera.name, false, mobile)} message={placeholder || NO_IMAGE_TEXT} upright={turned} />
  )
  const liveImage =
    liveQuality === 'hd' && !placeholder ? (
      <div className="relative">
        <div className={hdReady ? undefined : HD_PRELOAD_CLASS}>
          <ImageBox src={live} message={NO_IMAGE_TEXT} upright={turned} onSize={() => setHdReady(true)} />
        </div>
        {hdReady ? null : lightImage()}
      </div>
    ) : (
      lightImage()
    )
  const still = pendingText ? (
    <ImageBox src="" message={pendingText} upright={turned} />
  ) : cursor !== null ? (
    <SnapshotImage apiKey={apiKey} camera={camera.name} at={cursor} upright={turned} fade={fadeFor(0)} />
  ) : (
    liveImage
  )
  // Le lecteur se monte dès le choix (il télécharge le clip) mais reste caché : l'image reste en place jusqu'à ce que la vidéo soit là.
  const media = (
    <RotatedMedia
      turned={turned}
      straight={straight}
      overlay={uprightControls && clipPath ? <div ref={setControlsHost} className={CONTROLS_OVERLAY_CLASS} /> : undefined}
    >
      <div className={MEDIA_HOST_CLASS}>
        {selected && clipPath ? (
          <div className={clipReady || clipFailed ? undefined : HIDDEN_PLAYER_CLASS}>
            <ClipPlayer
              key={clipPath}
              apiKey={apiKey}
              path={clipPath}
              audioSrc={selected.clip_audio ?? undefined}
              shapesSrc={selected.clip_shapes ?? undefined}
              startAt={resumeAt}
              restart={plays}
              onClose={back}
              controlsHost={uprightControls ? controlsHost : null}
              barInset
              clean={!shown}
              onReady={onReady}
              onFailure={() => setFailedClip(clipPath)}
              onTime={(seconds) => setPlayhead(selected.started_at - lead + seconds)}
              onDuration={onDuration}
            />
          </div>
        ) : null}
        {clipReady || clipFailed ? null : still}
        {zoneEditing ? <ZoneEditor points={zone.points} onChange={zone.change} onCommit={zone.commit} quarterTurn={turned} /> : null}
      </div>
    </RotatedMedia>
  )

  // Le choix « L / 4K » du direct (pas pendant un clip ni sur une image d'un instant passé) : un petit carré de 32 px posé sur la vidéo, sur téléphone comme sur grand écran.
  const liveQualityTabs =
    selected || cursor !== null ? null : (
      <Tabs
        label={LIVE_QUALITY_LABEL}
        options={power ? [...LIVE_QUALITY_OPTIONS_SHORT, LIVE_OFF_OPTION] : [...LIVE_QUALITY_OPTIONS_SHORT]}
        value={power && !power.on ? 'off' : liveQuality}
        onChange={changeLiveChoice}
        block
        tiny
      />
    )

  // Le bouton « IA », à côté de « L / 4K / Off » (seul sur une image passée ou un clip), même allure : un onglet qui n'est jamais allumé.
  // Sur grand écran, le bouton rond de Claude flotte déjà en bas à droite : pas de bouton sur la caméra.
  const aiTab = mobile && onAskAi ? (
    <span title={AI_BUTTON_TITLE}>
      <Tabs<'ai' | 'none'>
        label={AI_BUTTON_TITLE}
        options={[
          {
            id: 'ai',
            label: '',
            icon: <SiClaude className={CLAUDE_ICON_CLASS} aria-hidden />,
            title: AI_BUTTON_TITLE,
          },
        ]}
        value="none"
        onChange={onAskAi}
        block
        tiny
      />
    </span>
  ) : null
  // Sur téléphone : la caméra suivante, au même instant (image ou clip regardés) et à la même vitesse, comme un repère.
  const nextTab =
    mobile && next && onOpenCamera ? (
      <Tabs<'next' | 'none'>
        label={NEXT_TITLE}
        options={[
          {
            id: 'next',
            label: '',
            title: NEXT_TITLE,
            icon: (
              <svg viewBox="0 0 10 10" className={NEXT_ICON_CLASS} aria-hidden="true">
                <path d={NEXT_ICON_PATH} />
              </svg>
            ),
          },
        ]}
        value="none"
        onChange={() =>
          onOpenCamera(
            next,
            selected ? Math.round(playhead ?? selected.clip_started_at ?? selected.started_at) : (cursor ?? undefined),
            undefined,
            soundOn,
          )
        }
        block
        tiny
      />
    ) : null
  const qualityRow =
    liveQualityTabs || aiTab || nextTab ? (
      <div className={QUALITY_ROW_CLASS}>
        {liveQualityTabs}
        {aiTab}
        {nextTab}
      </div>
    ) : null

  // Les boutons du zoom optique (×1 à ×5), sur le direct d'une caméra à objectif motorisé seulement (l'API a répondu) : le niveau le plus proche est allumé.
  // Pendant le zoom et 20 s après le retour au grand angle, l'API met en pause la détection de mouvement de la caméra (`api/src/services/zoomPauseService.ts`).
  const opticalTabs =
    selected || cursor !== null || optical.level === null || placeholder ? null : (
      <Tabs
        label={OPTICAL_ZOOM_LABEL}
        options={OPTICAL_ZOOM_OPTIONS}
        value={String(Math.round(optical.level))}
        onChange={(next) => optical.goTo(Number(next))}
        block
        tiny
      />
    )

  return (
    <CameraCardUI
      screen={mobile}
      // L'œil (`CleanToggle`) cache tous les boutons, seul lui reste : retour, actions, « ⛶ », son, repères.
      onBack={shown ? onBack : undefined}
      backLabel={camera.name}
      name={`${CAMERA_TITLE_PREFIX}${camera.name}`}
      // « L / 4K » : posé sur la vidéo, en haut à droite, comme sur téléphone.
      videoActions={
        mobile || !shown ? undefined : qualityRow || opticalTabs ? (
          <>
            {qualityRow}
            {opticalTabs}
          </>
        ) : undefined
      }
      // L'enregistrement d'un clip : un petit rond posé en haut à gauche de la vidéo (à droite du bouton retour sur téléphone), gris au repos, rouge quand ça enregistre (en direct).
      topLeft={
        <div className={TOP_LEFT_CLASS}>
          <CleanToggle visible={shown} onToggle={() => setShown((on) => !on)} />
          {shown && isLive && !placeholder ? (
            <RecordButton recording={recorder.recording} busy={recorder.busy} seconds={recorder.seconds} onToggle={() => void recorder.toggle()} />
          ) : null}
        </div>
      }
      actions={
        shown ? (
          <>
            {selected?.clip && !mobile ? saveToggle : null}
            {/* Sur téléphone, le partage du clip regardé (la vidéo légère) : l'interrupteur « Sauvegardé » n'y est pas. */}
            {mobile && selected && clipPath ? (
              <ShareButton key={selected.id} path={clipPath} name={selected.id} title={describeEvent(selected)} />
            ) : null}
            {mobile ? qualityRow : null}
            {mobile ? opticalTabs : null}
            {isLive && !placeholder && !mobile ? (
              <Button variant={zoneEditing ? 'active' : 'default'} aria-pressed={zoneEditing} onClick={() => setEditingZone((on) => !on)}>
                {ZONE_BUTTON_LABEL}
              </Button>
            ) : null}
            {recorder.failed ? <span className={ZONE_FAILED_CLASS}>{RECORD_FAILED_TEXT}</span> : null}
            {recorder.stopped && !recorder.recording ? (
              <span className={RECORD_NOTE_CLASS}>
                {RECORD_STOPPED_TEXT}
                <br />
                {RECORD_STOPPED_DETAIL}
              </span>
            ) : null}
            {zoneEditing && zone.reduced ? <Button onClick={zone.reset}>{ZONE_RESET_LABEL}</Button> : null}
            {zoneEditing && zone.failed ? <span className={ZONE_FAILED_CLASS}>{ZONE_FAILED_TEXT}</span> : null}
            {powerError ? <span className={ZONE_FAILED_CLASS}>{POWER_ERROR_TEXT}</span> : null}
          </>
        ) : undefined
      }
      media={media}
      figureRef={bigView.ref}
      expanded={bigView.big}
      onExpand={shown ? bigView.open : undefined}
      onCollapse={bigView.close}
      // Pendant le dessin de la zone, les gestes du média (zoom, déplacement) laissent place aux sommets.
      portraitMedia={turned || straight}
      mediaGesture={zoneEditing ? undefined : pinchZoom}
      // Sur téléphone, seulement les valeurs, un bloc chacune (sans le nom du capteur) ; sur grand écran, une ligne par capteur.
      // Sur téléphone, en bas à gauche de la vidéo : le partage d'un clip déjà sauvegardé pendant un clip (pas d'interrupteur « Sauvegardé » sur téléphone), sinon la température.
      details={mobile && shown ? indicators : undefined}
      // En vue en grand, l'heure en bas à droite : celle du clip (sa lecture) ou de l'image regardés, sinon l'heure présente.
      clock={bigView.big && shown ? <ValueChips values={[formatClock(shownTime)]} /> : undefined}
      // Les repères (icône de caméra) des autres caméras, posés sur l'image du direct.
      layer={
        showMarkers ? (
          <CameraMarkers
            viewer={camera.name}
            markers={markers.markers}
            onMove={markers.move}
            onCommit={markers.commit}
            onRemove={markers.remove}
            onOpen={(name) =>
              onOpenCamera?.(
                name,
                selected ? Math.round(playhead ?? selected.clip_started_at ?? selected.started_at) : (cursor ?? undefined),
                undefined,
                soundOn,
              )
            }
            inactive={offCameras}
          />
        ) : undefined
      }
      // En bas à droite de la vidéo : le bouton des repères (montrer ou cacher les icônes de caméra) puis l'icône du son (au clic seulement : rien n'est demandé avant).
      sound={
        shown && ((isLive && !placeholder) || markersAvailable) ? (
          <div className="flex items-center gap-1">
            {markersAvailable ? <MarkersToggle visible={markersVisible.visible} onToggle={markersVisible.toggle} /> : null}
            {isLive && !placeholder ? <LiveAudio camera={camera.name} initialOn={soundOn} onChange={setSoundOn} /> : null}
          </div>
        ) : undefined
      }
      // Le niveau du zoom optique s'affiche pendant qu'il change puis s'efface en fondu, même quand les composants sont cachés (c'est la réponse au geste).
      overlay={
        (shown && !mobile && indicators) || zoomLevel ? (
          <div className="flex flex-col items-start gap-1">
            {shown && !mobile ? indicators : null}
            {zoomLevel}
          </div>
        ) : undefined
      }
      timeline={
        <Timeline
          initialCursor={initialCursor}
          fill={mobile}
          apiKey={apiKey}
          camera={camera.name}
          events={events}
          selectedEventId={selected?.id ?? ''}
          playhead={playhead}
          clipRange={clipRange}
          rate={0}
          claudeOnly={claudeOnly && scanned}
          controls={
            bigView.big ? undefined : (
              <div className={CONTROLS_CLASS}>
                {scanned ? (
                  <Tabs<'all' | 'claude'>
                    label={CLIP_FILTER_LABEL}
                    options={[...CLIP_FILTER_OPTIONS]}
                    value={claudeOnly ? 'claude' : 'all'}
                    onChange={(choice) => changeClaudeOnly(choice === 'claude')}
                    compact
                  />
                ) : null}
                <ValueChips values={[formatClock(shownTime)]} stretch={mobile} />
              </div>
            )
          }
          onCursor={(time) => {
            setCursor(time)
          }}
          onEvent={(event, at) => {
            // Le même clip rouvert garde sa durée (son lecteur ne la relit pas) ; un autre événement l'oublie.
            if (event?.id !== picked?.id) setVideoDuration(null)
            setSelected(event)
            setPlays((count) => count + 1)
            setResumeAt(0)
            setPlayhead(at)
          }}
        />
      }
    />
  )
}

export default CameraCard
