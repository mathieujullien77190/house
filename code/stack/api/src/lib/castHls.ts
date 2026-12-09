// La vidéo de la télé, fabriquée par ffmpeg : le flux léger H.264 de go2rtc réencodé (sans le son de la caméra) en HLS, des segments MPEG-TS dans un dossier temporaire.
// Le HLS de go2rtc ne garde qu'une seconde d'avance : le Chromecast reste en chargement. Le dossier est vidé au fil de l'eau et supprimé à l'arrêt.
import { spawn as nodeSpawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

export const PLAYLIST = 'index.m3u8'
const SEGMENT_SECONDS = 2
const KEPT_SEGMENTS = 6
/** La télé n'a la liste qu'à partir de ce nombre de segments : avec moins, elle reste en chargement. */
const READY_SEGMENTS = 3
const READY_MS = 30_000
const POLL_MS = 250
/** L'image réencodée au format que tout Chromecast lit (H.264 Main 3.1), une image clé à chaque début de segment. */
const VIDEO = ['-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency', '-profile:v', 'main', '-level', '3.1', '-pix_fmt', 'yuv420p', '-force_key_frames', 'expr:gte(t,n_forced*2)']
/** Une piste son muette : le lecteur du Chromecast refuse une vidéo sans piste son. Le son de la caméra n'est jamais pris (`-map 0:v`). */
const SILENCE = ['-re', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '32k', '-shortest']

export interface CastRecording {
  /** Le contenu d'un fichier ; la liste attend d'avoir assez de segments. null : indisponible. */
  read: (file: string) => Promise<Buffer | null>
  stop: () => void
}

export interface CastRecorderOptions {
  /** L'adresse du flux de la caméra dans go2rtc. */
  sourceOf: (camera: string) => string | null
  spawn?: typeof nodeSpawn
  readyMs?: number
}

export const createCastRecorder =
  ({ sourceOf, spawn = nodeSpawn, readyMs = READY_MS }: CastRecorderOptions) =>
  (camera: string): CastRecording => {
    const dir = mkdtempSync(join(tmpdir(), 'cast-'))
    const args = ['-nostdin', '-loglevel', 'error', '-i', sourceOf(camera) ?? '', ...SILENCE, ...VIDEO, '-f', 'hls']
    args.push('-hls_time', String(SEGMENT_SECONDS), '-hls_list_size', String(KEPT_SEGMENTS), '-hls_flags', 'delete_segments+omit_endlist')
    args.push('-hls_segment_filename', join(dir, 'segment%d.ts'), join(dir, PLAYLIST))
    const ffmpeg = spawn('ffmpeg', args, { stdio: 'ignore' })
    let over = false
    const ended = () => {
      over = true
    }
    ffmpeg.on('exit', ended).on('error', ended)
    const content = (file: string) => readFile(join(dir, file)).catch(() => null)

    return {
      read: async (file) => {
        if (file !== PLAYLIST) return content(file)
        const deadline = Date.now() + readyMs
        for (;;) {
          const list = await content(file)
          if (list && list.toString('utf8').split('#EXTINF').length > READY_SEGMENTS) return list
          if (over || Date.now() >= deadline) return null
          await sleep(POLL_MS)
        }
      },
      stop: () => {
        over = true
        ffmpeg.kill('SIGKILL')
        rmSync(dir, { recursive: true, force: true })
      },
    }
  }
