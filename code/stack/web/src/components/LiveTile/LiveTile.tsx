import { claudeKindOf } from '@/lib/claudeFlag'
import { CameraTile, StatusDot, SnapshotImage as ImageBox } from '@house/ui'
import RotatedMedia from '@/components/RotatedMedia'
import { CAMERA_LAMP, CAMERA_SENSOR, CAMERA_WITH_PLUG, LIGHT_ONLY_CAMERAS } from '@/components/CameraCard/constants'
import CameraIndicators from '@/components/CameraIndicators'
import { temperatureItems } from '@/components/CameraCard/helpers'
import { liveSrc } from '@/lib/live'
import { useMobile } from '@/lib/useMobile'
import { usePageVisible } from '@/lib/usePageVisible'
import { useSpotlight } from '@/lib/useSpotlight'
import { useLampControl } from '@/lib/useLamp'
import { usePlugControl } from '@/lib/usePlug'
import { useSensors } from '@/lib/useSensors'
import { usePower } from '@/lib/usePower'
import { formatTime } from '@/lib/format'
import { useClipDuration } from '@/lib/useClipDuration'
import {
  CAPTION_OFF,
  CAPTION_STARTING,
  EVENT_TEXT_CLASS,
  LAST_EVENT_PREFIX,
  NAME_PREFIX,
  NO_EVENT_TEXT,
  READ_CLASS,
  READ_TEXT,
  UNREAD_CLASS,
  UNREAD_TEXT,
  UNREAD_TONES,
  NO_IMAGE_TEXT,
  OFF_TEXT,
  STARTING_TEXT,
} from './constants'
import type { LiveTileProps } from './types'

/**
 * La vignette d'une caméra dans la mosaïque : son direct (le flux MJPEG que l'API relaie depuis go2rtc), ou un cadre
 * noir quand la caméra est éteinte ou démarre ; un clic ouvre son détail. L'alimentation est lue comme pour la carte.
 */
const LiveTile = ({ apiKey, camera, lastEvent, read, onOpenClip, onOpen }: LiveTileProps) => {
  const { power } = usePower(apiKey, camera.name)
  const mobile = useMobile()
  // Page cachée (onglet en arrière-plan, téléphone verrouillé) : le flux MJPEG est libéré (`ImageBox` sans adresse coupe la requête), il revient au retour.
  const visible = usePageVisible()
  // La température du détecteur de la caméra, posée sur la vignette.
  const sensorId = CAMERA_SENSOR[camera.name]
  const sensors = useSensors(apiKey, sensorId !== undefined)
  const temperatures = sensorId === undefined ? [] : temperatureItems(sensors, [sensorId])
  // Le rond de la lampe de la caméra (« Perruche » pour voliere-interieur), à côté de la température.
  const lampId = CAMERA_LAMP[camera.name]
  const { lamp, toggle: toggleLamp, setBrightness } = useLampControl(apiKey, lampId, lampId !== undefined)
  // Le clip, pas le mouvement : son début réel et sa durée (lue dans la vidéo).
  const clipSeconds = useClipDuration(lastEvent?.id ?? null, lastEvent?.clip_h264 ?? lastEvent?.clip ?? null)
  // Le carré de la prise connectée (vert allumée, rouge éteinte), à côté du rond de la lampe.
  const { plug, toggle: togglePlug } = usePlugControl(apiKey, CAMERA_WITH_PLUG.includes(camera.name))
  // Le rond du projecteur (pommier, potager).
  const { spotlight, toggle: toggleSpotlight } = useSpotlight(apiKey, camera.name, true)
  const turned = camera.orientation === 'portrait'
  const straight = camera.orientation === 'upright'
  const off = power !== null && !power.on
  const starting = power !== null && power.on && !power.streaming
  const placeholder = off ? OFF_TEXT : starting ? STARTING_TEXT : ''
  const caption = off ? CAPTION_OFF : starting ? CAPTION_STARTING : ''
  return (
    <CameraTile
      name={`${NAME_PREFIX}${camera.name}`}
      caption={caption}
      dot={<StatusDot state={off ? 'off' : 'on'} label={off ? OFF_TEXT : undefined} />}
      overlay={
        (temperatures.length > 0 || lamp !== null || spotlight !== null || plug !== null || (camera.rain ?? 'off') !== 'off' || camera.eyes || camera.motion) && !placeholder ? (
          <CameraIndicators temperatures={temperatures.map((item) => item.value)} lamp={lamp} plug={plug} spotlight={spotlight} onSpotlight={toggleSpotlight} onLamp={toggleLamp} onBrightness={setBrightness} onPlug={togglePlug} rain={camera.rain} eyes={camera.eyes} motion={camera.motion} moving={camera.moving} />
        ) : undefined
      }
      media={
        <RotatedMedia turned={turned} straight={straight}>
          <ImageBox
            src={placeholder || !visible ? '' : liveSrc(camera.name, false, mobile)}
            message={placeholder || NO_IMAGE_TEXT}
            upright={turned}
          />
        </RotatedMedia>
      }
      footer={
        // Le salon n'a ni clip ni événement : pas de pied « Aucun événement ».
        LIGHT_ONLY_CAMERAS.includes(camera.name) ? undefined : lastEvent ? (
          <>
            <span className={EVENT_TEXT_CLASS}>
              {LAST_EVENT_PREFIX}
              {[
                lastEvent.label,
                formatTime(lastEvent.clip_started_at ?? lastEvent.started_at),
                ...(clipSeconds === null ? [] : [`${Math.max(1, Math.round(clipSeconds))} s`]),
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            {lastEvent.clip ? <span className={read ? READ_CLASS : `${UNREAD_CLASS} ${UNREAD_TONES[claudeKindOf(lastEvent) ?? (lastEvent.label === 'eyes' ? 'eyes' : 'motion')]}`}>{read ? READ_TEXT : UNREAD_TEXT}</span> : null}
          </>
        ) : (
          NO_EVENT_TEXT
        )
      }
      alert={off}
      onOpenFooter={onOpenClip}
      onOpen={onOpen}
    />
  )
}

export default LiveTile
