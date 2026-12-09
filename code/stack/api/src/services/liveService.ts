// Le direct et l'image à l'instant, relayés depuis go2rtc (réseau Docker) : l'API ne parle
// qu'à go2rtc, qui n'a pas de mot de passe et n'est jamais publié.
import type { CamerasRepository } from '../repositories/camerasRepository.ts'

const MJPEG_SUFFIX = '_mjpeg'
const MOBILE_SUFFIX = '_m'
const GUEST_INFIX = '_guest_'

/** Un morceau d'une liste HLS de go2rtc : la liste des segments, l'en-tête MP4 ou un segment (`n`). */
export interface HlsPart {
  file: 'playlist.m3u8' | 'init.mp4' | 'segment.m4s'
  id: string
  n?: string
}

export interface Upstream {
  status: number
  contentType: string
  body: ReadableStream<Uint8Array> | null
}

/** Le nom du flux go2rtc d'une caméra, écrit par House Sync dans l'adresse du direct (?src=…). */
const streamNameOf = (url: string): string | null => {
  try {
    return new URL(url).searchParams.get('src')
  } catch {
    return null
  }
}

export const createLiveService = (go2rtcUrls: string[], cameras: CamerasRepository) => {
  const streamOf = (camera: string): string | null => {
    const row = cameras.liveStreams().find((r) => r.camera === camera)
    return row ? streamNameOf(row.url) : null
  }

  /** Le go2rtc d'une caméra : celui dont l'adresse est dans son adresse de direct, à condition d'être dans la liste ; le premier sinon. */
  const baseOf = (camera: string): string => {
    const row = cameras.liveStreams().find((r) => r.camera === camera)
    try {
      const origin = row ? new URL(row.url).origin : ''
      return go2rtcUrls.find((url) => new URL(url).origin === origin) ?? go2rtcUrls[0]
    } catch {
      return go2rtcUrls[0]
    }
  }

  const open = async (camera: string, path: string, signal: AbortSignal): Promise<Upstream> => {
    const res = await fetch(`${baseOf(camera)}${path}`, { signal })
    return { status: res.status, contentType: res.headers.get('content-type') ?? 'application/octet-stream', body: res.body }
  }

  return {
    baseOf,
    /** Le flux MJPEG d'une caméra (multipart/x-mixed-replace), tant que le client reste connecté ; `hd` : le 4K au lieu du léger. */
    stream: (camera: string, signal: AbortSignal, hd = false, mobile = false, guest = false): Promise<Upstream | null> => {
      const light = streamOf(camera)
      // `guest` : les flux de la page invité (`<caméra>_guest_sub_mjpeg` et `_guest_main_mjpeg`), à la cadence « page invité » réglée dans House Sync ; ceux de la page du réseau « Chez Matou » (jamais la variante téléphone).
      if (guest) {
        const base = light?.replace(/_sub$/, '')
        return base ? open(camera, `/api/stream.mjpeg?src=${encodeURIComponent(`${base}${GUEST_INFIX}${hd ? 'main' : 'sub'}${MJPEG_SUFFIX}`)}`, signal) : Promise.resolve(null)
      }
      // Le léger est `<nom>_sub`, le 4K `<nom>_main` : même caméra, autre flux.
      const src = light && hd ? light.replace(/_sub$/, '_main') : light
      // go2rtc ne sert du MJPEG que pour un flux déclaré en transcodage : <flux>_mjpeg, ou <flux>_mjpeg_m pour un écran de moins
      // de 1024 px, dont la cadence se règle à part (voir go2rtc/go2rtc.yaml).
      return src ? open(camera, `/api/stream.mjpeg?src=${encodeURIComponent(`${src}${MJPEG_SUFFIX}${mobile ? MOBILE_SUFFIX : ''}`)}`, signal) : Promise.resolve(null)
    },
    /** La caméra a-t-elle un flux connu ? */
    hasStream: (camera: string): boolean => streamOf(camera) !== null,
    /** Le flux léger (H.264) en HLS, pour la télé : sans `part`, la liste maîtresse (`video=h264` ne demande que l'image, la piste audio n'est jamais envoyée) ; avec, un de ses morceaux. */
    hls: (camera: string, signal: AbortSignal, part?: HlsPart): Promise<Upstream | null> => {
      const src = streamOf(camera)
      if (!src) return Promise.resolve(null)
      if (!part) return open(camera, `/api/stream.m3u8?src=${encodeURIComponent(src)}&video=h264`, signal)
      return open(camera, `/api/hls/${part.file}?${new URLSearchParams({ id: part.id, ...(part.n === undefined ? {} : { n: part.n }) })}`, signal)
    },
    /** Le son d'une caméra (AAC en flux continu, audio/aac) : la piste audio de son flux léger, tant que le client reste connecté. Rien n'est ouvert tant qu'on ne le demande pas. */
    audio: (camera: string, signal: AbortSignal): Promise<Upstream | null> => {
      const src = streamOf(camera)
      return src ? open(camera, `/api/stream.aac?src=${encodeURIComponent(src)}`, signal) : Promise.resolve(null)
    },
    /** Une image JPEG de l'instant. */
    frame: (camera: string, signal: AbortSignal): Promise<Upstream | null> => {
      const src = streamOf(camera)
      return src ? open(camera, `/api/frame.jpeg?src=${encodeURIComponent(src)}`, signal) : Promise.resolve(null)
    },
  }
}

export type LiveService = ReturnType<typeof createLiveService>
