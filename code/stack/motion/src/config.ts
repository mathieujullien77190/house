// La configuration de l'enregistreur, lue dans l'environnement avec des valeurs par défaut sobres.
import { DEFAULT_CONFIG, type DetectorConfig } from './detector.ts'

export interface Config {
  /** Les caméras, par leur nom. Pour chacune, go2rtc sert les flux `<nom>_main` (enregistrement) et `<nom>_sub` (détection). */
  cameras: string[]
  /** go2rtc : son RTSP (lecture des flux) et son API (image à l'instant). Interne, jamais publié. */
  go2rtcRtsp: string
  go2rtcApi: string
  /** Images analysées par seconde, et leur taille : plus petit = plus rapide et moins sensible au bruit. */
  fps: number
  width: number
  height: number
  /** Les segments du flux principal (copie sans transcodage), gardés `retentionSeconds`, et les clips des événements. */
  recordingsDir: string
  clipsDir: string
  stateFile: string
  segmentSeconds: number
  retentionSeconds: number
  /** Un clip commence `preSeconds` avant l'événement et finit `postSeconds` après. */
  preSeconds: number
  postSeconds: number
  /** Les contours du mouvement sont notés sur le flux léger, qui arrive plus tard que la vidéo 4K : on les avance de ce nombre de secondes dans le fichier du clip. */
  shapesDelaySeconds: number
  /**
   * L'étiquette (pluie, feuillage) d'un mouvement est calculée quand il est fini depuis ce nombre de secondes (LABEL_DELAY_SECONDS, 60) :
   * ses zones sont toutes notées `shapesDelaySeconds` + 1 s après sa fin, et son clip est fait en `postSeconds` + un segment + 3 s.
   */
  labelDelaySeconds: number
  /** Les caméras dont le son est gardé avec leurs clips de mouvement (vide : aucune), et la durée des petits fichiers son (comme les segments vidéo). */
  audioCameras: string[]
  audioSegmentSeconds: number
  /** Le gain en dB du son des clips (AUDIO_GAIN_DB, 24 par défaut) : le micro des Reolink donne un son très faible. */
  audioGainDb: number
  /** Les caméras liées (LINKS, groupes `a+b+c,d+e`) : un mouvement ou des yeux vus par la source ouvrent aussi un événement, donc un clip, sur chaque cible de son groupe. */
  links: { source: string; target: string }[]
  /** Étiquette vidéo du MP4 : hvc1 pour du H.265 (la caméra), vide pour du H.264. */
  videoTag: string
  /** L'API pour House Sync. */
  port: number
  detector: DetectorConfig
}

/**
 * Des groupes de caméras liées : « a+b+c,d+e » fait deux groupes (a, b, c) et (d, e) ; le mouvement de l'une fait un clip sur toutes les autres du groupe.
 * Rend un lien (source, cible) pour chaque paire ordonnée de chaque groupe ; un groupe de moins de deux caméras est ignoré.
 */
export const parseLinks = (value: string | undefined): { source: string; target: string }[] =>
  (value ?? '')
    .split(',')
    .map((group) => [...new Set(group.split('+').map((name) => name.trim()).filter(Boolean))])
    .filter((names) => names.length >= 2)
    .flatMap((names) => names.flatMap((source) => names.filter((target) => target !== source).map((target) => ({ source, target }))))

const number = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value)
  return value !== undefined && Number.isFinite(parsed) ? parsed : fallback
}

export const loadConfig = (env: NodeJS.ProcessEnv = process.env): Config => ({
  cameras: (env.CAMERAS ?? 'voliere-exterieur').split(',').map((name) => name.trim()).filter(Boolean),
  go2rtcRtsp: (env.GO2RTC_RTSP ?? 'rtsp://go2rtc:8554').replace(/\/$/, ''),
  go2rtcApi: (env.GO2RTC_API ?? 'http://go2rtc:1984').replace(/\/$/, ''),
  fps: number(env.FPS, 5),
  width: number(env.WIDTH, 160),
  height: number(env.HEIGHT, 90),
  recordingsDir: env.RECORDINGS_DIR ?? '/recordings',
  clipsDir: env.CLIPS_DIR ?? '/data/clips',
  stateFile: env.STATE_FILE ?? '/data/events.json',
  segmentSeconds: number(env.SEGMENT_SECONDS, 10),
  retentionSeconds: number(env.RETENTION_HOURS, 6) * 3600,
  preSeconds: number(env.PRE_SECONDS, 5),
  postSeconds: number(env.POST_SECONDS, 5),
  shapesDelaySeconds: number(env.SHAPES_DELAY_SECONDS, 2.77),
  labelDelaySeconds: number(env.LABEL_DELAY_SECONDS, 60),
  audioCameras: (env.AUDIO_CAMERAS ?? '').split(',').map((name) => name.trim()).filter(Boolean),
  audioSegmentSeconds: number(env.AUDIO_SEGMENT_SECONDS, 10),
  audioGainDb: number(env.AUDIO_GAIN_DB, 24),
  links: parseLinks(env.LINKS),
  videoTag: env.VIDEO_TAG ?? 'hvc1',
  port: number(env.PORT, 8080),
  detector: {
    pixelThreshold: number(env.PIXEL_THRESHOLD, DEFAULT_CONFIG.pixelThreshold),
    areaThreshold: number(env.AREA_THRESHOLD, DEFAULT_CONFIG.areaThreshold),
    lightChangeThreshold: number(env.LIGHT_CHANGE_THRESHOLD, DEFAULT_CONFIG.lightChangeThreshold),
    minSeconds: number(env.MIN_MOTION_SECONDS, DEFAULT_CONFIG.minSeconds),
    endSeconds: number(env.END_SECONDS, DEFAULT_CONFIG.endSeconds),
  },
})
