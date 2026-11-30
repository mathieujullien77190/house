// Le retour du zoom optique au grand angle (×1) quand plus personne ne regarde : toutes les 30 s, pour chaque caméra à zoom dont aucun direct n'est ouvert (`liveViewersService.ts`)
// depuis IDLE_MS (depuis la fermeture du dernier direct, ou depuis le dernier réglage du zoom, ou depuis le démarrage), la position est lue sur la caméra et, au-dessus du grand angle,
// remise à `min` par le service du zoom (qui lève la pause des analyses 20 s après, `zoomPauseService.ts`). Après une lecture, la caméra n'est pas relue avant IDLE_MS.
// Une caméra muette ne fait jamais échouer personne : une ligne de journal quand la panne commence, une quand elle finit, à texte fixe (jamais l'erreur).
import type { ZoomService } from './zoomService.ts'
import type { LiveViewers } from './liveViewersService.ts'

/** Le temps sans personne devant le direct avant le retour au grand angle. */
export const IDLE_MS = 5 * 60_000
const TICK_MS = 30_000

interface Options {
  /** Les noms des caméras à zoom optique (ceux de la WebApp). */
  cameras: string[]
  zoom: Pick<ZoomService, 'get' | 'set'>
  viewers: Pick<LiveViewers, 'count' | 'lastLeft'>
  log?: (message: string) => void
  now?: () => number
}

export const createZoomIdle = ({ cameras, zoom, viewers, log = console.log, now = Date.now }: Options) => {
  const startedAt = now()
  /** Le dernier réglage du zoom, ou la dernière lecture faite ici, par caméra. */
  const touchedAt = new Map<string, number>()
  const reachable = new Map<string, boolean>(cameras.map((camera) => [camera, true]))
  const busy = new Set<string>()

  const checkOne = async (camera: string): Promise<void> => {
    if (busy.has(camera) || viewers.count(camera) > 0) return
    const since = Math.max(startedAt, viewers.lastLeft(camera) ?? 0, touchedAt.get(camera) ?? 0)
    if (now() - since < IDLE_MS) return
    busy.add(camera)
    touchedAt.set(camera, now())
    let ok = true
    try {
      const state = await zoom.get(camera)
      if (state.pos > state.min) {
        await zoom.set(camera, state.min)
        log(`zoom ${camera} : personne ne regarde depuis 5 min, retour au grand angle`)
      }
    } catch {
      ok = false
    } finally {
      busy.delete(camera)
    }
    if (ok !== reachable.get(camera))
      log(
        `zoom ${camera} : ${ok ? 'la caméra répond de nouveau, retour au grand angle possible' : 'la caméra ne répond pas, retour au grand angle impossible'}`,
      )
    reachable.set(camera, ok)
  }

  /** Un tour sur toutes les caméras ; ne lève jamais. */
  const tick = async (): Promise<void> => {
    await Promise.all(cameras.map((camera) => checkOne(camera)))
  }

  return {
    /** Un réglage du zoom vient d'être fait : le délai repart de cet instant. */
    onSet: (camera: string): void => void touchedAt.set(camera, now()),
    tick,
    /** Lance le tour toutes les 30 s ; rend de quoi l'arrêter. Le minuteur ne retient pas le processus. */
    start: (): (() => void) => {
      const timer = setInterval(() => void tick(), TICK_MS)
      timer.unref()
      return () => clearInterval(timer)
    },
  }
}

export type ZoomIdle = ReturnType<typeof createZoomIdle>
